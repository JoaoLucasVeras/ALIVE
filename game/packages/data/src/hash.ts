// Part of every browser and of Node.js, but not of the plain language these packages are checked with.
declare const TextEncoder: new () => { encode(text: string): Uint8Array };

/** FNV-1a, 64 bits, as 16 hexadecimal digits. Text must be ASCII, so one character is one byte. */
export function fnv1a64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  // Any other character takes more than one byte.
  if (bytes.length !== text.length) throw new RangeError('fnv1a64 needs ASCII text');
  return fnv1a64Bytes(bytes);
}

/** The same for bytes of any kind. One changed byte always gives another result. */
export function fnv1a64Bytes(bytes: Uint8Array): string {
  // The hash is kept as two 32-bit halves. The prime is 2^40 + 0x1b3.
  let high = 0xcbf29ce4;
  let low = 0x84222325;
  for (const byte of bytes) {
    low = (low ^ byte) >>> 0;
    const product = low * 0x1b3;
    const carry = (product - (product >>> 0)) / 2 ** 32;
    high = (high * 0x1b3 + carry + low * 256) >>> 0;
    low = product >>> 0;
  }
  return high.toString(16).padStart(8, '0') + low.toString(16).padStart(8, '0');
}
