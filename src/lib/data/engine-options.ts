// Sonolus serves its JSON files gzipped
export async function sonolusJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status})`);
  return parseSonolusJson(new Uint8Array(await response.arrayBuffer()));
}

export async function parseSonolusJson(bytes: Uint8Array<ArrayBuffer>): Promise<unknown> {
  const stream = new Blob([bytes]).stream();
  const text =
    bytes[0] === 0x1f && bytes[1] === 0x8b
      ? await new Response(stream.pipeThrough(new DecompressionStream("gzip"))).text()
      : new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

// a replay's recorded option values by name, without recorded names they follow the engine's option order
export function recordedOptions(replayConfiguration: unknown, engineNames: readonly string[]): Map<string, number> {
  const record = (replayConfiguration ?? {}) as { options?: unknown; optionNames?: unknown };
  const values: unknown[] = Array.isArray(record.options) ? record.options : [];
  const names: unknown[] = Array.isArray(record.optionNames) ? record.optionNames : [...engineNames];
  return new Map(
    names.flatMap((name, index) => {
      const value = values[index];
      return typeof name === "string" && typeof value === "number" && Number.isFinite(value) ? [[name, value] as const] : [];
    }),
  );
}

// as many decimals as a slider's step has
export function optionDecimals(step: number): number {
  return step > 0 ? Math.min(4, (String(step).split(".")[1] ?? "").length) : 2;
}
