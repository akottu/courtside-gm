// Full GM Short (1080x1920, 60s) on NEFFEX "Til I Hear 'Em Say" (88 BPM): the trailer's track from bar 20
// (0:54.58, the first hook), rising in over the first bar. 13-man rosters, $100 each: they spend $56 on Kareem
// and get ten players free once you're full; you spread it over thirteen, Bird for $7, down 2-3, win in 7.
// The game: video/games/full-gm-nba75 (played on the engine).
// The rule: every new event starts on beat 1 of a bar (barAt(k)); what follows from it lands later in that
// bar, usually beat 3 (on3(k)).
const W = 1080,
  H = 1920;
const P = 0.6818; // one beat
const BAR = 4 * P;
const barAt = (k) => k * BAR; // bar k of the Short (the trailer's bar 20 + k)
const bt = (k) => k * P;
const on3 = (k) => barAt(k) + 2 * P;
const BRK = barAt(8), // the quiet stretch: the teams, then the series
  BUILD = barAt(9),
  FINAL = barAt(16), // the last hook: Game 7, the win
  END = 60.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor(t / P + 1e-6);
function energy(t) {
  if (t < BAR) return 0.5 + 0.5 * clamp(t / BAR);
  if (t < BRK) return 1.1;
  if (t < FINAL) return 0.5;
  return 1.2;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - bt(k);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick: Math.exp(-since / 0.13), barKick: bar ? Math.exp(-since / 0.22) : 0, barNo: Math.floor(k / 4) };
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
const rtext = (s, right, y, size, extra = "") =>
  `<div class="abs barlow" style="right:${W - right}px;top:${y}px;font-size:${size}px;line-height:.92;text-align:right;${extra}">${s}</div>`;
const centerText = (s, y, size, extra = "") =>
  `<div class="abs barlow" style="left:0;width:${W}px;top:${y}px;text-align:center;font-size:${size}px;line-height:.92;${extra}">${s}</div>`;
const stamp = (t, tb, label, color, x, y, size = 120, rot = -8) => {
  const p = popAt(t, tb, 0.16);
  if (p === null) return "";
  const s = 1.9 - 0.9 * p;
  return `<div class="stamp" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${s});opacity:${clamp(p * 2)}">${label}</div>`;
};
const chip = (s, x, y, size = 34) =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px">${s}</div>`;

// ── The game ───────────────────────────────────────────────────────
const USER_FINAL = {
  PG: { name: "Chris Paul", bid: 9 },
  SG: { name: "Giannis Antetokounmpo", bid: 7, adj: "−2" },
  SF: { name: "Larry Bird", bid: 7 },
  PF: { name: "Tim Duncan", bid: 20 },
  C: { name: "Shaquille O'Neal", bid: 23 },
  "6th": { name: "Russell Westbrook", bid: 5 },
  "7th": { name: "Paul Pierce", bid: 10 },
  "8th": { name: "John Havlicek", bid: 7 },
  "9th": { name: "Isiah Thomas", bid: 5 },
  "10th": { name: "Nate Archibald", bid: 1 },
  "11th": { name: "Dominique Wilkins", bid: 2 },
  "12th": { name: "Dolph Schayes", bid: 2 },
  "13th": { name: "Nate Thurmond", bid: 2 },
};
const CPU_FINAL = {
  PG: { name: "John Stockton", bid: 0 },
  SG: { name: "Dirk Nowitzki", bid: 8, adj: "−5" },
  SF: { name: "David Robinson", bid: 0, adj: "−5" },
  PF: { name: "Kareem Abdul-Jabbar", bid: 56, adj: "−2" },
  C: { name: "Moses Malone", bid: 0 },
};
const STARTERS = ["PG", "SG", "SF", "PF", "C"];
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  steal: ["Steal", "#34d399"],
};
const GAMES = [
  [136, 140],
  [138, 137],
  [140, 139],
  [133, 142],
  [135, 146],
  [136, 135],
  [138, 135],
];

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
let cur = 0;
const next = (beats, draw) => {
  const t0 = cur;
  scenes.push({ t0, t1: t0 + beats * P, draw: (t) => draw(t, (b) => t0 + b * P) });
  cur = t0 + beats * P;
};
const scene = (t0, t1, draw) => scenes.push({ t0, t1, draw });

// Lineups go straight onto the background court (page coords: 19px a foot, baselines at y 67 and 1853,
// the half-court line at 960). You always take the bottom half, nearest the viewer; they take the top.
const FT = 19,
  CX0 = 65,
  TOP = 67,
  BOT = 1853,
  HALF = 960;
const LIFT = 70; // the bottom team sits 70px up from its real spots, so the bigs clear YouTube's caption
const SPOT = { PF: [15.5, 12.6], C: [34.5, 12.6], SF: [8, 27.6], SG: [42, 27.6], PG: [25, 37.4] }; // feet from the left sideline, from the baseline
const spotXY = (pos, top = true) => [
  CX0 + SPOT[pos][0] * FT,
  top ? TOP + SPOT[pos][1] * FT : BOT - SPOT[pos][1] * FT - LIFT,
];
function team(slots, top = true, pulses = {}, k = 1.75) {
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
// The draft screen, top to bottom: the draft log, their bid row, the card, a line of text, your bid row,
// then your five on the bottom half of the court.
const LOG_Y = 128,
  THEM_Y = 262,
  CARD_Y = 418,
  TXT_Y = 730,
  YOU_Y = 808;
// bids: [yours, theirs] or null; tb: when they show; drops: who paid what, when.
function board(
  t,
  you,
  youPulse,
  {
    youBudget,
    themBudget,
    bids = null,
    tb = Infinity,
    kind = null,
    youDrop = null,
    themDrop = null,
    youBurn = null,
    themBurn = null,
  },
) {
  let h = team(you, false, youPulse);
  h += bidRow(t, {
    who: "them",
    y: THEM_Y,
    budget: themBudget,
    bid: bids && bids[1],
    tb,
    kind,
    drop: themDrop,
    burn: themBurn,
  });
  h += bidRow(t, {
    who: "you",
    y: YOU_Y,
    budget: youBudget,
    bid: bids && bids[0],
    tb,
    kind,
    drop: youDrop,
    burn: youBurn,
  });
  return h;
}
// Each round's card flies in from the right.
const card = (t, tb, name, quick = false) => whip(t, tb, playerCard(name, 40, CARD_Y, 1000), 1100, quick ? 0.16 : 0.22);
const say = (t, tb, s, size = 60) =>
  slide(
    t,
    tb,
    centerText(s, TXT_Y, size, "color:#d4d4d4;text-transform:none;font-family:Geist;font-weight:600"),
    0,
    16,
  );

const bars = (k0, k1, draw) =>
  scenes.push({
    t0: barAt(k0),
    t1: k1 === null ? END : barAt(k1),
    draw: (t) =>
      draw(
        t,
        (k) => barAt(k0 + k),
        (k) => on3(k0 + k),
      ),
  });

// Your bench along the top, where the other Shorts keep the draft log: eight spots, filling as you buy.
const benchTop = (t, slots, pulses = {}) =>
  centerText("Your bench", LOG_Y - 44, 28, "color:#737373;letter-spacing:.24em") +
  benchGrid(slots, 30, LOG_Y - 4, W - 60, { cols: 8, gap: 0.1, pulses });
const starters = (slots) => Object.fromEntries(Object.entries(slots).filter(([k]) => STARTERS.includes(k)));
const bidStr = (v) => (v === 0 ? "Pass" : `$${v}`);

// Bar 0: the mode. (The music rises in over this bar.)
bars(0, 1, (t, bn, b3) => {
  let h = hit(t, bn(0)) + benchTop(t, {});
  h += board(t, {}, {}, { youBudget: 100, themBudget: 100 });
  h += pop(t, bn(0), centerText("Build all<br>thirteen", CARD_Y + 10, 140), { y: CARD_Y + 140 });
  h += pop(t, b3(0), centerText(`<span class="amber">$100</span> each`, 1080, 150), { y: 1150, from: 1.6, dur: 0.16 });
  h += slide(
    t,
    b3(0) + P,
    centerText(
      "Five start. Eight on the bench.",
      1260,
      56,
      "color:#d4d4d4;text-transform:none;font-family:Geist;font-weight:600",
    ),
    0,
    16,
  );
  return h;
});

// Bars 1-6: the picks that tell it, a bar each; the bench fills in one bar (5). The card and the bids come
// together on beat 1; the player lands on beat 3.
const ROUNDS = [
  ["Shaquille O'Neal", "won", 23, 0, "C"],
  ["Kareem Abdul-Jabbar", "lost", 7, 56, null, "$56 on one player"],
  ["Tim Duncan", "won", 20, 0, "PF"],
  ["Giannis Antetokounmpo", "won", 7, 5, "SG"],
  "bench",
  ["Larry Bird", "steal", 7, 0, "SF", "Larry Bird · $7"],
];
const BENCH_BUY = ["6th", "7th", "8th", "9th", "10th", "11th", "12th", "13th"];
let youNow = {},
  youCash = 100,
  themCash = 100,
  k = 1;
for (const r of ROUNDS) {
  if (r === "bench") {
    // Chris Paul and the eight bench players, landing a half beat apart: $9 + $34.
    const you0 = { ...youNow },
      y0$ = youCash;
    const order = ["PG", ...BENCH_BUY];
    youNow = { ...youNow, ...Object.fromEntries(order.map((s) => [s, USER_FINAL[s]])) };
    youCash -= order.reduce((a, s) => a + USER_FINAL[s].bid, 0);
    const t0$ = themCash;
    themCash = 31; // meanwhile they buy Dirk ($8) and Mikan ($5)
    bars(k, k + 1, (t, bn, b3) => {
      const you = { ...you0 },
        pul = {};
      let paid = 0;
      order.forEach((s, i) => {
        const at = bn(0) + (i * P) / 2.25;
        if (t >= at) {
          you[s] = USER_FINAL[s];
          paid += USER_FINAL[s].bid;
        }
        pul[s] = pulseAt(t, at);
      });
      let h = benchTop(t, you, pul);
      h += board(t, starters(you), pul, {
        youBudget: y0$ - paid,
        themBudget: t >= b3(0) ? 31 : t0$,
        themDrop: { amt: 13, at: b3(0) },
      });
      h += pop(t, bn(0), centerText("Then the depth", CARD_Y + 20, 120), { y: CARD_Y + 80 });
      h += pop(
        t,
        b3(0),
        centerText(`Chris Paul and eight more · <span class="amber">$43</span>`, CARD_Y + 180, 52, "color:#d4d4d4"),
        { y: CARD_Y + 200 },
      );
      return h;
    });
    k++;
    continue;
  }
  const [name, kind, yb, cb, slot, word] = r;
  const youBefore = { ...youNow },
    y0$ = youCash,
    t0$ = themCash;
  const youWin = kind !== "lost";
  if (slot) youNow = { ...youNow, [slot]: USER_FINAL[slot] };
  if (youWin) youCash -= yb;
  else themCash -= cb;
  const youAfter = { ...youNow },
    y1$ = youCash,
    t1$ = themCash,
    last = name === "Larry Bird";
  bars(k, k + 1, (t, bn, b3) => {
    const rv = bn(0),
      ld = b3(0);
    const landed = t >= ld;
    const pay = (amt) => (amt ? { amt, at: ld } : null);
    const you = landed ? youAfter : youBefore;
    let h = benchTop(t, you);
    h += board(t, starters(you), slot ? { [slot]: pulseAt(t, ld) } : {}, {
      youBudget: landed ? y1$ : y0$,
      themBudget: landed ? t1$ : t0$,
      bids: [bidStr(yb), bidStr(cb)],
      tb: rv,
      kind,
      youDrop: youWin ? pay(yb) : null,
      themDrop: youWin ? null : pay(cb),
    });
    h += card(t, bn(0), name, true);
    const [lab, col] = STAMP[kind];
    const w = word ?? lab;
    h += stamp(t, rv, w, col, W / 2, TXT_Y + 34, w.length > 6 ? 64 : 84, kind === "lost" ? 3 : -3);
    if (last || name === "Kareem Abdul-Jabbar") h += hit(t, rv);
    else h += hit(t, rv, 0.5);
    if (last) h += stamp(t, ld, "13 / 13", "#fbbf24", W / 2, 1720, 110, -5);
    return h;
  });
  k++;
}
// Bar 7: they're left with the rest for free, and the money they kept.
bars(7, 8, (t, bn, b3) => {
  let h = benchTop(t, USER_FINAL);
  h += board(t, starters(USER_FINAL), {}, { youBudget: 0, themBudget: 31 });
  h += pop(t, bn(0), centerText(`They get ten<br><span style="color:#34d399">for free</span>`, CARD_Y - 10, 120), {
    y: CARD_Y + 100,
  });
  h += pop(
    t,
    b3(0),
    centerText(`and keep $31 · <span style="color:#34d399">+4</span> facilities`, TXT_Y - 6, 56, "color:#d4d4d4"),
    { y: TXT_Y + 20 },
  );
  return h;
});

// The quiet stretch (bars 8-15): the teams on 8, a game a bar from 9, down 2-3 on 14, Game 6 on 15.
bars(8, 9, (t, bn, b3) => {
  const pul = {};
  STARTERS.forEach((s, i) => (pul[s] = pulseAt(t, bn(0) + (i * 3 * P) / 4)));
  const u = clamp((t - bn(0)) / (2 * P));
  const f = (v) => v.toFixed(1);
  const pw = t < b3(0) ? [f(96.4 * easeOut(u)), f(98.9 * easeOut(u))] : ["96.4", "98.9"];
  // On beat 3 the stars are named: the best player counts ×2, the next two ×1.5 (src/domain/modes/fullGm).
  const on = t >= b3(0);
  const star = (final, marks) =>
    Object.fromEntries(Object.entries(final).map(([k, e]) => [k, on && marks[k] ? { ...e, star: marks[k] } : e]));
  const you = star(starters(USER_FINAL), { PF: "×2", SF: "×1.5", C: "×1.5" }),
    them = star(CPU_FINAL, { C: "×2", PF: "×1.5", SG: "×1.5" });
  if (on) for (const k of ["PF", "SF", "C", "SG"]) pul[k] = Math.max(pul[k] ?? 0, pulseAt(t, b3(0)));
  let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(on ? "Best ×2 · next two ×1.5" : "Lineups locked", "position:relative;letter-spacing:.12em;color:#fbbf24", 44)}</div>`;
  h += pop(t, bn(0), team(you, false, pul), { y: 1400, from: 0.85 });
  h += pop(t, bn(0), team(them, true, pul), { y: 480, from: 0.85 });
  h += tab(
    `<span style="color:#a3a3a3">Them</span> ${pw[1]}`,
    "left:90px;top:840px;width:340px;box-sizing:border-box",
    74,
  );
  h += tab(
    `<span style="color:#a3a3a3">You</span> <span class="amber">${pw[0]}</span>`,
    "left:90px;top:985px;width:340px;box-sizing:border-box",
    74,
  );
  return h;
});
const seriesRows = (t, upTo, at) => {
  let h = "",
    w = 0,
    l = 0;
  GAMES.slice(0, upTo).forEach(([a, c], i) => {
    const tb = at(i);
    if (t < tb) return;
    const win = a > c;
    win ? w++ : l++;
    const p = popAt(t, tb, 0.16);
    const s = 1.5 - 0.5 * p;
    const y = 640 + i * 132;
    h += `<div class="abs barlow" style="left:70px;top:${y}px;width:940px;height:118px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${s});opacity:${clamp(p * 2)};display:flex;align-items:center;padding:0 34px;gap:20px">
      <span style="font-size:48px;color:#a3a3a3;width:230px;letter-spacing:.08em">Game ${i + 1}</span>
      <span style="font-size:92px;flex:1;text-align:center"><span style="color:${win ? "#fbbf24" : "#737373"}">${a}</span> <span style="color:#525252">–</span> <span style="color:${win ? "#737373" : "#fca5a5"}">${c}</span></span>
      <span style="font-size:76px;width:70px;text-align:right;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</span></div>`;
  });
  h += `<div class="abs barlow" style="left:0;width:${W}px;top:400px;text-align:center;font-size:170px;line-height:1"><span style="color:#a3a3a3;font-size:72px;letter-spacing:.08em;vertical-align:middle">You</span>&nbsp;&nbsp;<span class="amber">${w}</span> – ${l}&nbsp;&nbsp;<span style="color:#a3a3a3;font-size:72px;letter-spacing:.08em;vertical-align:middle">Them</span></div>`;
  return h;
};
bars(9, 16, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText("The series", 200, 170), { y: 280 });
  h += seriesRows(t, 6, (i) => (i < 5 ? bn(i) : bn(6) + 2 * P));
  if (t >= bn(5) && t < bn(6)) {
    const dim = `<div class="abs" style="inset:0;opacity:.2">${h}</div>`;
    h =
      dim +
      pop(t, bn(5), centerText(`Down<br><span style="color:#f87171">2–3</span>`, 560, 260), {
        y: 800,
        from: 1.5,
        dur: 0.18,
      });
    h += slide(t, b3(5), centerText("One loss from home.", 1120, 80, "color:#d4d4d4"), 0, 20);
  }
  if (t >= bn(6)) {
    // Game 6 on beat 1, its result row on beat 3, swelling into the last hook.
    const build = clamp((t - bn(6)) / BAR);
    h += pop(t, bn(6), centerText("Game 6 · by one", 1580, 70, "color:#fbbf24;letter-spacing:.1em"), { y: 1610 });
    h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.04 * build})">${h}</div>`;
  }
  return h;
});
// The last hook (bar 16): Game 7; the series (17); the end card (19).
bars(16, 17, (t, bn) => {
  let h = `<div class="abs" style="inset:0;opacity:.16">${centerText("The series", 200, 170) + seriesRows(t, 6, () => -1)}</div>`;
  h += hit(t, bn(0));
  h += pop(t, bn(0), centerText("Game 7", 520, 150, "color:#fbbf24;letter-spacing:.2em"), { y: 590 });
  h += pop(t, bn(0) + 0.05, centerText(`<span class="amber">138</span><br>135`, 720, 360), {
    y: 1050,
    from: 1.6,
    dur: 0.16,
  });
  return h;
});
bars(17, 19, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("You win<br>the series", 460, 200), { y: 660, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), "4–3", "#fbbf24", W / 2, 1060, 240, -6) + hit(t, b3(0), 0.6);
  h += slide(t, bn(1), centerText("Thirteen deep.<br>Every dollar spent.", 1280, 80), 0, 20);
  let c = "";
  const dt = t - bn(0);
  for (let i = 0; i < 70 && dt >= 0; i++) {
    const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
    const x = r(1) * W + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -500 + dt * (480 + r(3) * 300);
    const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c + h;
});
bars(19, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:400px;top:330px"><img src="../../shared/assets/icon.svg" style="width:280px;height:280px;border-radius:60px;box-shadow:0 30px 120px rgba(245,158,11,.4)"></div>`,
    { y: 470 },
  );
  h += pop(t, b3(0), centerText(`Courtside<br><span class="amber">GM</span>`, 680, 240), { y: 900 });
  h += slide(t, bn(1), centerText("Play free", 1150, 100, "color:#fbbf24"), 0, 20);
  h += slide(t, bn(1), centerText("courtsidegm.com", 1265, 100), 0, 20);
  h += slide(
    t,
    b3(1),
    centerText(
      "Full GM · 30+ game modes",
      1410,
      52,
      "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600",
    ),
    0,
    20,
  );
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
    g.beginPath();
    g.moveTo(cx - 3 * s, base + dir * 4 * s);
    g.lineTo(cx + 3 * s, base + dir * 4 * s);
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
  if (t >= 0 && t < BRK) {
    drawCourt(base, 0, 1000);
    drawCourt(lit, 1000, 2000);
  } else if (t >= BRK && t < BUILD) drawCourt(0.45 + 0.3 * kick * E);
  else drawCourt(base);
  drawPulse(g, 1160, 2000, 580, 1000, 114, (a) => drawCourt(a)); // the heartbeat from the centre circle
}

// ── Seek ───────────────────────────────────────────────────────────
const stage = document.getElementById("stage");
const fade = document.getElementById("fade");
window.seek = function (video) {
  const time = video;
  setBeat(time, kicks, energy);
  drawBg(time);
  const sc = scenes.find((s) => time >= s.t0 && time < s.t1) ?? scenes[scenes.length - 1];
  stage.innerHTML = sc.draw(time);
  stage.style.transform = frameHit(); // still, except a punch on the big moments (hit)
  bg.style.transform = stage.style.transform;
  fade.style.opacity = time > END - 1.3 ? clamp((time - (END - 1.3)) / 1.2) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
window.SECTIONS = [0, barAt(4), BRK, FINAL, barAt(19), END];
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
