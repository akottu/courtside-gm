// audit_boxes.mjs <url> WxH <seconds> — rows of boxes (same parent, same top) whose widths or heights differ.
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
  const out = {};
  for (let t = 0; t < secs; t += 0.5) {
    await window.seek(t);
    const boxes = [...document.querySelectorAll("body div")].filter((el) => {
      if (!el.textContent.trim() || el.offsetWidth < 60 || el.offsetHeight < 40) return false;
      const cs = getComputedStyle(el);
      const filled =
        cs.backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== "none";
      if (!filled || parseFloat(cs.borderTopLeftRadius) < 4) return false;
      let op = 1;
      for (let a = el; a && a !== document.body; a = a.parentElement) op *= +getComputedStyle(a).opacity;
      return op > 0.3;
    });
    const rows = {};
    for (const el of boxes) {
      const r = el.getBoundingClientRect();
      // a row: same parent, centres on one line (works for absolutely placed tiles too)
      const kind =
        el.className.replace(/\b(empty|abs|lit|hit|won|lost|on)\b/g, "").trim() ||
        "div:" + (el.getAttribute("style") || "").match(/border-radius:[^;]*/)?.[0];
      const k = "row" + Math.round((r.top + r.height / 2) / 24) + ":" + kind;
      (rows[k] ??= []).push(el);
      const c = "col" + Math.round((r.left + r.width / 2) / 24) + ":" + kind; // a column of stacked boxes
      (rows[c] ??= []).push(el);
    }
    for (const els of Object.values(rows)) {
      if (els.length < 2) continue;
      const ws = els.map((e) => e.offsetWidth),
        hs = els.map((e) => e.offsetHeight);
      const dw = Math.max(...ws) - Math.min(...ws),
        dh = Math.max(...hs) - Math.min(...hs);
      if (dw > 3 || dh > 3) {
        const key = els.map((e) => e.textContent.trim().replace(/\s+/g, " ").slice(0, 18)).join(" | ");
        if (!out[key]) out[key] = { t, ws, hs };
      }
    }
  }
  return out;
}, +secs);
for (const [k, v] of Object.entries(found))
  console.log(`  ${v.t.toFixed(1)}s  w ${v.ws.join(",")}  h ${v.hs.join(",")}  ${k}`);
await b.close();
