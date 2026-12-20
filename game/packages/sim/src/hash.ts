/** FNV-1a, 64 bits, as 16 hexadecimal digits. Text must be ASCII, so one character is one byte. */
export function fnv1a64(text: string): string {
  // The hash is kept as two 32-bit halves. The prime is 2^40 + 0x1b3.
  let high = 0xcbf29ce4;
  let low = 0x84222325;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 127) throw new RangeError(`fnv1a64 needs ASCII text, found code ${code}`);
    low = (low ^ code) >>> 0;
    const product = low * 0x1b3;
    const carry = (product - (product >>> 0)) / 2 ** 32;
    high = (high * 0x1b3 + carry + low * 256) >>> 0;
    low = product >>> 0;
  }
  return high.toString(16).padStart(8, '0') + low.toString(16).padStart(8, '0');
}
