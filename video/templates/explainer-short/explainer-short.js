// An explainer's Short (1080x1920, 60 s), from the run Short's parts, on its song's Short edit (music/fits/<song>.js,
// "short"): the same steps as the trailer (games/<g>/video.js, templates/explainer), cut down. The plan:
//   - bar 0 (two if the bars are short): the mode and its hook, as the music rises in;
//   - the steps (V.short.steps picks which), sharing the bars to the climax: the headline and the cards (rows of up
//     to three, all the same size), the turn at the step's middle bar, the line under it;
//   - on the Short's last big drop the climax (V.climax: a big word and a stamp), then the win, then the end card.
const W = 1080,
  H = 1920;
const FIT = window.FITS[V.song];
const FS = FIT.short;
const P = FS.P;
const BAR = 4 * P;
const barAt = (k) => FS.t0 + k * BAR;
const bt = (k) => FS.t0 + k * P;
const on3 = (k) => barAt(k) + 2 * P;
const END = 60.0;
const NB = Math.floor((END - 0.3 - FS.t0) / BAR + 1e-6);
const SECS = FS.sections.filter((s) => s.bar < NB);
const NS = Object.keys(SLOT_XY).length;

// ── Beat clock ─────────────────────────────────────────────────────
const LEVEL = { quiet: 0.35, mid: 0.85, loud: 1.2 };
const beatIndex = (t) => Math.floor((t - FS.t0) / P + 1e-6);
function energy(t) {
  const b = (t - FS.t0) / BAR;
  let e = LEVEL[SECS[0].level];
  for (const s of SECS) if (b >= s.bar) e = LEVEL[s.level];
  if (t < BAR) e *= 0.5 + 0.5 * clamp(t / BAR);
  return e;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - bt(k);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick: Math.exp(-since / 0.11), barKick: bar ? Math.exp(-since / 0.18) : 0, barNo: Math.floor(k / 4) };
}
const glowAt = (t) => {
  const { kick, barKick } = kicks(t);
  return clamp(energy(t) * (0.35 * kick + 0.65 * barKick));
};

// ── Easing and pieces ──────────────────────────────────────────────
const clamp = (u) => Math.min(1, Math.max(0, u));
const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const back = (u) => {
  u = clamp(u);
  const c1 = 1.9,
    c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};
const popAt = (t, tb, dur = 0.2) => (t < tb ? null : back((t - tb) / dur));
const pulseAt = (t, tb) => (t >= tb ? Math.exp(-(t - tb) / 0.25) : 0);
function pop(t, tb, html, { x = W / 2, y = H / 2, dur = 0.2, from = 0.6 } = {}) {
  const p = popAt(t, tb, dur);
  if (p === null) return "";
  const s = from + (1 - from) * p;
  return `<div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;transform-origin:${x}px ${y}px;transform:scale(${s});opacity:${clamp(p * 1.4)}">${html}</div>`;
}
function slide(t, tb, html, dx = 0, dy = 0, dur = 0.18) {
  if (t < tb) return "";
  const e = easeOut((t - tb) / dur);
  return `<div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;transform:translate(${dx * (1 - e)}px,${dy * (1 - e)}px);opacity:${clamp(e * 1.5)}">${html}</div>`;
}
const text = (s, x, y, size, extra = "") =>
  `<div class="abs barlow" style="left:${x}px;top:${y}px;font-size:${size}px;line-height:.92;${extra}">${s}</div>`;
const centerText = (s, y, size, extra = "") =>
  `<div class="abs barlow" style="left:0;width:${W}px;top:${y}px;text-align:center;font-size:${size}px;line-height:.92;${extra}">${s}</div>`;
const sub = "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600";
const stamp = (t, tb, label, color, x, y, size = 120, rot = -8) => {
  const p = popAt(t, tb, 0.16);
  if (p === null) return "";
  const s = 1.9 - 0.9 * p;
  return `<div class="stamp" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${s});opacity:${clamp(p * 2)}">${label}</div>`;
};
const chip = (s, x, y, size = 34, bg = "#f59e0b", fg = "#111") =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px;background:${bg};color:${fg};white-space:nowrap">${s}</div>`;
const cchip = (s, y, size = 34, bg, fg) =>
  `<div class="abs" style="left:0;width:${W}px;top:${y}px;display:flex;justify-content:center">${chip(s, 0, 0, size, bg, fg).replace("chip abs", "chip").replace("left:0px;top:0px;", "position:relative;")}</div>`;
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
const money = (v) => (typeof v === "number" ? `$${v}` : v);

// ── The plan ───────────────────────────────────────────────────────
const HOOK = BAR < 2.6 ? 2 : 1;
const ENDCARD = Math.max(2, Math.ceil(5.5 / BAR));
let WIN = Math.max(1, Math.ceil(3.5 / BAR));
const STEPS = (V.short?.steps ?? (V.steps ?? V.seasons).map((_, i) => i)).map((i) => ({
  ...(V.steps ?? V.seasons)[i],
  idx: i,
}));
const SB0 = BAR < 2 ? 3 : 2; // bars a step, at least
const CLIMAX = (() => {
  const need = HOOK + SB0 * STEPS.length;
  const ok = SECS.filter((s) => s.level === "loud" && s.bar + 1 + WIN + ENDCARD <= NB && s.bar >= need);
  const c = ok.length ? ok[ok.length - 1].bar : 0;
  return c >= need ? c : NB - ENDCARD - WIN - 1;
})();
WIN = Math.max(WIN, Math.min(3, NB - CLIMAX - 1 - ENDCARD - 1));
const WIN_AT = CLIMAX + 1;
const END_AT = WIN_AT + WIN;
// The steps share every bar from the hook to the climax; the first ones get a bar more when they don't divide evenly.
const AVAIL = CLIMAX - HOOK;
const LENS = STEPS.map((_, i) => Math.floor(AVAIL / STEPS.length) + (i < AVAIL % STEPS.length ? 1 : 0));
const STARTS = LENS.map((_, i) => HOOK + LENS.slice(0, i).reduce((a, b) => a + b, 0));
const SB = Math.min(...LENS);
const RUN_AT = HOOK;
const FIRST = HOOK;
console.log(`short bars ${NB}: steps ${FIRST}-${CLIMAX} (${SB} each), climax ${CLIMAX}, end ${END_AT}`);
const scenes = [];
const bars = (k0, k1, draw) =>
  scenes.push({
    t0: k0 === 0 ? 0 : barAt(k0),
    t1: k1 === null ? END : barAt(k1),
    draw: (t) =>
      draw(
        t,
        (k) => barAt(k0 + k),
        (k) => on3(k0 + k),
      ),
  });

// Bars before the steps: the mode and its hook.
bars(0, FIRST, (t, bn, b3) => {
  let h =
    hit(t, bn(0)) +
    centerText(`Game mode ${String(V.no).padStart(2, "0")}`, 160, 40, "color:#fbbf24;letter-spacing:.3em");
  h += pop(t, bn(0), centerText(V.name, 420, V.name.length > 16 ? 104 : V.name.length > 9 ? 150 : 190), { y: 500 });
  h += pop(t, b3(0), centerText(V.short?.hook ?? V.hook.big, 620, 88, "color:#fbbf24;padding:0 60px"), { y: 670 });
  h += slide(
    t,
    FIRST > 1 ? bn(1) : b3(0) + P,
    centerText(V.short?.line ?? V.hook.line, 860, 56, sub + ";padding:0 80px"),
    0,
    16,
  );
  return h;
});
// The steps' labels along the top, the current one lit.
function labels(t, cur, at) {
  return `<div class="abs" style="left:40px;right:40px;top:120px;display:flex;justify-content:center;gap:22px;flex-wrap:wrap">${STEPS.map(
    (s, i) =>
      `<div class="barlow" style="font-size:${i === cur ? 36 : 28}px;letter-spacing:.1em;color:${i === cur ? "#fbbf24" : i < cur ? "#a3a3a3" : "#3f3f46"};transform:scale(${1 + 0.2 * (i === cur ? pulseAt(t, at) : 0)})">${s.label ?? `Season ${s.idx + 1}`}</div>`,
  ).join("")}</div>`;
}
STEPS.forEach((s, n) => {
  const k0 = STARTS[n],
    SB = LENS[n];
  bars(k0, k0 + SB, (t) => {
    const bn = (k) => barAt(k0 + k);
    const b3 = (k) => on3(k0 + k);
    let h = labels(t, n, bn(0)) + hit(t, bn(0), 0.5);
    const turn = SB > 1 ? bn(Math.max(1, Math.floor(SB / 2))) : b3(0);
    const turned = t >= turn;
    const cards = s.shortCards ?? (s.cards ? s.cards.slice(0, 6) : null);
    h += pop(t, bn(0), centerText(s.a, 300, s.a.length > 22 ? 76 : 92, "padding:0 50px"), {
      y: 360,
      from: 1.3,
      dur: 0.16,
    });
    if (!cards) {
      const pts = s.points ?? [];
      const up = pts.length ? 140 : 0;
      h += pop(t, bn(0) + P, centerText(`<span style="font-size:.5em">${s.icon ?? ""}</span>`, 620 - up, 300), {
        y: 800 - up,
      });
      if (s.b) h += slide(t, turn, centerText(s.b, 1100 - up, 58, "color:#d4d4d4;padding:0 70px"), 0, 20);
      pts.forEach((pt, k) => {
        if (1120 + k * 80 > 1540) return;
        const c = chip(pt, 0, 0, 46, "#1f1f1f", "#fafafa")
          .replace("chip abs", "chip")
          .replace("left:0px;top:0px;", "position:relative;border:2px solid #3f3f46;");
        h += slide(
          t,
          turn + P * (1 + k),
          `<div class="abs" style="left:0;width:${W}px;top:${1120 + k * 80}px;display:flex;justify-content:center">${c}</div>`,
          0,
          14,
        );
      });
      return h;
    }
    const n2 = cards.length,
      per = n2 === 4 ? 2 : Math.min(3, n2),
      rows = Math.ceil(n2 / per),
      GAP = 30,
      w = rows > 2 ? 250 : 300,
      hgt = (w * 380) / 300,
      top = rows > 2 ? 470 : rows > 1 ? 520 : 640;
    cards.forEach((c0, i) => {
      const row = Math.floor(i / per),
        inRow = Math.min(per, n2 - row * per),
        col = i - row * per;
      const x0 = (W - (inRow * w + (inRow - 1) * GAP)) / 2;
      const cx = x0 + col * (w + GAP),
        cy = top + row * (hgt + 56);
      const c = turned
        ? { ...c0, ...(c0.after ?? {}), hide: c0.after?.hide ?? (c0.reveal ? false : c0.hide) }
        : { ...c0, hide: c0.hide || c0.reveal };
      const lift = turned && c0.after?.glow ? 1.06 : 1;
      h += pop(
        t,
        bn(0) + P * Math.min(3, 0.5 + i * 0.5),
        `<div class="abs" style="left:0;top:0;width:${W}px;height:${H}px;transform-origin:${cx + w / 2}px ${cy + hgt / 2}px;transform:scale(${lift})">${miniCard(c, cx, cy, w)}</div>`,
        { x: cx + w / 2, y: cy + hgt / 2, from: 0.7, dur: 0.16 },
      );
    });
    // Below the cards, kept above YouTube's caption (the bottom ~15%).
    const below = Math.min(1440, top + rows * (hgt + 56) + 10);
    if (s.big)
      h +=
        pop(t, turn, centerText(s.big, below, 76, `color:${s.bigColor ?? "#fbbf24"};padding:0 40px`), {
          y: below + 40,
          from: 1.4,
          dur: 0.16,
        }) + hit(t, turn, 0.5);
    if (s.b && below + (s.big ? 100 : 0) < 1560)
      h += slide(
        t,
        SB > 2 ? turn + BAR : turn + 2 * P,
        centerText(s.b, below + (s.big ? 100 : 10), 46, "color:#d4d4d4;padding:0 60px"),
        0,
        16,
      );
    return h;
  });
});
// The climax, on the last big drop.
bars(CLIMAX, WIN_AT, (t, bn, b3) => {
  const C = V.climax ?? { big: V.name, stamp: "Coming soon" };
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(C.big, 560, Math.min(220, Math.floor(1900 / C.big.length))), {
    y: 660,
    from: 1.7,
    dur: 0.16,
  });
  h += stamp(t, b3(0), C.stamp, C.stampColor ?? "#fbbf24", W / 2, 1000, 150, -6) + hit(t, b3(0), 0.6);
  return h;
});
// The win.
bars(WIN_AT, END_AT, (t, bn, b3) => {
  let h = "";
  const wsz = Math.min(180, Math.floor(1900 / Math.max(...V.win.title.split("<br>").map((x) => x.length))));
  h += pop(t, bn(0), centerText(V.win.title, 520, wsz, "padding:0 40px"), { y: 640, from: 1.4, dur: 0.16 });
  if (V.short?.winLine ?? V.win.line)
    h += slide(t, b3(0), centerText(V.short?.winLine ?? V.win.line, 900, 66, "color:#fbbf24;padding:0 60px"), 0, 20);
  return h;
});
// The end card.
bars(END_AT, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:400px;top:330px"><img src="../../shared/assets/icon.svg" style="width:280px;height:280px;border-radius:60px;box-shadow:0 30px 120px rgba(245,158,11,.4)"></div>`,
    { y: 470 },
  );
  h += pop(t, b3(0), centerText(`Courtside<br><span class="amber">GM</span>`, 680, 240), { y: 900 });
  h += slide(t, bn(1), centerText("Play free", 1150, 100, "color:#fbbf24"), 0, 20);
  h += slide(t, bn(1), centerText("courtsidegm.com", 1265, 100), 0, 20);
  h += slide(t, b3(1), centerText(`${V.name} · 30+ game modes`, 1410, 52, sub), 0, 20);
  return h;
});
// ── Background: a full court, standing up, glowing with the beat ───
const bg = document.getElementById("bg");
const g = bg.getContext("2d");
function drawCourt(alpha, clipTop = 0, clipBot = 2000) {
  const s = 19,
    CWd = 50 * s,
    CHt = 94 * s,
    x0 = (1160 - CWd) / 2,
    y0 = (2000 - CHt) / 2,
    cx = x0 + CWd / 2;
  g.save();
  g.beginPath();
  g.rect(0, clipTop, 1160, clipBot - clipTop);
  g.clip();
  if (alpha > 0.25) {
    g.shadowColor = "rgba(251,191,36,.9)";
    g.shadowBlur = 14;
  }
  g.strokeStyle = `rgba(251,191,36,${alpha})`;
  g.lineWidth = 4;
  g.strokeRect(x0, y0, CWd, CHt);
  g.beginPath();
  g.moveTo(x0, y0 + CHt / 2);
  g.lineTo(x0 + CWd, y0 + CHt / 2);
  g.stroke();
  g.beginPath();
  g.arc(cx, y0 + CHt / 2, 6 * s, 0, Math.PI * 2);
  g.stroke();
  for (const side of [0, 1]) {
    const dir = side ? -1 : 1;
    const base = side ? y0 + CHt : y0;
    const hoop = base + dir * 5.25 * s;
    g.strokeRect(cx - 8 * s, side ? base - 19 * s : base, 16 * s, 19 * s);
    g.beginPath();
    g.arc(cx, base + dir * 19 * s, 6 * s, 0, Math.PI * 2);
    g.stroke();
    const a = Math.asin(22 / 23.75);
    g.beginPath();
    g.moveTo(cx - 22 * s, base);
    g.lineTo(cx - 22 * s, base + dir * 14 * s);
    if (side) g.arc(cx, hoop, 23.75 * s, Math.PI + (Math.PI / 2 - a), 2 * Math.PI - (Math.PI / 2 - a), false);
    else g.arc(cx, hoop, 23.75 * s, Math.PI - (Math.PI / 2 - a), Math.PI / 2 - a, true);
    g.lineTo(cx + 22 * s, base);
    g.stroke();
    g.beginPath();
    g.arc(cx, hoop, 0.75 * s, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
function drawBg(t) {
  const { kick, barKick } = kicks(t);
  const E = energy(t);
  g.fillStyle = "#070707";
  g.fillRect(0, 0, 1160, 2000);
  const glow = 0.22 + 0.12 * E * (0.4 * kick + 0.6 * barKick);
  const grd = g.createRadialGradient(580, 1000, 50, 580, 1000, 1000);
  grd.addColorStop(0, `rgba(120,80,10,${glow})`);
  grd.addColorStop(1, "rgba(7,7,7,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 1160, 2000);
  const base = 0.06 + 0.1 * E * barKick + 0.04 * kick * E;
  const lit = 0.55 + 0.15 * clamp(E * (0.4 * kick + 0.6 * barKick));
  drawCourt(base);
  drawPulse(g, 1160, 2000, 580, 1000, 114, (a) => drawCourt(a));
}

// ── Seek ───────────────────────────────────────────────────────────
const stage = document.getElementById("stage");
const fade = document.getElementById("fade");
window.seek = function (time) {
  setBeat(time, kicks, energy);
  drawBg(time);
  const sc = scenes.find((s) => time >= s.t0 && time < s.t1) ?? scenes[scenes.length - 1];
  stage.innerHTML = sc.draw(time);
  stage.style.transform = frameHit();
  bg.style.transform = stage.style.transform;
  fade.style.opacity = time > END - 1.3 ? clamp((time - (END - 1.3)) / 1.2) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
window.SECTIONS = [0, barAt(Math.round((FIRST + CLIMAX) / 2)), barAt(CLIMAX), END];
window.PLAN = { NB, FIRST, RUN_AT, CLIMAX, WIN_AT, END_AT, SB, BAR, t0: FS.t0 };
const keep = document.createElement("div");
keep.style.cssText = "position:absolute;left:-99999px;top:0";
document.body.appendChild(keep);
window.ready = Promise.all([
  ...["../../shared/assets/icon.svg"].map((src) => {
    const i = new Image();
    i.src = src;
    keep.appendChild(i);
    return i.decode();
  }),
  document.fonts.ready,
]);
