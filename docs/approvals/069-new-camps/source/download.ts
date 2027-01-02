// A page on claude.ai may only give files through claude.ai, and only with endings that it knows.
interface Downloads {
  save(file: { filename: string; data: Blob }): Promise<unknown>;
}
interface Claude {
  use(name: string): Promise<Downloads | null>;
}

export async function download(name: string, file: Uint8Array): Promise<void> {
  const data = new Blob([new Uint8Array(file)]);
  for (let at: Window = window; ; at = at.parent) {
    const downloads = await (at as unknown as { claude?: Claude }).claude
      ?.use("downloads")
      .catch(() => null);
    if (downloads) {
      try {
        await downloads.save({ filename: `${name}.txt`, data });
      } catch (error) {
        if ((error as { code?: string }).code !== "declined")
          throw new Error("This page could not give you the file.", {
            cause: error,
          });
      }
      return;
    }
    if (at === at.parent) break;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(data);
  link.download = name;
  link.click();
}
