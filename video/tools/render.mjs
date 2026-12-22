// Render a template page to video, one file per section (window.SECTIONS), by stepping its clock.
// usage: node video/tools/render.mjs <page url> <WxH> <out dir> [only sections, e.g. 0,3]
// e.g.   node video/tools/render.mjs http://127.0.0.1:8090/templates/landscape/ 1920x1080 /tmp/scenes
// Then join: ffmpeg -f concat -safe 0 -i list.txt -c copy video.mp4, and add the soundtrack (see README).
// Set CHROME_PATH to use a particular Chromium; otherwise Playwright's own is used.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, renameSync } from "node:fs";

const [url, size, out, onlyArg] = process.argv.slice(2);
if (!url || !size || !out) {
  console.error("usage: node render.mjs <page url> <WxH> <out dir> [only]");
  process.exit(1);
}
const [width, height] = size.split("x").map(Number);
const only = onlyArg ? onlyArg.split(",").map(Number) : null;
const FPS = 30;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width, height } });
page.on("pageerror", (e) => console.log("page error:", e.message));
await page.goto(url);
await page.evaluate(() => window.ready);
const S = await page.evaluate(() => window.SECTIONS);
for (let i = 0; i < S.length - 1; i++) {
  if (only && !only.includes(i)) continue;
  const f0 = Math.round(S[i] * FPS);
  const f1 = Math.round(S[i + 1] * FPS);
  // A temporary name that still ends in .mp4; renamed only when ffmpeg finishes cleanly.
  const tmp = `${out}/s${i}.tmp.mp4`;
  const ff = spawn(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(FPS),
      "-c:v",
      "mjpeg",
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "18",
      "-pix_fmt",
      "yuv420p",
      "-r",
      String(FPS),
      tmp,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    await page.evaluate((t) => window.seek(t), f / FPS); // seek returns a promise: images decoded
    const buf = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  const code = await new Promise((r) => ff.on("close", r));
  if (code === 0) renameSync(tmp, `${out}/s${i}.mp4`);
  console.log(`section ${i}: frames ${f0}-${f1} in ${((Date.now() - t0) / 1000).toFixed(0)}s, ffmpeg ${code}`);
}
await browser.close();
