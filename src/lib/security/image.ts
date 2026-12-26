export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const SIGNATURES = {
  "image/png": (b: Uint8Array) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v),
  "image/jpeg": (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/webp": (b: Uint8Array) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
};
const EXTENSIONS = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
export type ImageType = keyof typeof EXTENSIONS;

const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));

/** Trusts the file's bytes, never its name or declared type. */
export function detectImage(bytes: Uint8Array): { type: ImageType; extension: string } | null {
  for (const type of Object.keys(SIGNATURES) as ImageType[]) {
    if (SIGNATURES[type](bytes)) return { type, extension: EXTENSIONS[type] };
  }
  return null;
}
