// Makes a file of a recording that a teammate sent as text, for npm run replay:
// node docs/approvals/060-version-0-4/source/recording.mjs <text file> <new file>
import { readFileSync, writeFileSync } from 'node:fs';

const [from, to] = process.argv.slice(2), text = readFileSync(from, 'utf8'), inside = /ALIVE 0\.4 recording[^\n]*\n([\s\S]+?)end of the recording/.exec(text);
if (!inside) throw new Error('This text has no whole recording in it: its first or last line is missing.');
writeFileSync(to, Buffer.from(inside[1].replace(/[^A-Za-z0-9+/=]/g, ''), 'base64'), { flag: 'wx' });
