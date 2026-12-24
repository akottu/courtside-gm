// Franchise of the Month's trailer (2:00): a month of real claims, replayed (tools/play_franchise.ts), laid out on its song. games/<g>/video.js says what to show (window.V: the
// mode's title card, the rounds, the lineups, the series, the recap); music/fits/<song>.js says where the song's
// bars and sections are (tools/fit_song.py). The scenes are placed on the song's own moments:
//   - the title card swells into the song's first drop, where the mode's hook lands;
//   - the series is timed back from the song's last big drop, so the deciding game lands on it;
//   - the draft fills the bars between, a key round two bars and the rest one (or two to a bar if short);
//   - the win, the recap and the end card share what's left.
// Every new event starts on beat 1 of a bar; what follows from it lands on beat 3 (or later in that bar).
const FIT = window.FITS[V.song];
const F2 = FIT["2m"];
const P = F2.P;
const BAR = 4 * P;
const barAt = (n) => F2.t0 + n * BAR;
const beatAt = (k) => barAt(0) + k * P;
const on3 = (n) => barAt(n) + 2 * P;
const END = 119.5;
const NB = Math.floor((END - F2.t0) / BAR + 1e-6); // whole bars in the song
const SECS = F2.sections.filter((s) => s.bar < NB);

// ── Beat clock ─────────────────────────────────────────────────────
const NS = Object.keys(SLOT_XY).length;
const LEVEL = { quiet: 0.35, mid: 0.85, loud: 1.2 };
const beatIndex = (t) => Math.floor((t - beatAt(0)) / P + 1e-6);
function energy(t) {
  const b = (t - F2.t0) / BAR;
  let e = LEVEL[SECS[0].level];
  for (const s of SECS) if (b >= s.bar) e = LEVEL[s.level];
  return t > END - 3 ? e * 0.5 : e;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatAt(k);
  const kick = Math.exp(-since / 0.11);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick, barKick: bar ? Math.exp(-since / 0.18) : 0, barNo: Math.floor(k / 4) };
}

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
function pop(t, tb, html, { x = 960, y = 540, dur = 0.2, from = 0.6 } = {}) {
  const p = popAt(t, tb, dur);
  if (p === null) return "";
  const s = from + (1 - from) * p;
  return `<div class="abs" style="left:0;top:0;width:1920px;height:1080px;transform-origin:${x}px ${y}px;transform:scale(${s});opacity:${clamp(p * 1.4)}">${html}</div>`;
}
function slide(t, tb, html, dx = 0, dy = 0, dur = 0.18) {
  if (t < tb) return "";
  const e = easeOut((t - tb) / dur);
  return `<div class="abs" style="left:0;top:0;width:1920px;height:1080px;transform:translate(${dx * (1 - e)}px,${dy * (1 - e)}px);opacity:${clamp(e * 1.5)}">${html}</div>`;
}
const text = (s, x, y, size, extra = "") =>
  `<div class="abs barlow" style="left:${x}px;top:${y}px;font-size:${size}px;line-height:.92;${extra}">${s}</div>`;
const centerText = (s, y, size, extra = "") =>
  `<div class="abs barlow" style="left:0;width:1920px;top:${y}px;text-align:center;font-size:${size}px;line-height:.92;${extra}">${s}</div>`;
const sub = "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600";
const stamp = (t, tb, label, color, x, y, size = 120, rot = -8) => {
  const p = popAt(t, tb, 0.16);
  if (p === null) return "";
  const s = 1.9 - 0.9 * p;
  return `<div class="stamp" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${s});opacity:${clamp(p * 2)}">${label}</div>`;
};
const chip = (s, x, y, size = 34, bg = "#f59e0b", fg = "#111") =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px;background:${bg};color:${fg}">${s}</div>`;
const pulseAt = (t, tb) => (t >= tb ? Math.exp(-(t - tb) / 0.25) : 0);
const glowAt = (t) => {
  const { kick, barKick } = kicks(t);
  return clamp(energy(t) * (0.35 * kick + 0.65 * barKick));
};
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
const money = (v) => (typeof v === "number" ? `$${v}` : v);

// ── The plan: which bars each part gets ────────────────────────────
const firstDrop = (() => {
  const s = SECS.find((x) => x.bar >= 6 && x.bar <= 10 && x.level !== "quiet");
  return s ? s.bar : 8;
})();
const TITLE = Math.min(5, firstDrop - 2);
// Short bars (a fast song): most things take twice the bars, so they last as long on screen.
const U = BAR < 1.9 ? 2 : 1;
const DEC = U; // the deciding game's bars
const HOOK = BAR < 2 ? 2 : 1;
const OUTRO = Math.max(3, Math.ceil(6.5 / BAR));
const OUT = NB - OUTRO;
const WIN = Math.max(2, Math.ceil(4.5 / BAR));
const RECAP_MIN = Math.max(2, Math.ceil(4.5 / BAR));
const RECAP_MAX = Math.ceil(13 / BAR);
// The climax: the last loud section that leaves room for the win and the recap after it.
const CLIMAX = (() => {
  const ok = SECS.filter((s) => s.level === "loud" && s.bar + DEC + WIN + RECAP_MIN <= OUT && s.bar > firstDrop + 12);
  const c = ok.length ? ok[ok.length - 1].bar : 0;
  // None late enough: land it where the recap gets at most ~13 s (on a 4-bar line if one is close).
  const lo = OUT - DEC - WIN - RECAP_MAX;
  return c >= lo ? c : Math.max(lo, OUT - DEC - WIN - RECAP_MIN - ((OUT - DEC - WIN - RECAP_MIN) % 4));
})();
// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
const bars = (n0, n1, draw) =>
  scenes.push({
    t0: barAt(n0),
    t1: n1 === null ? END : barAt(n1),
    n0,
    draw: (t) =>
      draw(
        t,
        (k) => barAt(n0 + k),
        (k) => on3(n0 + k),
      ),
  });

const wordmark = () =>
  `<div class="abs barlow" style="right:60px;top:1000px;font-size:40px;opacity:.85">Courtside <span class="amber">GM</span></div>`;
// 1. A cold open, from the first frame to the title (V.cold): one claim, its card at once and its price
// falling from what it was listed at to what was paid, then a tease.
const COLD = firstDrop - TITLE;
scenes.push({
  t0: 0,
  t1: barAt(COLD),
  n0: 0,
  draw: (t) => {
    const s = V.steps[V.cold.step];
    let h = wordmark();
    h += whip(t, 0.02, playerCard(s.name, 510, 90, 900, { by: false }), 1400, 0.18);
    const L = barAt(1) + P;
    const u = clamp((t - P) / (L - P));
    const landed = t >= L;
    const price = landed ? s.paid : Math.round(s.start - (s.start - s.paid) * u);
    h += `<div class="abs barlow" style="left:0;width:1920px;top:400px;text-align:center;line-height:1">
      <div style="font-size:36px;color:#a3a3a3;letter-spacing:.2em">${landed ? "Claimed" : "Listed at $" + s.start + " · dropping"}</div>
      <div style="font-size:220px;margin-top:6px;color:${landed ? "#fbbf24" : "#fafafa"}">$${price}</div></div>`;
    if (landed) h += hit(t, L, 0.8);
    h += pop(t, L, centerText(V.cold.line, 720, 80), { y: 760, from: 1.4, dur: 0.16 });
    if (V.cold.tease && COLD >= 3)
      h += pop(t, barAt(COLD - 1) + 2 * P, centerText(V.cold.tease, 850, 66, "color:#fbbf24"), {
        y: 880,
        from: 1.4,
        dur: 0.16,
      });
    return h;
  },
});
// 2. The title card, swelling into the drop.
bars(firstDrop - TITLE, firstDrop, (t, bn) => {
  const k = TITLE - 4; // a bar to spare: the label gets it
  const h = modeTitleCard(t, V.no, V.name, V.tiles, {
    label: bn(0),
    name: bn(k + 1 > 0 ? k + 1 : 1),
    tiles: (i) => bn(Math.min(TITLE - 1, k + 2 + (i >> 1))) + (i & 1) * 2 * P,
  });
  const swell = 1 + 0.06 * easeOut((t - bn(TITLE - 1)) / BAR) * (t > bn(TITLE - 1) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});
// 3. The hook, on the drop.
bars(firstDrop, firstDrop + HOOK, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(V.hook.big, 230, V.hook.size ?? 260), { y: 380, from: 1.6, dur: 0.16 });
  h += slide(t, b3(0), centerText(V.hook.line, 600, 90), 0, 30);
  if (V.hook.small) h += slide(t, bn(HOOK - 1) + (HOOK > 1 ? 0 : 3 * P), centerText(V.hook.small, 760, 46, sub), 0, 20);
  return h;
});

// ── The month ───────────────────────────────────────────────────────
// V.steps: the claims, in order ({day, name | coach, start, paid, cut, money, power, seats: 13 names}). Each gets
// its bars: the day comes up on the calendar, the card flies in at its listed price, the price drops to what was
// paid, he takes his seat (whoever made way leaves), and the power climbs. The last step lands on the climax.
const STEPS = V.steps;
const draftFrom = firstDrop + HOOK;
const room = CLIMAX + DEC - draftFrom;
const weights = STEPS.map((s, i) => (i === STEPS.length - 1 ? 2 : s.key ? 1.5 : 1));
const unit = room / weights.reduce((a, b) => a + b, 0);
const plan = [];
{
  let bar = draftFrom;
  STEPS.forEach((s, i) => {
    const last = i === STEPS.length - 1;
    const len = last ? CLIMAX + DEC - bar : Math.max(1, Math.round(unit * weights[i]));
    plan.push({ i, bar, len, last });
    bar += len;
  });
  // Rounding: the last step takes up the slack, at least DEC bars.
  let over = plan[plan.length - 1].len - (DEC + 2);
  for (let k = plan.length - 2; over < 0 && k >= 0; k--)
    if (plan[k].len > 1) {
      plan[k].len--;
      over++;
      for (let m = k + 1; m < plan.length; m++) plan[m].bar--;
      plan[plan.length - 1].len++;
    }
}
console.log(
  `bars ${NB}: drop ${firstDrop}, month ${draftFrom}-${CLIMAX + DEC}, climax ${CLIMAX}, outro ${OUT}, steps ${plan.map((x) => x.len).join(",")}`,
);

const SEATS = ["PG", "SG", "SF", "PF", "C", ...BENCH];
const seatsOf = (s) => Object.fromEntries(SEATS.map((k, i) => [k, s.seats[i] ? { name: s.seats[i] } : null]));
// The calendar along the top: the month's days, claim days marked, today lit.
function calendar(t, day, at) {
  const n = V.days,
    x0 = 70,
    step = (1920 - 140) / n;
  const claimDays = new Set(STEPS.filter((s) => s.day <= day).map((s) => s.day));
  let h = `<div class="abs barlow" style="left:${x0}px;top:22px;font-size:30px;letter-spacing:.2em;color:#a3a3a3">${V.month}</div>`;
  for (let d = 1; d <= n; d++) {
    const past = d < day,
      now = d === day;
    const pu = now ? pulseAt(t, at) : 0;
    const col = now ? "#fbbf24" : past ? "#3f3f46" : "#1f1f1f";
    h += `<div class="abs barlow" style="left:${x0 + (d - 1) * step + 2}px;top:62px;width:${step - 4}px;height:44px;border-radius:8px;background:${now ? "#2a1d05" : "#111"};border:2px solid ${col};text-align:center;font-size:24px;line-height:42px;color:${now ? "#fbbf24" : past ? "#a3a3a3" : "#525252"};transform:scale(${1 + 0.2 * pu});box-shadow:0 0 ${now ? 10 + 30 * pu : 0}px rgba(251,191,36,.6)">${d}${claimDays.has(d) && !now ? `<span style="position:absolute;left:50%;bottom:-10px;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:#fbbf24"></span>` : ""}</div>`;
  }
  return h;
}
function drawStep(t, i, bn, b3, len, last) {
  const s = STEPS[i],
    prev = STEPS[i - 1];
  const before = prev ? seatsOf(prev) : {};
  const after = seatsOf(s);
  // The claim lands on the step's last bar (beat 1), or its second bar if it's long.
  const L = last ? bn(len - DEC) : len >= 3 ? bn(len - 2) : bn(len - 1);
  const landed = t >= L;
  const seat = SEATS.find((k) => after[k] && (!before[k] || before[k].name !== after[k].name));
  const pul = {};
  if (landed)
    for (const k of SEATS) if (after[k] && (!before[k] || before[k].name !== after[k].name)) pul[k] = pulseAt(t, L);
  const gl = glowAt(t);
  const team = landed ? after : before;
  let h = calendar(t, s.day, bn(0));
  // The court, big, on the left; the bench in two columns beside it, each spot the size of a court card
  // (112x129 at the court's scale); the head coach under the court.
  const CW = 700,
    K = CW / 500,
    CS = 112 * K,
    TALL = 129 / 112,
    GAP = 14;
  h += court(Object.fromEntries(SEATS.slice(0, 5).map((k) => [k, team[k]])), 50, 140, CW, { glow: gl, pulses: pul });
  BENCH.forEach((k, j) => {
    h += benchChip(
      k,
      team[k],
      790 + (j % 2) * (CS + GAP),
      140 + Math.floor(j / 2) * (CS * TALL + GAP),
      CS,
      pul[k] ?? 0,
      TALL,
    );
  });
  const coachOf = (n) => STEPS.slice(0, n).reduce((c, x) => x.coach ?? c, null);
  const coach = coachOf(landed ? i + 1 : i);
  const coachPulse = landed && s.coach ? pulseAt(t, L) : 0;
  h += coachChip(coach, 50 + (CW - CS) / 2, 140 + 480 * K + 24, CS, coachPulse, TALL);
  // The card, at its listed price, then the price falls to what was paid.
  if (s.name) h += whip(t, bn(0), playerCard(s.name, 1215, 170, 640, { by: false }), 900, 0.2);
  else
    h += whip(
      t,
      bn(0),
      `<div class="tile abs" style="left:1215px;top:170px;width:640px;text-align:center"><div class="h barlow">Head coach</div><div class="n barlow">${s.coach}</div><div class="d">Lifts his players' ratings</div></div>`,
      900,
      0.2,
    );
  const drops = s.start - s.paid;
  const tick0 = bn(0) + P,
    tick1 = L - P / 2;
  const u = clamp((t - tick0) / Math.max(0.01, tick1 - tick0));
  const price = landed ? s.paid : Math.round(s.start - drops * u);
  h += `<div class="abs barlow" style="left:1215px;width:640px;top:420px;text-align:center;line-height:1">
    <div style="font-size:30px;color:#a3a3a3;letter-spacing:.2em">${landed ? "Claimed" : drops ? "Price dropping" : "Listed"}</div>
    <div style="font-size:120px;margin-top:6px;color:${landed ? "#fbbf24" : "#fafafa"}">$${price}</div>
    ${drops ? `<div style="font-size:34px;color:#737373;text-decoration:line-through">$${s.start}</div>` : ""}</div>`;
  // The power.
  const p0 = prev ? prev.power : 0;
  const pv = landed ? p0 + (s.power - p0) * easeOut((t - L) / (2 * P)) : p0;
  const century = landed && s.power >= 100;
  h += `<div class="abs barlow" style="left:1215px;width:640px;top:680px;text-align:center;line-height:1">
    <div style="font-size:30px;color:#a3a3a3;letter-spacing:.2em">Power</div>
    <div style="font-size:${century ? 170 : 140}px;margin-top:6px;color:${century ? "#fb923c" : "#fafafa"};${century ? "text-shadow:0 0 50px rgba(251,146,60,.8)" : ""}">${!prev && !landed ? "—" : pv.toFixed(1)}</div></div>`;
  // The bar to 100.
  const w = clamp((pv - 70) / 30);
  h += `<div class="abs" style="left:1255px;top:900px;width:560px;height:16px;border-radius:8px;background:#1f1f1f"><div style="width:${560 * w}px;height:16px;border-radius:8px;background:${century ? "#fb923c" : "#fbbf24"}"></div></div><div class="abs barlow" style="left:1790px;top:924px;font-size:24px;color:#737373">100</div>`;
  if (s.cut && landed)
    h += slide(
      t,
      L + P,
      centerText(`${s.cut} makes way`, 960, 34, "color:#a3a3a3;text-align:left;padding-left:80px"),
      0,
      10,
    );
  if (s.line && landed)
    h += slide(t, L + P, centerText(s.line, 1000, 46, "color:#fafafa;text-align:left;padding-left:80px"), 0, 14);
  if (last && century) {
    h += hit(t, L);
    h += stamp(t, L + P, "Triple Digits", "#fb923c", 935, 640, 86, -6);
  } else if (s.key) h += hit(t, L, 0.6);
  return h;
}
for (const x of plan) bars(x.bar, x.bar + x.len, (t, bn, b3) => drawStep(t, x.i, bn, b3, x.len, x.last));

// 7. The win.
bars(CLIMAX + DEC, CLIMAX + DEC + WIN, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(V.win.title, 140, 250), { y: 380, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), V.win.stamp, "#fbbf24", 960, 720, 200, -6) + hit(t, b3(0), 0.6);
  if (V.win.line) h += slide(t, bn(1), centerText(V.win.line, 900, 64), 0, 20);
  let c = "";
  for (let i = 0; i < 90; i++) {
    const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
    const dt = t - bn(0);
    const x = r(1) * 1920 + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -400 + dt * (380 + r(3) * 260);
    const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c + h;
});
// 8. The recap: the title, then the tiles, spread over its bars.
const RC = CLIMAX + DEC + WIN;
bars(RC, OUT, (t, bn, b3) => {
  let h = slide(t, bn(0), centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, b3(0), centerText(V.recap.title, 240, V.recap.title.length > 20 ? 140 : 170), { y: 330 });
  const tiles = V.recap.tiles;
  const n = tiles.length;
  const step = Math.max(P, ((OUT - RC - 1) * BAR) / n);
  const TW = n > 3 ? 380 : 400,
    GAP = n > 3 ? 30 : 30,
    X0 = (1920 - (n * TW + (n - 1) * GAP)) / 2;
  tiles.forEach(([k, v, d, a], i) => {
    const x = X0 + i * (TW + GAP);
    const tb = bn(1) + Math.round((i * step) / P) * P;
    h += pop(
      t,
      tb,
      `<div class="tile abs" style="left:${x}px;top:520px;height:230px;display:flex;flex-direction:column;justify-content:center;width:${TW}px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}" style="${String(v).length > 7 ? "font-size:64px" : ""}">${v}</div><div class="d">${d}</div></div>`,
      { x: x + TW / 2, y: 640 },
    );
  });
  return h;
});
// 9. The end card.
bars(OUT, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, b3(0), centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, bn(1), centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(
    t,
    bn(Math.min(2, OUTRO - 1)) + (OUTRO < 3 ? 2 * P : 0),
    centerText(`${V.name} · 30+ game modes · every era`, 730, 40, sub),
    0,
    20,
  );
  return h;
});

// ── Background: a court drawn to scale, glowing with the beat ──────
const bg = document.getElementById("bg");
const g = bg.getContext("2d");
function drawCourt(alpha) {
  const s = 17,
    W = 94 * s,
    H = 50 * s,
    x0 = (2000 - W) / 2,
    y0 = (1160 - H) / 2,
    cy = y0 + H / 2;
  g.save();
  g.strokeStyle = `rgba(251,191,36,${alpha})`;
  g.lineWidth = 4;
  g.strokeRect(x0, y0, W, H);
  g.beginPath();
  g.moveTo(x0 + W / 2, y0);
  g.lineTo(x0 + W / 2, y0 + H);
  g.stroke();
  g.beginPath();
  g.arc(x0 + W / 2, cy, 6 * s, 0, Math.PI * 2);
  g.stroke();
  for (const side of [0, 1]) {
    const dir = side ? -1 : 1;
    const base = side ? x0 + W : x0;
    const hoop = base + dir * 5.25 * s;
    const laneX = side ? base - 19 * s : base;
    g.strokeRect(laneX, cy - 8 * s, 19 * s, 16 * s);
    g.beginPath();
    g.arc(base + dir * 19 * s, cy, 6 * s, 0, Math.PI * 2);
    g.stroke();
    const cornerLen = 14 * s;
    const a = Math.asin(22 / 23.75);
    g.beginPath();
    g.moveTo(base, cy - 22 * s);
    g.lineTo(base + dir * cornerLen, cy - 22 * s);
    if (side) g.arc(hoop, cy, 23.75 * s, Math.PI + a, Math.PI - a, true);
    else g.arc(hoop, cy, 23.75 * s, -a, a, false);
    g.lineTo(base, cy + 22 * s);
    g.stroke();
    g.beginPath();
    g.arc(hoop, cy, 0.75 * s, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
function drawBg(t) {
  const { kick, barKick } = kicks(t);
  const E = energy(t);
  g.fillStyle = "#070707";
  g.fillRect(0, 0, 2000, 1160);
  const glow = 0.22 + 0.12 * E * (0.4 * kick + 0.6 * barKick);
  const grd = g.createRadialGradient(1000, 600, 50, 1000, 600, 900);
  grd.addColorStop(0, `rgba(120,80,10,${glow})`);
  grd.addColorStop(1, "rgba(7,7,7,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 2000, 1160);
  drawCourt(0.06 + 0.1 * E * barKick + 0.04 * kick * E);
  drawPulse(g, 2000, 1160, 1000, 580, 102, (a) => drawCourt(a));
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
  fade.style.opacity = time < 0.35 ? 1 - time / 0.35 : time > END - 1.4 ? clamp((time - (END - 1.4)) / 1.3) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
// Render in about six pieces, split on scene lines.
window.SECTIONS = (() => {
  const mid = barAt(Math.round((draftFrom + CLIMAX) / 2));
  return [0, barAt(firstDrop), mid, barAt(CLIMAX), barAt(RC), END].filter((v, i, a) => i === 0 || v > a[i - 1] + 1);
})();
window.PLAN = { NB, firstDrop, draftFrom, CLIMAX, RC, OUT, plan };
const warm = ["../../shared/assets/icon.svg"];
const keep = document.createElement("div");
keep.style.cssText = "position:absolute;left:-99999px;top:0";
document.body.appendChild(keep);
window.ready = Promise.all([
  ...warm.map((src) => {
    const i = new Image();
    i.src = src;
    keep.appendChild(i);
    return i.decode().catch(() => console.error("missing " + src));
  }),
  document.fonts.ready,
]);
