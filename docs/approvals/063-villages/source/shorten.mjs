// Shortens the clip: the waiting years run faster, and the moments a world loads are cut. Times are
// for the clip clip.mjs made on January 2, 2027: node docs/approvals/063-villages/source/shorten.mjs
import { execFileSync } from 'node:child_process';
import { renameSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const clip = fileURLToPath(new URL('../clip.mp4', import.meta.url)), long = clip.replace('.mp4', '-long.mp4');
renameSync(clip, long);
// From, to (seconds), times faster
const parts = [[0, 2, 1], [2, 28.5, 4], [28.5, 51, 1], [51, 60.5, 2], [60.5, 65, 1], [68, 96.5, 5], [97.5, 101, 1], [104, 132.5, 5], [133.5, 140, 1]];
const cut = parts.map(([a, b, n], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${n}[p${i}]`).join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', long, '-filter_complex', `${cut};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=1,fps=25[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '24', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', clip]);
