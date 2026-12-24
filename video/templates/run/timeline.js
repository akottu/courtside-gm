// A solo run mode's trailer (2:00) (Gauntlet, Cinderella, Survivor), from the auction trailer's parts, laid out on its song. games/<g>/video.js says what to show (window.V: the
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
// 1. A cold open, from the first frame to the title (V.cold): one stage of the run, its name and opponent at
// once, the result on beat 3, and on bar 2 a tease of how far it goes.
const COLD = firstDrop - TITLE;
scenes.push({
  t0: 0,
  t1: barAt(COLD),
  n0: 0,
  draw: (t) => {
    const s = V.stages[V.cold.stage];
    const g = s.games;
    const sc =
      g.length > 1
        ? `${g.filter((x) => x[0] > x[1]).length}–${g.filter((x) => x[0] < x[1]).length}`
        : `${g[0][0]}–${g[0][1]}`;
    let h = wordmark();
    h += pop(t, 0.02, centerText(V.cold.label ?? s.label, 120, 150), { y: 190 });
    if (s.sub) h += slide(t, P / 2, centerText(s.sub, 280, 50, sub), 0, 14);
    h += hit(t, on3(0), 0.8);
    h += pop(
      t,
      on3(0),
      centerText(sc, 360, 260, `color:${s.won ? "#fbbf24" : "#f87171"};text-shadow:0 0 40px rgba(251,191,36,.5)`),
      {
        y: 480,
        from: 1.6,
        dur: 0.16,
      },
    );
    h += pop(t, barAt(1), centerText(V.cold.line, 690, 90), { y: 730, from: 1.4, dur: 0.16 });
    if (V.cold.tease && COLD >= 3)
      h += pop(t, barAt(COLD - 1), centerText(V.cold.tease, 840, 76, "color:#fbbf24"), {
        y: 870,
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

// ── The run ─────────────────────────────────────────────────────────
// V.stages: each round of the run ({label, sub, user, cpu, us, cs, games, won, note?, quick?}). The last one
// is decided on the climax. Full stages get their own bars: the round's name and opponent, a fresh draft
// landing on your court, the power, the result. Quick stages go four to a bar (several rounds of a long run).
const STAGES = V.stages;
const draftFrom = firstDrop + HOOK;
const INTRO = V.intro ? 2 * U : 0;
// The last stage (its result bar is the climax): a few stages get it a long look, many get two bars.
const LASTLEN = Math.max(
  2,
  2 * U,
  Math.min(5, Math.floor((CLIMAX + DEC - firstDrop - HOOK - (V.intro ? 2 * U : 0)) / V.stages.length)),
);
const fullIdx = STAGES.map((s, i) => i).filter((i) => !STAGES[i].quick);
const quickGroups = [];
STAGES.forEach((s, i) => {
  if (!s.quick) return;
  const g = quickGroups[quickGroups.length - 1];
  if (g && g.at === i - g.list.length && g.list.length < 4) g.list.push(i);
  else quickGroups.push({ at: i, list: [i] });
});
const room = CLIMAX + DEC - (draftFrom + INTRO); // bars for every stage, the last one's score on CLIMAX
const quickBars = quickGroups.length * U;
const nFull = fullIdx.length - 1; // the last stage has its own length
const per = Math.max(2 * U, Math.floor((room - LASTLEN - quickBars) / Math.max(1, nFull)));
let spareRun = room - LASTLEN - quickBars - per * nFull;
const plan = [];
{
  let bar = draftFrom + INTRO;
  STAGES.forEach((s, i) => {
    const g = quickGroups.find((q) => q.at === i);
    if (s.quick && !g) return;
    if (g) {
      plan.push({ quick: g.list, bar, len: U });
      bar += U;
      return;
    }
    const last = i === STAGES.length - 1;
    let len = last ? LASTLEN : per;
    if (!last && spareRun > 0 && s.key) {
      len += 1;
      spareRun--;
    }
    plan.push({ i, bar, len, last });
    bar += len;
  });
  // Bars still spare: the first stage takes them.
  const end = plan[plan.length - 1];
  const gap = CLIMAX + DEC - (end.bar + end.len);
  if (gap !== 0) {
    const first = plan.find((x) => !x.quick && !x.last) ?? plan[0];
    first.len += gap;
    let moved = false;
    for (const x of plan) {
      if (moved) x.bar += gap;
      if (x === first) moved = true;
    }
  }
}
console.log(
  `bars ${NB}: drop ${firstDrop}, run ${draftFrom}-${CLIMAX + DEC}, climax ${CLIMAX}, outro ${OUT}, stages ${plan.map((x) => (x.quick ? "q" + x.quick.length : x.len)).join(",")}`,
);

const LX = 150,
  RX = 1250,
  CY = 430,
  CW = 520;
// The path along the top: a pip per stage, lit as it's won.
function path(t, upTo, litAt = -1) {
  const n = V.pathLen ?? STAGES.length;
  const W0 = Math.min(1500, n * 120),
    x0 = (1920 - W0) / 2,
    step = W0 / n;
  // One size for every label, small enough that the longest fits beside its neighbours (Barlow caps: ~0.47em a letter).
  const named = (V.pathLabels ?? []).map((l, i) => [l, i]).filter(([l]) => l);
  const labelPx = Math.min(
    22,
    ...named.map(([l, i], k) => {
      const gap = Math.min(named[k + 1] ? named[k + 1][1] - i : 99, k ? i - named[k - 1][1] : 99);
      return Math.floor((gap * step - 16) / (0.47 * l.length));
    }),
  );
  let h = "";
  for (let i = 0; i < n; i++) {
    const s = STAGES[i];
    const done = i < upTo || (i === upTo && litAt >= 0 && t >= litAt);
    const col = done ? (s && !s.won ? "#f87171" : "#fbbf24") : "#3a3a3a";
    const pu = i === upTo && litAt >= 0 ? pulseAt(t, litAt) : 0;
    h += `<div class="abs" style="left:${x0 + i * step + step * 0.1}px;top:44px;width:${step * 0.8}px;height:12px;border-radius:6px;background:${col};box-shadow:0 0 ${done ? 10 + 30 * pu : 0}px ${col};transform:scaleY(${1 + 1.2 * pu})"></div>`;
    if (V.pathLabels)
      h += `<div class="abs barlow" style="left:${x0 + i * step + step / 2 - 100}px;width:200px;top:66px;text-align:center;white-space:nowrap;font-size:${labelPx}px;letter-spacing:.06em;color:${done || i === upTo ? "#d4d4d4" : "#525252"}">${V.pathLabels[i] ?? ""}</div>`;
  }
  return h;
}
const slotOrder = (r) => Object.keys(SLOT_XY).filter((k) => r[k]);
// One stage over [bn(0), bn(len)): the label and the opponent, the draft landing a player a beat (yours, then
// theirs), the power, then the result on the stage's last bar.
function drawStage(t, i, bn, b3, len, last) {
  const s = STAGES[i];
  const R = bn(len - 1); // the result bar
  const landAt = (k) => bn(0) + P * (1 + k) * Math.min(1, ((len - 1) * 4 - 1) / 6);
  const yk = slotOrder(s.user),
    tk = slotOrder(s.cpu);
  const you = {},
    them = {},
    pY = {},
    pT = {};
  yk.forEach((k, j) => {
    if (t >= landAt(j * 0.5)) you[k] = s.user[k];
    pY[k] = pulseAt(t, landAt(j * 0.5));
  });
  tk.forEach((k, j) => {
    if (t >= landAt(j * 0.5 + 0.25)) them[k] = s.cpu[k];
    pT[k] = pulseAt(t, landAt(j * 0.5 + 0.25));
  });
  const gl = glowAt(t);
  let h = path(t, i, R + 2 * P);
  h += pop(t, bn(0), centerText(s.label, 110, s.label.length > 12 ? 110 : 140, last ? "color:#fbbf24" : ""), {
    y: 170,
  });
  if (s.sub) h += slide(t, bn(0) + P, centerText(s.sub, 250, 44, sub), 0, 14);
  h += court(you, LX, CY, CW, { glow: gl, pulses: pY });
  h += court(them, RX, CY, CW, { glow: gl, pulses: pT, side: "them" });
  h += text("You", LX, CY - 70, 48, "color:#a3a3a3;letter-spacing:.14em");
  h += `<div class="abs barlow" style="right:${1920 - RX - CW}px;top:${CY - 70}px;font-size:48px;line-height:.92;color:#a3a3a3;letter-spacing:.14em">${s.them ?? "Them"}</div>`;
  // The power, once the teams are in.
  const pw = landAt(5);
  if (t >= pw && t < R) {
    h += pop(
      t,
      pw,
      `<div class="abs barlow" style="left:700px;width:520px;top:520px;text-align:center;line-height:1"><div style="font-size:34px;color:#a3a3a3;letter-spacing:.2em">Power</div><div style="font-size:110px;margin-top:10px"><span class="amber">${s.us.toFixed(1)}</span></div><div style="font-size:40px;color:#737373">vs</div><div style="font-size:110px">${s.cs.toFixed(1)}</div></div>`,
      { x: 960, y: 650 },
    );
  }
  // A series: its games, a tile a beat from the power on, up to the result.
  if (s.games.length > 1 && t >= pw) {
    const n = s.games.length,
      TW = 190,
      GAP = 14,
      X0 = (1920 - n * TW - (n - 1) * GAP) / 2;
    // The last game lands with the result; the others lead up to it, a beat apart at most.
    const step = Math.min(P, (R - pw) / Math.max(1, n - 1));
    s.games.forEach(([a, b], k) => {
      const at = R - (n - 1 - k) * step;
      if (t < at) return;
      const win = a > b;
      const p = popAt(t, at, 0.14);
      h += `<div class="abs barlow" style="left:${X0 + k * (TW + GAP)}px;top:900px;width:${TW}px;height:84px;border-radius:14px;background:${win ? "#2a1d05" : "#1a0b0b"};border:2px solid ${win ? "#f59e0b" : "#7f1d1d"};text-align:center;line-height:1;transform:scale(${1.4 - 0.4 * p});opacity:${clamp(p * 2)}"><div style="font-size:20px;color:#a3a3a3;margin-top:8px">Game ${k + 1}</div><div style="font-size:42px;margin-top:4px;color:${win ? "#fbbf24" : "#f87171"}">${a}–${b}</div></div>`;
    });
  }
  if (t >= R) {
    const g = s.games[s.games.length - 1];
    const sc =
      s.games.length > 1
        ? `${s.games.filter((x) => x[0] > x[1]).length}–${s.games.filter((x) => x[0] < x[1]).length}`
        : `${g[0]}–${g[1]}`;
    h += hit(t, R, last ? 1 : 0.6);
    h += pop(
      t,
      R,
      `<div class="abs barlow" style="left:640px;width:640px;top:540px;text-align:center;line-height:1;font-size:${last ? 150 : 130}px;color:${s.won ? "#fbbf24" : "#f87171"};text-shadow:0 0 40px ${s.won ? "rgba(251,191,36,.5)" : "rgba(248,113,113,.5)"}">${sc}</div>`,
      { x: 960, y: 610, from: 1.6, dur: 0.16 },
    );
    h += stamp(
      t,
      R + P,
      s.won ? (s.stamp ?? "Win") : (s.stamp ?? "Out"),
      s.won ? "#fbbf24" : "#f87171",
      960,
      790,
      80,
      -6,
    );
    if (s.note)
      h += slide(t, R + 2 * P, centerText(s.note, s.games.length > 1 ? 1010 : 1000, 40, "color:#fafafa"), 0, 14);
  }
  return h;
}
function quickStage(t, list, bn, b3) {
  // Four rounds, a beat each: the label, the score, a pip lighting.
  const i0 = list[0];
  let h = path(t, i0 + list.length - 1, bn(0) + (list.length - 1) * P * U);
  h += pop(t, bn(0), centerText(V.quickTitle ?? "Next", 150, 80, "color:#a3a3a3;letter-spacing:.1em"), { y: 190 });
  list.forEach((i, k) => {
    const s = STAGES[i];
    const at = bn(0) + k * P * U;
    if (t < at) return;
    const g = s.games;
    const sc =
      g.length > 1
        ? `${g.filter((x) => x[0] > x[1]).length}–${g.filter((x) => x[0] < x[1]).length}`
        : `${g[0][0]}–${g[0][1]}`;
    const x = 960 - (list.length * 420) / 2 + k * 420;
    h += pop(
      t,
      at,
      `<div class="tile abs" style="left:${x + 10}px;top:380px;width:400px;text-align:center"><div class="h barlow">${s.label}</div><div class="n barlow ${s.won ? "amber" : ""}" style="color:${s.won ? "#fbbf24" : "#f87171"}">${sc}</div><div class="d">${s.sub ?? ""}</div></div>`,
      { x: x + 210, y: 500, from: 1.5, dur: 0.16 },
    );
  });
  return h;
}
if (INTRO)
  bars(draftFrom, draftFrom + INTRO, (t, bn, b3) => {
    let h = path(t, 0);
    h += pop(t, bn(0), centerText(V.intro.a, 300, 140), { y: 380 });
    if (V.intro.b) h += slide(t, bn(U), centerText(V.intro.b, 560, 60, "color:#d4d4d4"), 0, 20);
    return h;
  });
for (const x of plan) {
  if (x.quick) bars(x.bar, x.bar + x.len, (t, bn, b3) => quickStage(t, x.quick, bn, b3));
  else bars(x.bar, x.bar + x.len, (t, bn, b3) => drawStage(t, x.i, bn, b3, x.len, x.last));
}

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
