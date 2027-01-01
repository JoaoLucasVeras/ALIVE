/** Gives the player a file. The browser asks where to, or puts it with the other downloads. */
export async function download(name: string, file: Uint8Array): Promise<void> {
  const url = URL.createObjectURL(new Blob([new Uint8Array(file)]));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // The browser reads it after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  await Promise.resolve();
}
