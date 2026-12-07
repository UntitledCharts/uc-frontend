"""Build static/fonts/noto and src/fonts.css from the official Noto releases.

Every family ships its full faces plus a hinted cut of its own latin, punctuation and symbol
glyphs and an unhinted digits cut. The css splits them with unicode-range, so a page without cjk
text only fetches the small cuts, while each language keeps its own glyphs. Needs
``pip install fonttools brotli ttfautohint-py``. Run ``python scripts/build_fonts.py``.
"""

from __future__ import annotations

import argparse
import io
import tempfile
import urllib.parse
import urllib.request
import zipfile
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import ttfautohint
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont, newTable
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "static" / "fonts" / "noto"
CSS = ROOT / "src" / "fonts.css"
URL = "/fonts/noto/"

CJK = "https://github.com/notofonts/noto-cjk/releases/download/Sans2.004/"
NOTO_SANS = (
    "https://raw.githubusercontent.com/google/fonts/2984c575fdce412ee02b2baaba67672b9a9434d8"
    "/ofl/notosans/NotoSans%5Bwdth%2Cwght%5D.ttf"
)
THAI = "https://github.com/notofonts/thai/releases/download/NotoSansThai-v2.002/NotoSansThai-v2.002.zip"
THAI_MEMBER = "googlefonts/variable/NotoSansThai[wdth,wght].ttf"
THAI_FILE = "NotoSansThai.woff2"
THAI_RANGE = "U+0E01-0E5B, U+200C-200D, U+25CC"

CUT = [
    (0x0020, 0x007E),
    (0x00A0, 0x036F),
    (0x1E00, 0x1EFF),
    (0x2000, 0x206F),
    (0x20A0, 0x20CF),
    (0x2100, 0x23FF),
    (0x25A0, 0x27BF),
]
DIGITS = (0x0030, 0x0039)
LATIN = [(0x0020, 0x002F), (0x003A, 0x007E), *CUT[1:]]
CJK_ZONE = 0x2E80
CJK_GAP = 256
# no face maps it, so browsers end cut-off text with three periods instead of the font's ellipsis
ELLIPSIS = 0x2026


@dataclass(frozen=True)
class Family:
    """One font family and how to build it.

    Attributes:
        css: CSS family name.
        asset: Archive holding the faces, empty when each face is its own download.
        name: File name prefix.
        faces: Weight name to the face's archive member or URL, and its CSS weight range.
        wght: For a variable source, the wght each weight is instanced at.
        fallback: Also list the full faces as "<css> Fallback", without the cuts, so other
            languages only draw the characters their own fonts lack with it.
    """

    css: str
    asset: str
    name: str
    faces: dict[str, tuple[str, str]]
    wght: dict[str, int] = field(default_factory=dict)
    fallback: bool = False


def noto_cjk(css: str, asset: str, name: str, fallback: bool = False) -> Family:
    """Describe a Noto Sans CJK family.

    Args:
        css: CSS family name.
        asset: Archive name in the noto-cjk release.
        name: File name prefix inside the archive.
        fallback: Also list it as "<css> Fallback".

    Returns:
        Family: The family, with a Regular, Medium and Bold face.
    """
    weights = {"Regular": "100 400", "Medium": "500 600", "Bold": "700 900"}
    faces = {
        weight: (f"{name}-{weight}.otf", css_weight)
        for weight, css_weight in weights.items()
    }
    return Family(css, CJK + asset, name, faces, fallback=fallback)


FAMILIES = [
    Family(
        "Noto Sans",
        "",
        "NotoSans",
        {
            "Regular": (NOTO_SANS, "100 400"),
            "Medium": (NOTO_SANS, "500"),
            "SemiBold": (NOTO_SANS, "600"),
            "Bold": (NOTO_SANS, "700"),
            "Black": (NOTO_SANS, "800 900"),
        },
        wght={
            "Regular": 400,
            "Medium": 500,
            "SemiBold": 600,
            "Bold": 700,
            "Black": 900,
        },
    ),
    noto_cjk(
        "Noto Sans CJK SC", "08_NotoSansCJKsc.zip", "NotoSansCJKsc", fallback=True
    ),
    noto_cjk("Noto Sans JP", "16_NotoSansJP.zip", "NotoSansJP", fallback=True),
    noto_cjk("Noto Sans TC", "19_NotoSansTC.zip", "NotoSansTC"),
    noto_cjk("Noto Sans KR", "17_NotoSansKR.zip", "NotoSansKR"),
]


def fetch(url: str, src: Path) -> Path:
    """Download a file once into the source cache.

    Args:
        url: File URL.
        src: Cache folder.

    Returns:
        Path: The cached file.
    """
    path = src / urllib.parse.unquote(url.rsplit("/", 1)[1])
    if not path.exists():
        print(f"downloading {url}")
        tmp = path.with_suffix(".part")
        urllib.request.urlretrieve(url, tmp)
        tmp.replace(path)
    return path


def extract(archive: Path, member: str, src: Path) -> Path:
    """Extract one font from an archive into the source cache.

    Args:
        archive: Zip file.
        member: Path inside the archive, or a file name it ends in.
        src: Cache folder.

    Returns:
        Path: The extracted font.
    """
    path = src / member.rsplit("/", 1)[-1]
    if not path.exists():
        with zipfile.ZipFile(archive) as z:
            name = next(
                n for n in z.namelist() if n == member or n.endswith("/" + member)
            )
            path.write_bytes(z.read(name))
    return path


def instance(vf: Path, wght: int, dst: Path) -> Path:
    """Instance a static face from a variable font.

    Args:
        vf: Variable font.
        wght: Weight axis value.
        dst: Output path.

    Returns:
        Path: The static face.
    """
    if not dst.exists():
        font = instancer.instantiateVariableFont(
            TTFont(vf), {"wght": wght, "wdth": 100}, updateFontNames=True
        )
        font.save(str(dst))
    return dst


def write_full(src: Path, dst: Path) -> None:
    """Write a whole face as woff2, without its ellipsis.

    Args:
        src: Source face.
        dst: Output woff2.
    """
    font = TTFont(src, recalcBBoxes=False, recalcTimestamp=False)
    for table in font["cmap"].tables:
        table.cmap.pop(ELLIPSIS, None)
    font.flavor = "woff2"
    font.save(str(dst), reorderTables=False)


def in_cut(cp: int) -> bool:
    """Check whether a code point belongs to the latin cut.

    Args:
        cp: Code point.

    Returns:
        bool: Whether it is in the cut.
    """
    return any(a <= cp <= b for a, b in CUT)


def css_range(ranges: list[tuple[int, int]]) -> str:
    """Format code point ranges as a CSS unicode-range.

    Args:
        ranges: Inclusive ranges.

    Returns:
        str: The unicode-range value.
    """
    return ", ".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in ranges)


def full_ranges(cmap: dict[int, str]) -> list[tuple[int, int]]:
    """Work out the ranges a full face claims outside the cut.

    A face only claims characters it draws, so symbols none of the fonts have fall through to
    the system fonts without fetching megabytes first. A han face's holes inside the cjk blocks
    are claimed anyway to keep the css short, since text needing them is cjk text that loads the
    full face regardless.

    Args:
        cmap: The face's character map.

    Returns:
        list[tuple[int, int]]: Inclusive ranges.
    """
    han = any(0x4E00 <= cp <= 0x9FFF for cp in cmap)
    out: list[list[int]] = []
    for cp in sorted(cp for cp in cmap if not in_cut(cp)):
        gap = CJK_GAP if han and out and out[-1][1] >= CJK_ZONE else 0
        if out and cp - out[-1][1] <= gap + 1:
            out[-1][1] = cp
        else:
            out.append([cp, cp])
    return [(a, b) for a, b in out]


def to_truetype(font: TTFont) -> None:
    """Convert CFF outlines to TrueType within 1/1000 em, so ttfautohint can hint them.

    Windows snaps hinted TrueType glyphs to the pixel grid, while CFF outlines blur at small
    sizes. Follows fontTools' otf2ttf snippet.

    Args:
        font: Font to convert in place.
    """
    order = font.getGlyphOrder()
    source = font.getGlyphSet()
    glyf: Any = newTable("glyf")
    glyf.glyphOrder = order
    glyf.glyphs = {}
    for name in order:
        pen = TTGlyphPen(None)
        source[name].draw(Cu2QuPen(pen, max_err=1.0, reverse_direction=True))
        glyf.glyphs[name] = pen.glyph()
    font["loca"] = newTable("loca")
    font["glyf"] = glyf
    del font["CFF "]
    if "VORG" in font:
        del font["VORG"]
    glyf.compile(font)
    hmtx = font["hmtx"]
    for name, g in glyf.glyphs.items():
        hmtx[name] = (hmtx[name][0], getattr(g, "xMin", 0))
    maxp: Any = newTable("maxp")
    maxp.tableVersion = 0x00010000
    maxp.maxZones = 1
    for attr in (
        "maxTwilightPoints",
        "maxStorage",
        "maxFunctionDefs",
        "maxInstructionDefs",
        "maxStackElements",
        "maxSizeOfInstructions",
        "maxComponentElements",
    ):
        setattr(maxp, attr, 0)
    font["maxp"] = maxp
    maxp.compile(font)
    post: Any = font["post"]
    post.formatType = 2.0
    post.extraNames = []
    post.mapping = {}
    post.glyphOrder = order
    font.sfntVersion = "\x00\x01\x00\x00"


def subsetter() -> subset.Subsetter:
    """Make a subsetter that keeps every layout feature and name.

    Returns:
        subset.Subsetter: The subsetter.
    """
    return subset.Subsetter(
        subset.Options(
            layout_features=["*"],
            name_IDs=["*"],
            name_languages=["*"],
            notdef_outline=True,
        )
    )


def build_cut(otf: Path, dst: Path) -> None:
    """Write the hinted latin cut of a face.

    Args:
        otf: Source face.
        dst: Output woff2.
    """
    font = TTFont(otf)
    sub = subsetter()
    sub.populate(
        unicodes=[
            cp for cp in font.getBestCmap() or {} if in_cut(cp) and cp != ELLIPSIS
        ]
    )
    sub.subset(font)
    if "CFF " in font:
        to_truetype(font)
    plain = io.BytesIO()
    font.save(plain)
    hinted = ttfautohint.ttfautohint(
        in_buffer=plain.getvalue(),
        default_script="latn",
        fallback_script="none",
        windows_compatibility=True,
        no_info=True,
    )
    out = TTFont(io.BytesIO(hinted))
    out.flavor = "woff2"
    out.save(str(dst))


def build_digits(cut: Path, dst: Path) -> None:
    """Write the cut's digits again with grid-fitting off.

    ttfautohint has no blue zone for figures, so Windows snapped their tops to different pixel
    rows; unsnapped they all share one.

    Args:
        cut: The hinted latin cut.
        dst: Output woff2.
    """
    font = TTFont(cut)
    sub = subsetter()
    sub.populate(unicodes=range(DIGITS[0], DIGITS[1] + 1))
    sub.subset(font)
    if "gasp" not in font:
        font["gasp"] = newTable("gasp")
    gasp: Any = font["gasp"]
    gasp.version = 1
    gasp.gaspRange = {0xFFFF: 0x000A}
    font.flavor = "woff2"
    font.save(str(dst))


def build_face(otf: Path, full: Path, cut: Path, digits: Path) -> str:
    """Write a face's full, latin and digits files and check the cut.

    Args:
        otf: Source face.
        full: Output path of the full face.
        cut: Output path of the latin cut.
        digits: Output path of the digits cut.

    Returns:
        str: The full face's unicode-range.
    """
    write_full(otf, full)
    build_cut(otf, cut)
    check(full, cut)
    build_digits(cut, digits)
    return css_range(full_ranges(TTFont(full).getBestCmap() or {}))


def bounds(glyphs: Any, name: str) -> tuple[float, ...]:
    """Measure a glyph's bounding box.

    Args:
        glyphs: Glyph set.
        name: Glyph name.

    Returns:
        tuple[float, ...]: The bounds, zeros for an empty glyph.
    """
    pen = BoundsPen(glyphs)
    glyphs[name].draw(pen)
    return pen.bounds or (0, 0, 0, 0)


def check(full_path: Path, cut_path: Path) -> None:
    """Stop when the cut draws, spaces or lines up any character unlike the full face.

    Args:
        full_path: The full face.
        cut_path: Its latin cut.
    """
    full, cut = TTFont(full_path), TTFont(cut_path)
    for table, attrs in (
        ("head", ("unitsPerEm",)),
        ("hhea", ("ascent", "descent", "lineGap")),
        (
            "OS/2",
            (
                "sTypoAscender",
                "sTypoDescender",
                "sTypoLineGap",
                "usWinAscent",
                "usWinDescent",
            ),
        ),
    ):
        for attr in attrs:
            a, b = getattr(full[table], attr), getattr(cut[table], attr)
            if a != b:
                raise SystemExit(f"{cut_path.name}: {table}.{attr} {b} != {a}")
    fmap, cmap = full.getBestCmap() or {}, cut.getBestCmap() or {}
    expected = {cp for cp in fmap if in_cut(cp)}
    if set(cmap) != expected:
        raise SystemExit(
            f"{cut_path.name}: covers {len(cmap)} characters, expected {len(expected)}"
        )
    fg, cg = full.getGlyphSet(), cut.getGlyphSet()
    for cp, name in cmap.items():
        a, b = bounds(fg, fmap[cp]), bounds(cg, name)
        if fg[fmap[cp]].width != cg[name].width or any(
            abs(x - y) > 2 for x, y in zip(a, b)
        ):
            raise SystemExit(f"{cut_path.name}: U+{cp:04X} differs from the full face")
    if "GPOS" in full and "GPOS" not in cut:
        raise SystemExit(f"{cut_path.name}: lost its kerning")
    if not all(tag in cut for tag in ("glyf", "fpgm", "prep")):
        raise SystemExit(f"{cut_path.name}: not hinted")


def face(family: str, file: str, weight: str, unicode_range: str) -> str:
    """Format one @font-face rule.

    Args:
        family: CSS family name.
        file: woff2 file name.
        weight: CSS weight or weight range.
        unicode_range: CSS unicode-range.

    Returns:
        str: The rule.
    """
    return (
        "@font-face {\n"
        f'  font-family: "{family}";\n'
        f'  src: url("{URL}{file}") format("woff2");\n'
        f"  font-weight: {weight};\n"
        "  font-display: swap;\n"
        f"  unicode-range: {unicode_range};\n"
        "}\n"
    )


def write_css(full_range: dict[str, str]) -> None:
    """Write src/fonts.css.

    Args:
        full_range: Each full face's file name to its unicode-range.
    """
    latin, digits = css_range(LATIN), css_range([DIGITS])
    parts = [
        "/* generated by scripts/build_fonts.py, edit the script and rerun it */\n"
    ]
    for family in FAMILIES:
        for weight, (_, css_weight) in family.faces.items():
            full = f"{family.name}-{weight}.woff2"
            parts.append(face(family.css, full, css_weight, full_range[full]))
            parts.append(
                face(
                    family.css, f"{family.name}-{weight}-Latin.woff2", css_weight, latin
                )
            )
            parts.append(
                face(
                    family.css,
                    f"{family.name}-{weight}-Digits.woff2",
                    css_weight,
                    digits,
                )
            )
            if family.fallback:
                parts.append(
                    face(f"{family.css} Fallback", full, css_weight, full_range[full])
                )
    parts.append(face("Noto Sans Thai", THAI_FILE, "100 900", THAI_RANGE))
    CSS.write_text("\n".join(parts), encoding="utf-8", newline="\n")


def main() -> None:
    """Build every face, then the css."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--src",
        type=Path,
        default=Path(tempfile.gettempdir()) / "uc-font-src",
        help="download cache",
    )
    parser.add_argument("--jobs", type=int, default=4, help="faces built at once")
    parser.add_argument(
        "--css",
        action="store_true",
        help="only rewrite the css from the fonts already built",
    )
    args = parser.parse_args()
    if args.css:
        full_range = {
            f"{family.name}-{weight}.woff2": css_range(
                full_ranges(
                    TTFont(OUT / f"{family.name}-{weight}.woff2").getBestCmap() or {}
                )
            )
            for family in FAMILIES
            for weight in family.faces
        }
        write_css(full_range)
        print(f"wrote {CSS.relative_to(ROOT)}")
        return
    src: Path = args.src
    src.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    jobs: list[tuple[Path, Path, Path, Path]] = []
    for family in FAMILIES:
        archive = fetch(family.asset, src) if family.asset else None
        for weight, (member, _) in family.faces.items():
            if member.startswith("https://"):
                otf = fetch(member, src)
            else:
                assert archive is not None, family.name
                otf = extract(archive, member, src)
            if weight in family.wght:
                otf = instance(
                    otf, family.wght[weight], src / f"{family.name}-{weight}.ttf"
                )
            base = f"{family.name}-{weight}"
            jobs.append(
                (
                    otf,
                    OUT / f"{base}.woff2",
                    OUT / f"{base}-Latin.woff2",
                    OUT / f"{base}-Digits.woff2",
                )
            )
    thai = extract(fetch(THAI, src), THAI_MEMBER, src)
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        thai_job = pool.submit(write_full, thai, OUT / THAI_FILE)
        futures = {job[1].name: pool.submit(build_face, *job) for job in jobs}
        full_range = {name: future.result() for name, future in futures.items()}
        thai_job.result()
    write_css(full_range)
    for path in sorted(OUT.glob("*.woff2")):
        print(f"{path.name:32} {path.stat().st_size / 1024:9,.0f} KB")
    print(f"wrote {CSS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
