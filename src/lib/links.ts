export type LinkPart = { kind: "text"; value: string } | { kind: "link"; value: string; href: string; origin: string };

// full-width punctuation ends a url too, since cjk text runs on without spaces
const URL_PATTERN = /https?:\/\/[^\s<>"。、，！？：；「」『』（）【】]+/gi;
const TRAILING = /[.,:;!?']/;
const OPENERS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

const count = (text: string, char: string) => text.split(char).length - 1;

// punctuation after a url belongs to the sentence, and a closing bracket only to a url that opens one
function trim(url: string): string {
  for (;;) {
    const last = url.at(-1) ?? "";
    const opener = OPENERS[last];
    if (opener ? count(url, last) > count(url, opener) : TRAILING.test(last)) url = url.slice(0, -1);
    else return url;
  }
}

function parse(url: string): URL | null {
  try {
    const parsed = new URL(url);
    return parsed.hostname ? parsed : null;
  } catch {
    return null;
  }
}

export function originOf(url: string): string | null {
  return parse(url)?.origin ?? null;
}

// only http(s) urls become links; the parts join back into the original text
export function splitLinks(text: string): LinkPart[] {
  const parts: LinkPart[] = [];
  let at = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const value = trim(match[0]);
    const url = parse(value);
    if (!url) continue;
    if (match.index > at) parts.push({ kind: "text", value: text.slice(at, match.index) });
    parts.push({ kind: "link", value, href: url.href, origin: url.origin });
    at = match.index + value.length;
  }
  if (at < text.length) parts.push({ kind: "text", value: text.slice(at) });
  return parts;
}
