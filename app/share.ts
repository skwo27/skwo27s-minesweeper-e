export const SHARE_PREFIX = "#game=";
export const MAX_LINK_LENGTH = 8000;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_JSON_BYTES = 1024 * 1024;

// URL-safe compressed JSON. The fragment stays in the browser on navigation.
export async function encodeProgress(data: unknown): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(data));
  if (json.length > MAX_JSON_BYTES) throw new Error("공유할 데이터가 너무 큽니다.");
  const stream = new Blob([json]).stream().pipeThrough(new CompressionStream("deflate"));
  const packed = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (let i = 0; i < packed.length; i += 8192) {
    binary += String.fromCharCode(...packed.subarray(i, i + 8192));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export async function decodeProgress(code: string): Promise<unknown> {
  if (code.length > MAX_FILE_BYTES || !/^[A-Za-z0-9_-]+$/.test(code)) {
    throw new Error("잘못된 공유 코드입니다.");
  }
  const binary = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
  const packed = Uint8Array.from(binary, c => c.charCodeAt(0));
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate"));
  const reader = stream.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let json = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_JSON_BYTES) {
      await reader.cancel();
      throw new Error("공유 데이터가 너무 큽니다.");
    }
    json += decoder.decode(value, { stream: true });
  }
  return JSON.parse(json + decoder.decode());
}
