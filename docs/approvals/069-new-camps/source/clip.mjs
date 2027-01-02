// Films the page with captions, as it really runs: node docs/approvals/069-new-camps/source/clip.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const file = (path) => fileURLToPath(new URL(path, import.meta.url)),
  dir = mkdtempSync(join(tmpdir(), "clip-")),
  size = { width: 1280, height: 720 };
const browser = await chromium.launch(),
  context = await browser.newContext({
    viewport: size,
    recordVideo: { dir, size },
  }),
  opened = Date.now(),
  p = await context.newPage(),
  game = p.frameLocator("#frame");
setTimeout(() => {
  console.error("took too long");
  process.exit(1);
}, 230_000).unref();
p.setDefaultTimeout(120_000);
const parts = [],
  now = () => (Date.now() - opened) / 1000;
const caption = (text) =>
  p.evaluate((t) => {
    const cap = document.getElementById("cap");
    cap.hidden = !t;
    cap.textContent = t;
  }, text);
/** Films something, and keeps it at this many times its speed. */
const film = async (text, run, times = 1) => {
  await caption(text);
  const from = now();
  await run();
  parts.push([from, now(), times]);
};
const wait = (seconds) => () => p.waitForTimeout(seconds * 1000),
  says = () => game.locator("#advisors").innerText();
const begin = async (n) => {
  await p.evaluate((w) => begin(w), n);
  await game.locator(".top").waitFor();
  await p.waitForTimeout(900);
};
await p.goto(new URL("../play.html", import.meta.url).href);
await p.addStyleTag({
  content:
    "form,#why{display:none!important}#cap{top:80px;bottom:auto!important;max-width:520px!important;font-size:18px!important}",
});
const pace = (n) => p.evaluate((x) => set(x), n),
  chase = (on) => p.evaluate((x) => chase(x), on),
  told = () => p.locator("#why").textContent();
const till = async (day) => {
    while (Number((await told()).match(/Day (\d+)/)[1]) < day)
      await p.waitForTimeout(40);
  },
  shown = async (when) => {
    while (!when.test(await told())) await p.waitForTimeout(60);
  };
const out = async (n) => {
  for (let i = 0; i < n; i++) {
    await game.locator("#game").press("-");
    await p.waitForTimeout(150);
  }
};
const inside = () => p.frames().find((f) => f !== p.mainFrame());
/** Looks away and back, so that a slow browser catches up with the road. This is cut out. */
const catchUp = async () => {
  await inside().evaluate(() => {
    Object.assign(globalThis, { WAS: [CAMERA.x, CAMERA.y] });
    CAMERA.lookAt(CAMERA.x + 3000, CAMERA.y + 2000);
  });
  await p.waitForTimeout(700);
  await inside().evaluate(() => CAMERA.lookAt(...WAS));
  await p.waitForTimeout(700);
};
await begin("12");
await film("Sixty people live in the village, and Expansion is High.", () => shown(/people leave/));
await chase(true);
await film("Ten of them leave, with food for 23 days.", () => till(317));
await film("They walk to good free land that the scouts found.", () => shown(/is founded/));
await chase(false);
await film("After 8 days they found a camp. It is called Riverbend.", wait(6));
await out(2);
await inside().evaluate(() => CAMERA.lookAt(CAMERA.x - 60, CAMERA.y + 100));
await catchUp();
const road = "The camp feeds itself, so the village lays a road to it. This one takes 29 days, sped up.";
await film(road, () => shown(/Road to \w+: 1\.[3-9]/), 3);
await catchUp();
await film(road, () => shown(/Road to \w+: 2\.[5-9]/), 3);
await catchUp();
await film(road, () => shown(/is ready/), 3);
await catchUp();
await film("The road is ready. Both places share one store, and people carry goods between them.", wait(9));
const video = p.video();
await context.close();
await browser.close();
const cut = parts
  .map(
    ([a, b, n], i) => `[0:v]trim=${a}:${b},setpts=(PTS-STARTPTS)/${n}[p${i}]`,
  )
  .join(";");
execFileSync("ffmpeg", [
  "-y",
  "-loglevel",
  "error",
  "-i",
  await video.path(),
  "-filter_complex",
  `${cut};${parts.map((_, i) => `[p${i}]`).join("")}concat=n=${parts.length}:v=1,fps=25[v]`,
  "-map",
  "[v]",
  "-c:v",
  "libx264",
  "-crf",
  "24",
  "-preset",
  "veryfast",
  "-pix_fmt",
  "yuv420p",
  "-movflags",
  "+faststart",
  file("../clip.mp4"),
]);
console.log(
  `${parts.reduce((sum, [a, b, n]) => sum + (b - a) / n, 0).toFixed(1)} seconds`,
);
