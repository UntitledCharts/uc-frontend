// Sonolus serves its JSON files gzipped
export async function sonolusJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const stream = new Blob([bytes]).stream();
  const text =
    bytes[0] === 0x1f && bytes[1] === 0x8b
      ? await new Response(stream.pipeThrough(new DecompressionStream("gzip"))).text()
      : new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

// as many decimals as a slider's step has
export function optionDecimals(step: number): number {
  return step > 0 ? Math.min(4, (String(step).split(".")[1] ?? "").length) : 2;
}
