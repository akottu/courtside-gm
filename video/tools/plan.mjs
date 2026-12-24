import { chromium } from "playwright";
const [url, size = "1920x1080"] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const p = await b.newPage({ viewport: { width, height } });
p.on("pageerror", (e) => console.log("page error:", e.message));
await p.goto(url);
await p.evaluate(() => window.ready);
const r = await p.evaluate(() => ({
  plan: window.PLAN,
  t: (n) => 0,
  bar: 4 * P,
  t0: (window.FITS[V.song]["2m"] || {}).t0,
  sec: window.SECTIONS,
}));
console.log(JSON.stringify(r));
await b.close();
