// audit_overlap.mjs <url> WxH <seconds> — filled boxes that cover each other (neither inside the other) for 1s+.
import { chromium } from "playwright";
const [url, size, secs] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number);
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const p = await b.newPage({ viewport: { width, height } });
await p.goto(url);
await p.evaluate(async () => {
  await window.ready;
  await document.fonts.load("700 64px Barlow");
  await document.fonts.load("600 64px Barlow");
  await document.fonts.ready;
});
const found = await p.evaluate(async (secs) => {
  const out = {},
    run = {};
  for (let t = 0; t < secs; t += 0.25) {
    await window.seek(t);
    const boxes = [...document.querySelectorAll("body div")].filter((el) => {
      if (!el.textContent.trim() || el.offsetWidth < 80 || el.offsetHeight < 50) return false;
      const cs = getComputedStyle(el);
      if (cs.transform.includes("matrix") && !/matrix\(1, 0, 0, 1|matrix\(([\d.]+), 0, 0, \1/.test(cs.transform))
        return false; // rotated: a stamp
      const filled =
        (cs.backgroundColor !== "rgba(0, 0, 0, 0)" && !cs.backgroundColor.endsWith(", 0)")) ||
        cs.backgroundImage !== "none";
      if (!filled || parseFloat(cs.borderTopLeftRadius) < 4) return false;
      let op = 1;
      for (let a = el; a && a !== document.body; a = a.parentElement) op *= +getComputedStyle(a).opacity;
      return op > 0.6;
    });
    const now = new Set();
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i],
          B = boxes[j];
        if (A.contains(B) || B.contains(A)) continue;
        const a = A.getBoundingClientRect(),
          c = B.getBoundingClientRect();
        const w = Math.min(a.right, c.right) - Math.max(a.left, c.left),
          h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
        if (w < 12 || h < 12) continue;
        const k = [A, B].map((e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 22)).join(" ⨯ ");
        now.add(k);
        run[k] = (run[k] ?? 0) + 1;
        if (run[k] >= 4 && !out[k]) out[k] = { t: t - 0.75, w: Math.round(w), h: Math.round(h) };
      }
    for (const k of Object.keys(run)) if (!now.has(k)) run[k] = 0;
  }
  return out;
}, +secs);
for (const [k, v] of Object.entries(found)) console.log(`  ${v.t.toFixed(2)}s  ${v.w}x${v.h}  ${k}`);
await b.close();
