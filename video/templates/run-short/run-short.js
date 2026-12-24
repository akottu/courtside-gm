// A solo run mode's Short (from the auction Short's parts) (1080x1920, 60 s), laid out on its song's Short edit (music/fits/<song>.js,
// "short"): the same game as the trailer (games/<g>/video.js), cut down. The plan:
//   - bar 0 (two if the bars are short): the mode and its hook, as the music rises in;
//   - a round a bar (two to a bar if there are many), the card and bids on beat 1, the player landing on beat 3;
//   - the lineups, then the series, timed back so the deciding game lands on the Short's last big drop;
//   - the win, then the end card.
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
// A stage a part: its label, both teams landing, the power, the result (two bars; one if the bars are long
// and there are many stages). The last stage's result lands on the Short's last big drop.
const HOOK = BAR < 2 ? 2 : 1;
const ENDCARD = Math.max(2, Math.ceil(5.5 / BAR));
let WIN = Math.max(1, Math.ceil(3.5 / BAR));
const STAGES = (V.short?.stages ?? V.stages.map((_, i) => i)).map((i) => ({ ...V.stages[i], idx: i }));
const SB0 = BAR < 2 ? 3 : 2; // bars a stage, at least
const CLIMAX = (() => {
  const need = HOOK + SB0 * (STAGES.length - 1) + (SB0 - 1);
  const ok = SECS.filter((s) => s.level === "loud" && s.bar + 1 + WIN + ENDCARD <= NB && s.bar >= need);
  const c = ok.length ? ok[ok.length - 1].bar : 0;
  return c >= need ? c : NB - ENDCARD - WIN - 1;
})();
WIN = Math.max(WIN, Math.min(3, NB - CLIMAX - 1 - ENDCARD - 1));
const WIN_AT = CLIMAX + 1;
const END_AT = WIN_AT + WIN;
// Stages back from the climax: the last stage's result bar is the climax.
// The stages share every bar from the hook to the climax, so the run starts right after the hook.
const SB = Math.max(SB0, Math.floor((CLIMAX + 1 - HOOK) / STAGES.length));
const RUN_AT = CLIMAX + 1 - SB * STAGES.length;
const FIRST = Math.max(HOOK, RUN_AT);
console.log(`short bars ${NB}: run ${FIRST}-${CLIMAX + 1}, climax ${CLIMAX}, end ${END_AT}`);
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

// Your team stands on the bottom half of the background court; theirs on the top for the lineups.
const FT = 19,
  CX0 = 65,
  TOP = 67,
  BOT = 1853;
const LIFT = 70; // clear of YouTube's caption
const SPOT = Object.fromEntries(Object.entries(SLOT_XY).map(([k, [x, y]]) => [k, [x / 10, (y * 47) / 480 + 0.1]]));
// Squeezed toward the baselines (0.78: as far as the cards go without touching), so the middle of the court is free for the round's name and result.
const spotXY = (pos, top = true) => [
  CX0 + SPOT[pos][0] * FT,
  top ? TOP + 10 + SPOT[pos][1] * FT * 0.78 : BOT - SPOT[pos][1] * FT * 0.78 - LIFT,
];
function team(slots, top = true, pulses = {}, k = NS === 3 ? 2 : 1.75) {
  return Object.keys(SPOT)
    .map((pos) => {
      const [x, y] = spotXY(pos, top);
      const [cx, cy] = SLOT_XY[pos];
      return `<div class="abs" style="left:${x}px;top:${y}px;transform:scale(${k});transform-origin:0 0"><div class="abs" style="left:${-cx}px;top:${-cy}px">${token(pos, slots[pos], pulses[pos] ?? 0, top ? "them" : "you")}</div></div>`;
    })
    .join("");
}
const tab = (inner, pos, size) =>
  `<div class="abs barlow" style="${pos};font-size:${size}px;line-height:1;background:rgba(7,7,7,.92);padding:10px 22px 4px;border-radius:16px;box-shadow:0 0 0 2px rgba(251,191,36,.18)">${inner}</div>`;
// The path along the top: a pip per stage of the whole run.
function path(t, upTo, litAt = -1) {
  const n = V.pathLen ?? V.stages.length;
  const W0 = Math.min(940, n * 150),
    x0 = (W - W0) / 2,
    step = W0 / n;
  // One size for every label, small enough that the longest fits beside its neighbours (Barlow caps: ~0.47em a letter).
  const named = (V.pathLabels ?? []).map((l, i) => [l, i]).filter(([l]) => l);
  const labelPx = Math.min(
    24,
    ...named.map(([l, i], k) => {
      const gap = Math.min(named[k + 1] ? named[k + 1][1] - i : 99, k ? i - named[k - 1][1] : 99);
      return Math.floor((gap * step - 16) / (0.47 * l.length));
    }),
  );
  let h = "";
  for (let i = 0; i < n; i++) {
    const s = V.stages[i];
    const done = i < upTo || (i === upTo && litAt >= 0 && t >= litAt);
    const col = done ? (s && !s.won ? "#f87171" : "#fbbf24") : "#3a3a3a";
    const pu = i === upTo && litAt >= 0 ? pulseAt(t, litAt) : 0;
    h += `<div class="abs" style="left:${x0 + i * step + step * 0.1}px;top:70px;width:${step * 0.8}px;height:14px;border-radius:7px;background:${col};box-shadow:0 0 ${done ? 10 + 30 * pu : 0}px ${col}"></div>`;
    if (V.pathLabels)
      h += `<div class="abs barlow" style="left:${x0 + i * step + step / 2 - 100}px;width:200px;top:96px;text-align:center;white-space:nowrap;font-size:${labelPx}px;color:${done || i === upTo ? "#d4d4d4" : "#525252"}">${V.pathLabels[i] ?? ""}</div>`;
  }
  return h;
}
// Bars before the run: the mode and its hook.
bars(0, FIRST, (t, bn, b3) => {
  let h =
    hit(t, bn(0)) +
    centerText(`Game mode ${String(V.no).padStart(2, "0")}`, 160, 40, "color:#fbbf24;letter-spacing:.3em");
  h += pop(t, bn(0), centerText(V.name, 420, V.name.length > 16 ? 104 : V.name.length > 9 ? 150 : 190), { y: 500 });
  h += pop(t, b3(0), centerText(V.short?.hook ?? V.hook.big, 620, 96, "color:#fbbf24"), { y: 670 });
  h += slide(
    t,
    FIRST > 1 ? bn(1) : b3(0) + P,
    centerText(V.short?.line ?? V.hook.line, 800, 56, sub + ";padding:0 80px"),
    0,
    16,
  );
  return h;
});
const slotOrder = (r) => Object.keys(SLOT_XY).filter((k) => r[k]);
STAGES.forEach((s, n) => {
  const k0 = RUN_AT + n * SB;
  if (k0 + SB <= FIRST) return;
  const last = n === STAGES.length - 1;
  bars(Math.max(FIRST, k0), k0 + SB, (t) => {
    const bn = (k) => barAt(k0 + k);
    const R = bn(SB - 1);
    const landAt = (j) => bn(0) + (P * (0.5 + j * 0.5) * ((SB - 1) * 4 - 1)) / 5;
    const you = {},
      them = {},
      pY = {},
      pT = {};
    slotOrder(s.user).forEach((k, j) => {
      if (t >= landAt(j)) you[k] = s.user[k];
      pY[k] = pulseAt(t, landAt(j));
    });
    slotOrder(s.cpu).forEach((k, j) => {
      if (t >= landAt(j + 0.3)) them[k] = s.cpu[k];
      pT[k] = pulseAt(t, landAt(j + 0.3));
    });
    let h = path(t, s.idx, R + 2 * P);
    h += team(them, true, pT, 1.45);
    h += team(you, false, pY, 1.45);
    h += `<div class="abs" style="left:0;width:${W}px;top:700px;height:520px;background:linear-gradient(transparent,rgba(7,7,7,.85) 20%,rgba(7,7,7,.85) 80%,transparent)"></div>`;
    h += pop(t, bn(0), centerText(s.label, 760, s.label.length > 12 ? 110 : 130, last ? "color:#fbbf24" : ""), {
      y: 820,
    });
    if (s.sub) h += slide(t, bn(0) + P, centerText(s.sub, 890, 40, sub), 0, 12);
    if (t >= landAt(5) && t < R)
      h += pop(
        t,
        landAt(5),
        centerText(
          `<span style="font-size:.4em;color:#a3a3a3;letter-spacing:.14em">Power </span><span class="amber">${s.us.toFixed(1)}</span> <span style="color:#525252;font-size:.5em">vs</span> ${s.cs.toFixed(1)}`,
          980,
          100,
        ),
        { y: 1030 },
      );
    if (t >= R) {
      const g = s.games;
      const sc =
        g.length > 1
          ? `${g.filter((x) => x[0] > x[1]).length}–${g.filter((x) => x[0] < x[1]).length}`
          : `${g[0][0]}–${g[0][1]}`;
      h += hit(t, R, last ? 1 : 0.6);
      h += pop(t, R, centerText(sc, 960, 150, `color:${s.won ? "#fbbf24" : "#f87171"}`), {
        y: 1030,
        from: 1.6,
        dur: 0.16,
      });
      h += stamp(
        t,
        R + P,
        s.won ? (s.stamp ?? "Win") : (s.stamp ?? "Out"),
        s.won ? "#fbbf24" : "#f87171",
        W / 2,
        1160,
        70,
        -5,
      );
    }
    return h;
  });
});
// The win.
bars(WIN_AT, END_AT, (t, bn, b3) => {
  let h = hit(t, bn(0));
  // As big as fits the width: 200 px, less for a long line.
  const wsz = Math.min(200, Math.floor(2100 / Math.max(...V.win.title.split("<br>").map((x) => x.length))));
  h += pop(t, bn(0), centerText(V.win.title, 460, wsz), { y: 660, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), V.win.stamp, "#fbbf24", W / 2, 1060, 220, -6) + hit(t, b3(0), 0.6);
  if (V.short?.winLine ?? V.win.line)
    h += slide(
      t,
      WIN > 1 ? bn(1) : b3(0) + P,
      centerText(V.short?.winLine ?? V.win.line, 1260, 66, "padding:0 60px"),
      0,
      20,
    );
  let c = "";
  const dt = t - bn(0);
  for (let i = 0; i < 70 && dt >= 0; i++) {
    const r = (q) => (((Math.sin(i * 127.1 + q * 311.7) * 43758.5453) % 1) + 1) % 1;
    const x = r(1) * W + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -500 + dt * (480 + r(3) * 300);
    const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c + h;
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
window.PLAN = { NB, FIRST, RUN_AT, CLIMAX, WIN_AT, END_AT, BAR, t0: FS.t0 };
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
