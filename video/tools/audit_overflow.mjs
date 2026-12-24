// audit_overflow.mjs <url> WxH <seconds> — text (measured by its glyphs) that spills out of its tile/card, or off the frame, for 1s+.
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
const found = await p.evaluate(
  async ([secs, W, H]) => {
    const out = {},
      run = {};
    const walker = () => document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = 0; t < secs; t += 0.25) {
      await window.seek(t);
      const now = new Set();
      for (let w = walker(), n; (n = w.nextNode());) {
        if (!n.textContent.trim()) continue;
        const el = n.parentElement;
        let op = 1;
        for (let a = el; a && a !== document.body; a = a.parentElement) op *= +getComputedStyle(a).opacity;
        if (op < 0.6) continue;
        const rg = document.createRange();
        rg.selectNodeContents(n);
        const r = rg.getBoundingClientRect();
        if (!r.width) continue;
        const box = el.closest(".tile,.card");
        const br = box ? box.getBoundingClientRect() : { left: 0, right: W, top: 0, bottom: H };
        const by = Math.max(br.left - r.left, r.right - br.right);
        if (by > 2) {
          const k = el.textContent.trim().slice(0, 40) + (box ? " [tile]" : " [frame]");
          now.add(k);
          run[k] = (run[k] ?? 0) + 1;
          if (run[k] >= 4 && !out[k]) out[k] = { t: t - 0.75, by: Math.round(by) };
        }
      }
      for (const k of Object.keys(run)) if (!now.has(k)) run[k] = 0;
    }
    return out;
  },
  [+secs, width, height],
);
for (const [k, v] of Object.entries(found)) console.log(`  ${v.t.toFixed(2)}s  ${v.by}px  ${k}`);
await b.close();
