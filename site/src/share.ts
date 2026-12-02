/**
 * Share links: the drawing's text, compressed, in the part of the URL after `#`.
 * That part never reaches a server, so a shared drawing stays between the people who have the link.
 */

const PREFIX = "z=";

/** The text as a `#` value: `z=` and the deflated text in base64url. */
export async function encodeShare(text: string): Promise<string> {
  const stream = new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  return PREFIX + toBase64Url(bytes);
}

/** The text from a `#` value made by `encodeShare`, or null when it holds none or is damaged. */
export async function decodeShare(hash: string): Promise<string | null> {
  const value = hash.replace(/^#/, "");
  if (!value.startsWith(PREFIX)) return null;
  try {
    const bytes = fromBase64Url(value.slice(PREFIX.length));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new TextDecoder().decode(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const bin = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
