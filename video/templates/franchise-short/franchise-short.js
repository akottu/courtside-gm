// Franchise of the Month's Short: the month's real claims, cut down (1080x1920, 60 s), laid out on its song's Short edit (music/fits/<song>.js,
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
// A claim a part (two bars, three if the bars are short): the day, the card at its listed price, the price
// falling to what was paid, the power climbing. The last one (Triple Digits) lands on the last big drop.
const HOOK = BAR < 2 ? 2 : 1;
const ENDCARD = Math.max(2, Math.ceil(5.5 / BAR));
let WIN = Math.max(1, Math.ceil(3.5 / BAR));
const STAGES = (V.short?.steps ?? V.steps.map((_, i) => i)).map((i) => ({ ...V.steps[i], idx: i }));
const SB = BAR < 2 ? 3 : 2;
const CLIMAX = (() => {
  const need = HOOK + SB * STAGES.length - 1;
  const ok = SECS.filter((s) => s.level === "loud" && s.bar + 1 + WIN + ENDCARD <= NB && s.bar >= need);
  const c = ok.length ? ok[ok.length - 1].bar : 0;
  return c >= need ? c : NB - ENDCARD - WIN - 1;
})();
WIN = Math.max(WIN, Math.min(3, NB - CLIMAX - 1 - ENDCARD - 1));
const WIN_AT = CLIMAX + 1;
const END_AT = WIN_AT + WIN;
const RUN_AT = CLIMAX + 1 - SB * STAGES.length;
const FIRST = Math.max(HOOK, RUN_AT);
console.log(`short bars ${NB}: claims ${FIRST}-${CLIMAX + 1}, climax ${CLIMAX}, end ${END_AT}`);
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
const SEATS = ["PG", "SG", "SF", "PF", "C", ...BENCH];
function roster13(names, pulses, y0, coach = null, coachPulse = 0) {
  // Thirteen chips and the head coach: the five starters, then the bench, in rows of five, four and four plus the coach.
  const rows = [SEATS.slice(0, 5), SEATS.slice(5, 9), [...SEATS.slice(9), "HC"]];
  let h = "";
  rows.forEach((row, r) => {
    const size = 168,
      gap = 22,
      x0 = (W - row.length * size - (row.length - 1) * gap) / 2;
    row.forEach((k, j) => {
      const x = x0 + j * (size + gap),
        y = y0 + r * (size * 1.12 + gap);
      if (k === "HC") return (h += coachChip(coach, x, y, size, coachPulse));
      const i = SEATS.indexOf(k);
      const n = names[i];
      h += benchChip(
        k,
        n ? { name: n } : null,
        x0 + j * (size + gap),
        y0 + r * (size * 1.12 + gap),
        size,
        pulses[i] ?? 0,
      );
    });
  });
  return h;
}
STAGES.forEach((s, n) => {
  const k0 = RUN_AT + n * SB;
  if (k0 + SB <= FIRST) return;
  const last = n === STAGES.length - 1;
  const prev = s.idx > 0 ? V.steps[s.idx - 1] : null;
  bars(Math.max(FIRST, k0), k0 + SB, (t) => {
    const bn = (k) => barAt(k0 + k);
    const L = bn(SB - 1);
    const landed = t >= L;
    const names = landed ? s.seats : prev ? prev.seats : [];
    const pul = landed ? s.seats.map((x, i) => (x && (!prev || prev.seats[i] !== x) ? pulseAt(t, L) : 0)) : [];
    let h = pop(t, bn(0), centerText(`${V.month} ${s.day}`, 110, 90, "color:#fbbf24;letter-spacing:.06em"), { y: 150 });
    if (s.name) h += whip(t, bn(0), playerCard(s.name, 40, 250, 1000, { by: false }), 1100, 0.2);
    else
      h += whip(
        t,
        bn(0),
        `<div class="tile abs" style="left:140px;top:260px;width:800px;text-align:center"><div class="h barlow">Head coach</div><div class="n barlow">${s.coach}</div></div>`,
        1100,
        0.2,
      );
    const drops = s.start - s.paid;
    const u = clamp((t - bn(0) - P) / Math.max(0.01, L - bn(0) - 1.5 * P));
    const price = landed ? s.paid : Math.round(s.start - drops * u);
    h += centerText(
      `<span style="font-size:.4em;color:#a3a3a3;letter-spacing:.14em">${landed ? "Claimed" : drops ? "Dropping" : "Listed"} </span><span style="color:${landed ? "#fbbf24" : "#fafafa"}">$${price}</span>${drops ? ` <span style="font-size:.45em;color:#737373;text-decoration:line-through">$${s.start}</span>` : ""}`,
      590,
      120,
    );
    const p0 = prev ? prev.power : 0;
    const pv = landed ? p0 + (s.power - p0) * easeOut((t - L) / (2 * P)) : p0;
    const century = landed && s.power >= 100;
    h += centerText(
      `<span style="font-size:.35em;color:#a3a3a3;letter-spacing:.14em">Power </span><span style="color:${century ? "#fb923c" : "#fafafa"};${century ? "text-shadow:0 0 50px rgba(251,146,60,.8)" : ""}">${!prev && !landed ? "—" : pv.toFixed(1)}</span>`,
      760,
      century ? 170 : 140,
    );
    const coach = V.steps.slice(0, landed ? s.idx + 1 : s.idx).reduce((c, x) => x.coach ?? c, null);
    h += roster13(names, pul, 1020, coach, landed && V.steps[s.idx].coach ? pulseAt(t, L) : 0);
    if (last && century) h += hit(t, L) + stamp(t, L + P, "Triple Digits", "#fb923c", W / 2, 960, 90, -5);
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
