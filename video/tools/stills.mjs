// Screenshot a template page at chosen times, to check layouts before a full render.
// usage: node video/tools/stills.mjs <page url> <WxH> <out dir> <t1> [t2 ...]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [url, size, out, ...times] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width, height } });
page.on("pageerror", (e) => console.log("page error:", e.message));
page.on("console", (m) => console.log("console:", m.text()));
await page.goto(url);
await page.evaluate(() => window.ready);
for (const t of times.map(Number)) {
  await page.evaluate((x) => window.seek(x), t);
  await page.screenshot({ path: `${out}/still-${t}.jpg`, quality: 80 });
}
await browser.close();
