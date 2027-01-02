// Tries the page in a browser and takes the report's pictures: node docs/approvals/069-new-camps/source/look.mjs [part]
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright"),
  url = new URL("../play.html", import.meta.url).href,
  out = fileURLToPath(new URL("..", import.meta.url)),
  browser = await chromium.launch();
const shot = (p, name, clip) =>
  p.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 82, clip });
const open = async ({
  world = "12",
  width = 1280,
  height = 800,
  dark = false,
  scale = 1,
} = {}) => {
  const p = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
    colorScheme: dark ? "dark" : "light",
  });
  p.setDefaultTimeout(100_000);
  p.faults = [];
  p.on("pageerror", (e) => p.faults.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.faults.push(m.text()));
  await p.goto(url);
  await p.evaluate((n) => begin(n), world);
  p.game = p.frameLocator("#frame");
  await p.game.locator(".top").waitFor();
  await p.waitForTimeout(900);
  p.inside = p.frames().find((f) => f !== p.mainFrame());
  p.list = () => p.locator("#why").textContent();
  p.says = () => p.game.locator("#advisors").innerText();
  p.day = async () => Number((await p.list()).match(/Day (\d+)/)[1]);
  /** Until the settlers leave, slowly enough to see them go. */
  p.skip = async () => {
    await p.evaluate(() => set(2));
    await p.until(/people leave/, p.list);
    await p.evaluate(() => set(1));
    await p.waitForFunction(() => out);
  };
  p.pace = (n) => p.evaluate((x) => set(x), n);
  p.chase = (on) => p.evaluate((x) => chase(x), on);
  p.bare = async () => {
    await p.addStyleTag({ content: "form,#why{display:none!important}" });
    await p.waitForTimeout(600);
  };
  p.until = async (when, what) => {
    for (
      const end = Date.now() + 90_000;
      !when.test(await what());
      await p.waitForTimeout(60)
    )
      assert.ok(Date.now() < end, `${when}: ${await what()}`);
  };
  p.till = async (day) => {
    while ((await p.day()) < day) await p.waitForTimeout(40);
  };
  p.clock = (n) =>
    p.game
      .locator(".clock .seg button")
      .nth(n)
      .evaluate((b) => b.click());
  p.priority = (n) =>
    p.game
      .getByRole("group", { name: "Expansion focus" })
      .locator("button")
      .nth(n)
      .evaluate((b) => b.click());
  /** Further away, to see more land. */
  p.out = async (times) => {
    for (let i = 0; i < times; i++) {
      await p.game.locator("#game").press("-");
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(500);
  };
  /** Where the middle of the group is on the screen. */
  p.group = async () => {
    const at = await p.inside.evaluate(() => CAMERA.toScreen(GROUP.x, GROUP.y)),
      box = await p.locator("#frame").boundingBox();
    return { x: box.x + at.x, y: box.y + at.y };
  };
  p.note = (words) => p.until(words, p.list);
  /** Runs fast until the list says this, and then at the usual pace. */
  p.fastTo = async (words, pace = 10) => {
    await p.pace(pace);
    await p.note(words);
    await p.pace(1);
  };
  p.still = async (name, clip) => {
    await p.clock(0);
    await p.waitForTimeout(700);
    await shot(p, name, clip);
    await p.clock(1);
  };
  return p;
};
const done = async (p, word) => {
  assert.deepEqual(p.faults, []);
  await p.close();
  console.log(word);
};
const part = process.argv[2],
  parts = {
    // One group from its village to its camp, and the road home.
    story: async () => {
      const p = await open({ scale: 2 });
      await p.bare();
      await p.skip();
      await p.chase(true);
      const left = await p.day();
      await p.till(left + 2);
      await p.still("leave");
      await p.till(left + 4);
      await p.still("way");
      await p.note(/is founded/);
      await p.waitForTimeout(1500);
      await p.still("camp");
      await done(p, "from the village to the camp");
    },
    // The road, as far as it is in the rules. A slow browser draws it later, so we look away and back.
    road: async () => {
      const p = await open({ scale: 2 });
      await p.bare();
      await p.fastTo(/is founded/);
      await p.chase(false);
      await p.out(2);
      const look = async (words, name) => {
        await p.fastTo(words);
        await p.inside.evaluate(() => {
          Object.assign(globalThis, { WAS: [CAMERA.x, CAMERA.y] });
          CAMERA.lookAt(CAMERA.x + 3000, CAMERA.y + 2000);
        });
        await p.waitForTimeout(900);
        await p.inside.evaluate(() => CAMERA.lookAt(...WAS));
        await p.waitForTimeout(1200);
        await p.still(name);
      };
      await p.inside.evaluate(() => CAMERA.lookAt(CAMERA.x + 60, CAMERA.y - 150));
      await look(/Road to \w+: 2\.[2-9]/, "road");
      await look(/is ready/, "ready");
      console.log(await p.list());
      await done(p, "the road home");
    },
    // At the same size as the ten of the opening in report 041.
    near: async () => {
      const p = await open({ scale: 2 });
      await p.bare();
      await p.skip();
      await p.chase(true);
      const left = await p.day();
      await p.till(left + 5);
      await p.clock(0);
      await p.waitForTimeout(700);
      const { x, y } = await p.group();
      console.log(await p.inside.evaluate(() => [CAMERA.level, CAMERA.zoom, HOW_MANY]));
      await shot(p, "ten", { x: x - 130, y: y - 80, width: 260, height: 160 });
      await done(p, "ten close by");
    },
    low: async () => {
      const p = await open();
      await p.priority(0);
      await p.note(/Expansion is Low/);
      await p.pace(20);
      await p.till(400);
      assert.match(await p.list(), /Nobody has left/);
      await done(p, "Low: nobody in 90 days, while there is room");
    },
    hills: async () => {
      const p = await open({ world: "6" });
      await p.fastTo(/is ready/);
      await done(p, `hills: ${await p.list()}`);
    },
    full: async () => {
      const p = await open({ world: "13" });
      await p.fastTo(/is ready/);
      assert.match(await p.list(), /as the village is full/);
      await done(p, `full village: ${await p.list()}`);
    },
    ...Object.fromEntries(
      [
        [320, 640],
        [390, 844],
        [900, 700],
        [1920, 1080],
      ].map(([width, height]) => [
        `w${width}`,
        async () => {
          const p = await open({ width, height, dark: width === 1920, scale: width === 390 ? 2 : 1 });
          await p.skip();
          await p.chase(true);
          const left = await p.day();
          await p.till(left + 4);
          await p.clock(0);
          await p.bare();
          const fits = () => document.documentElement.scrollWidth <= innerWidth;
          assert.ok((await p.inside.evaluate(fits)) && (await p.evaluate(fits)), `${width}`);
          if (width === 390) await shot(p, "phone");
          if (width === 1920) await shot(p, "dark");
          await done(p, `${width} wide`);
        },
      ]),
    ),
  };
assert.ok(!part || parts[part], `no part ${part}`);
for (const [name, run] of Object.entries(parts)) if (!part || part === name) await run();
await browser.close();
