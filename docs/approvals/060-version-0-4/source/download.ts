// A page on claude.ai may only give files through claude.ai, with endings that it knows, and only to some
// visitors. Whoever gets no files can copy a recording as text. recording.mjs turns that text into a file again.
interface Downloads { save(file: { filename: string; data: Blob }): Promise<unknown> }
interface Claude { use(name: string): Promise<Downloads | null> }

/** How long a click waits for claude.ai to say whether it gives files, in milliseconds. */
const PATIENCE = 2500;
const local = location.protocol === 'file:' || location.hostname === 'localhost';
/** The report shows with this what somebody without files sees. */
const guest = location.hash === '#guest';

/** The page that has claude.ai's own part: this one, or one around it. */
function findClaude(): Claude | undefined {
  for (let at: Window = window; ; at = at.parent) {
    try {
      const { claude } = at as unknown as { claude?: Claude };
      if (claude) return claude;
    } catch {
      // A page of another site, which may not be looked into.
      return undefined;
    }
    if (at === at.parent) return undefined;
  }
}
const claude = findClaude();
/** Asked at the start, as the answer can take a while. */
const asked = Promise.resolve().then(() => (guest ? null : claude?.use('downloads'))).catch(() => null);

export async function download(name: string, file: Uint8Array): Promise<void> {
  const data = new Blob([new Uint8Array(file)]);
  if (local && !claude && !guest) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data); link.download = name; link.click();
    return;
  }
  const downloads = await Promise.race([asked, new Promise<null>((resolve) => setTimeout(resolve, PATIENCE, null))]);
  if (downloads) {
    try { return void (await downloads.save({ filename: `${name}.txt`, data })); } catch (error) {
      if ((error as { code?: string }).code === 'declined') return;
      console.warn(error);
    }
  }
  if (!name.endsWith('recording')) throw new Error('This page cannot give you files. Your saves stay in this browser.');
  show(file);
}

/** The recording as text, a line for people first. */
function asText(file: Uint8Array): string {
  let bytes = '';
  for (const byte of file) bytes += String.fromCharCode(byte);
  return `ALIVE 0.4 recording, please copy all of it\n${btoa(bytes)}\nend of the recording`;
}

let box: HTMLDialogElement | undefined;
function show(file: Uint8Array): void {
  box?.remove();
  const dialog = (box = document.createElement('dialog'));
  dialog.className = 'copy-recording'; dialog.setAttribute('aria-labelledby', 'copyTitle');
  dialog.innerHTML = '<h2 id="copyTitle">Your recording</h2><p>This page cannot give you a file, so here is the recording as text. Copy all of it and send it in an email or a message.</p><textarea readonly aria-label="The recording as text"></textarea><div class="acts"><button class="btn main" autofocus>Copy the recording</button><button class="btn">Close</button><span role="status"></span></div>';
  const text = dialog.querySelector('textarea')!, [copy, close] = dialog.querySelectorAll('button'), said = dialog.querySelector('span')!;
  text.value = asText(file);
  copy!.onclick = async () => {
    let done = await navigator.clipboard?.writeText(text.value).then(() => true, () => false);
    if (!done) { text.select(); done = document.execCommand('copy'); }
    said.textContent = done ? 'Copied. Now paste it in a message.' : 'Select the text and copy it yourself.';
  };
  close!.onclick = () => dialog.close();
  dialog.onclose = () => { dialog.remove(); if (box === dialog) box = undefined; };
  document.body.append(dialog);
  dialog.showModal();
}
// The saved games screen takes every key. While the box is open, its keys are its own, and Tab goes round inside it.
addEventListener('keydown', (event) => {
  if (!box) return;
  event.stopImmediatePropagation();
  if (event.key !== 'Tab') return;
  event.preventDefault();
  const can = [...box.querySelectorAll<HTMLElement>('textarea, button')], at = can.indexOf(document.activeElement as HTMLElement);
  can[(at + (event.shiftKey ? -1 : 1) + can.length) % can.length]?.focus();
}, true);
