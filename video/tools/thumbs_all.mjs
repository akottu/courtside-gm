// thumbs_all.mjs <out dir> [id ...]: renders every trailer's thumbnail (templates/thumb/thumbs.js) as
// "NN - <Mode> - Thumbnail.jpg", 1920x1080. Needs the video server on :8095.
import { chromium } from "playwright";
import fs from "node:fs";
const [out, ...only] = process.argv.slice(2);
const window = {};
eval(fs.readFileSync(new URL("../templates/thumb/thumbs.js", import.meta.url), "utf8"));
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
page.on("pageerror", (e) => console.log("page error:", e.message));
for (const [id, T] of Object.entries(window.THUMBS)) {
  if (only.length && !only.includes(id)) continue;
  await page.goto(`http://127.0.0.1:8095/templates/thumb/index.html?g=${T.game}&t=${id}`);
  await page.evaluate(async () => {
    await window.ready;
    await document.fonts.ready;
  });
  await page.waitForTimeout(200);
  const name = T.mode === "Daily Draft" ? "Daily Draft" : T.mode;
  const file = `${out}/${String(T.no).padStart(2, "0")} - ${name} - Thumbnail.jpg`;
  await page.screenshot({ path: file, type: "jpeg", quality: 92 });
  console.log(file);
}
await b.close();
