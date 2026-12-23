interface ByteStream {
  pipeThrough(through: object): ByteStream;
}
// Part of every browser and of Node.js, but not of the plain language this package is checked with.
declare const Blob: new (parts: Uint8Array[]) => { stream(): ByteStream };
declare const Response: new (body: ByteStream) => { arrayBuffer(): Promise<ArrayBuffer> };
declare const CompressionStream: new (format: 'gzip') => object;
declare const DecompressionStream: new (format: 'gzip') => object;

export const gzip = (bytes: Uint8Array): Promise<Uint8Array> =>
  pass(bytes, new CompressionStream('gzip'));

/** Fails when the bytes are not what `gzip` made. */
export const gunzip = (bytes: Uint8Array): Promise<Uint8Array> =>
  pass(bytes, new DecompressionStream('gzip'));

async function pass(bytes: Uint8Array, through: object): Promise<Uint8Array> {
  const result = new Response(new Blob([bytes]).stream().pipeThrough(through));
  return new Uint8Array(await result.arrayBuffer());
}
