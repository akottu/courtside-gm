// Snake Draft trailer (2:00) on NEFFEX "Free Me": one 8-bar cut on a bar line, sped up 1.0135x (152 BPM).
// seek(t) draws the frame at t.
// The game: no money, twelve on the board, picks go 1-2-2-2-2-1 (NBA 75 pool, All-Star CPU, played on the
// engine, seed trailer-snake-nba-75-146). They win the flip and take Bird; you answer with Jordan and Willis
// Reed; they take Magic and Anthony Davis. Cousy and Arizin sit out. You win in 7.
// The rule: every new event starts on beat 1 of a bar (barAt(n)); what follows from it (a player landing,
// the board going dim) can land later in that bar, usually beat 3 (barAt(n) + 2 * P).
const P = 0.39995 / 1.0135; // one beat
const BAR = 4 * P;
const barAt = (n) => 0.048 / 1.0135 + n * BAR; // bar 0's first beat
const beatAt = (k) => barAt(0) + k * P;
const on3 = (n) => barAt(n) + 2 * P; // beat 3 of bar n
// Sections (bars of the 2:00 edit), each on a bar line. Set from the cut in music/tracks.json.
const SEC = window.SNAKE_SECTIONS ?? { verse: 4, pre: 12, hook: 20, brk: 36, verse2: 44, pre2: 52, last: 60, end: 76 };
const VERSE = barAt(SEC.verse),
  HOOK = barAt(SEC.hook),
  BRK = barAt(SEC.brk),
  LAST = barAt(SEC.last),
  END = 120.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor((t - beatAt(0)) / P + 1e-6);
function energy(t) {
  if (t < VERSE) return 0.35;
  if (t < barAt(SEC.pre)) return 0.8;
  if (t < HOOK) return 0.9;
  if (t < BRK) return 1.15;
  if (t < barAt(SEC.verse2)) return 0.35;
  if (t < LAST) return 0.8;
  return 1.2;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatAt(k);
  const kick = Math.exp(-since / 0.1);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick, barKick: bar ? Math.exp(-since / 0.16) : 0, barNo: Math.floor(k / 4) };
}

// ── Easing ─────────────────────────────────────────────────────────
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
const chip = (s, x, y, size = 34) =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px">${s}</div>`;
const pulseAt = (t, tb) => (t >= tb ? Math.exp(-(t - tb) / 0.25) : 0);
const glowAt = (t) => {
  const { kick, barKick } = kicks(t);
  return clamp(energy(t) * (0.35 * kick + 0.65 * barKick));
};
const BURN = "#fb923c";
const confetti = (t, t0, n = 90) => {
  let c = "";
  const dt = t - t0;
  for (let i = 0; i < n && dt >= 0; i++) {
    const r = (k) => (((Math.sin(i * 127.1 + k * 311.7) * 43758.5453) % 1) + 1) % 1;
    const x = r(1) * 1920 + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -400 + dt * (380 + r(3) * 260);
    const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c;
};

// ── The game ───────────────────────────────────────────────────────
const GAMES = [
  [142, 138],
  [125, 141],
  [129, 140],
  [142, 141],
  [142, 139],
  [136, 143],
  [139, 134],
];
// The board, in the order it's laid out (three across, four down).
const BOARD = [
  "Larry Bird",
  "Michael Jordan",
  "Magic Johnson",
  "Willis Reed",
  "Anthony Davis",
  "Clyde Drexler",
  "Sam Jones",
  "Wes Unseld",
  "Dave Bing",
  "Dave DeBusschere",
  "Bob Cousy",
  "Paul Arizin",
];
const USER_FINAL = {
  PG: { name: "Clyde Drexler", adj: "−2" },
  SG: { name: "Michael Jordan" },
  SF: { name: "Dave DeBusschere" },
  PF: { name: "Wes Unseld" },
  C: { name: "Willis Reed" },
};
const CPU_FINAL = {
  PG: { name: "Dave Bing" },
  SG: { name: "Sam Jones" },
  SF: { name: "Magic Johnson" },
  PF: { name: "Larry Bird" },
  C: { name: "Anthony Davis" },
};
// The picks in order: who, and a line for the big ones.
const PICKS = [
  ["them", "Larry Bird", "They take Bird first."],
  ["you", "Michael Jordan", "You answer with Jordan."],
  ["you", "Willis Reed"],
  ["them", "Magic Johnson"],
  ["them", "Anthony Davis"],
  ["you", "Wes Unseld"],
  ["you", "Clyde Drexler"],
  ["them", "Dave Bing"],
  ["them", "Sam Jones"],
  ["you", "Dave DeBusschere"],
];
const slotOf = (final, name) => Object.keys(final).find((k) => final[k].name === name);
const POWER = ["93.6", "96.0"];
const SIDE_COL = { you: "#fbbf24", them: "#f87171" };

// ── Scenes, bar by bar ─────────────────────────────────────────────
const scenes = [];
const bars = (n0, n1, draw) =>
  scenes.push({
    t0: barAt(n0),
    t1: n1 === null ? END : barAt(n1),
    draw: (t) =>
      draw(
        t,
        (k) => barAt(n0 + k),
        (k) => on3(n0 + k),
      ),
  });

const wordmark = () =>
  `<div class="abs barlow" style="right:60px;top:1000px;font-size:40px;opacity:.85">Courtside <span class="amber">GM</span></div>`;
// A cold open: one round of the game from the first frame (the card at once, the bids, a line, a tease).
function coldRound(t, t0, name, you, them, kind, line, tease, teaseAt) {
  let h = wordmark();
  h += whip(t, t0 + 0.02, playerCard(name, 510, 90, 900), 1400, 0.18);
  const tb = t0 + 0.6;
  h += sideBids(t, tb, you, them, kind, 660, 1260, 340, 84);
  const [lab, col] = STAMP[kind];
  h += stamp(t, tb, lab, col, 1540, 110, 90, 7);
  h += hit(t, t0 + 1.2, 0.6);
  h += pop(t, t0 + 1.2, centerText(line, 600, line.length > 26 ? 96 : 120), { y: 660, from: 1.4, dur: 0.16 });
  if (tease) h += pop(t, teaseAt, centerText(tease, 800, 76, "color:#fbbf24"), { y: 840, from: 1.4, dur: 0.16 });
  return h;
}
// 1. Cold open (the quiet intro): they take Bird first; you answer with Jordan; then a tease.
bars(0, SEC.verse, (t, bn) => {
  let h = wordmark();
  const jt = bn(Math.min(1, SEC.verse - 1)) + 2 * P;
  h += whip(t, 0.02, playerCard("Larry Bird", 960 + 30, 120, 860), 1400, 0.18);
  h += pop(
    t,
    0.6,
    chip("Their pick", 1250, 70, 30, "#404040", "#fafafa").replace(
      "font-size:",
      "width:150px;box-sizing:border-box;text-align:center;font-size:",
    ),
    { x: 1400, y: 90 },
  );
  h += whip(t, jt, playerCard("Michael Jordan", 70, 120, 860), -1400, 0.18);
  h += pop(
    t,
    jt + 0.3,
    chip("Your pick", 330, 70, 30).replace(
      "font-size:",
      "width:150px;box-sizing:border-box;text-align:center;font-size:",
    ),
    { x: 480, y: 90 },
  );
  h += pop(t, 1.0, centerText("They take Bird first.", 520, 110), { y: 580, from: 1.4, dur: 0.16 });
  h += pop(t, jt + 0.4, centerText("You answer: Jordan.", 680, 110, "color:#fbbf24"), { y: 740, from: 1.4, dur: 0.16 });
  h += hit(t, jt, 0.7);
  if (SEC.verse >= 3)
    h += pop(t, bn(SEC.verse - 1), centerText("No money. Just picks.", 860, 66, "color:#d4d4d4"), { y: 890 });
  return h;
});
// 2. Title (4 bars from the verse): the mode, the rule, two tiles a bar.
bars(SEC.verse, SEC.verse + 4, (t, bn) => {
  // The label, the name a bar later, then two tiles a bar (beat 1 and beat 3).
  const h = modeTitleCard(
    t,
    15,
    "Snake Draft",
    [
      ["Budget", "None", "#fbbf24"],
      ["Board", "12 players"],
      ["Each side", "5 picks"],
      ["Pool", "NBA 75"],
    ],
    { label: bn(0), name: bn(1), tiles: (i) => bn(2 + (i >> 1)) + (i & 1) * 2 * P },
  );
  const swell = 1 + 0.05 * easeOut((t - bn(3)) / BAR) * (t > bn(3) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});

// The board: twelve tiles, three across. A tile lights in the picker's colour when he's taken, then goes dim.
const BX = 522,
  BY = 250,
  TWD = 276,
  THT = 120,
  TG = 24;
function boardTile(name, x, y, { taken = null, at = Infinity, t = 0, show = 1 } = {}) {
  const p = PL[name];
  const live = taken && t >= at;
  const pu = live ? pulseAt(t, at) : 0;
  const dim = live ? clamp((t - at - 2 * P) / 0.3) : 0;
  const col = taken ? SIDE_COL[taken] : p.color;
  const s = (1 + 0.12 * pu) * show;
  const last = p.name.split(" ").slice(-1)[0];
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${TWD}px;height:${THT}px;box-sizing:border-box;border-radius:18px;background:#111;border:3px solid ${live ? col : p.color + "88"};box-shadow:0 0 ${live ? 20 + 40 * pu : 14}px -4px ${live ? col : p.color + "88"};transform:scale(${s});opacity:${(1 - 0.72 * dim) * clamp(show * 1.4)};display:flex;align-items:center;gap:10px;padding:0 14px">
    ${jersey(name, 58)}
    <div style="flex:1;min-width:0"><div style="font-family:Geist;font-weight:700;font-size:${last.length > 9 ? 17 : last.length > 7 ? 20 : 24}px;color:#fafafa;white-space:nowrap">${last}</div><div style="font-family:Geist;font-size:15px;color:#a3a3a3;white-space:nowrap;overflow:hidden">${p.pos.slice(0, 2).join("/")} · ${p.year}</div></div>
    <div style="line-height:1">${ratingNum(p, 44)}</div>
    ${live ? `<span class="barlow" style="position:absolute;right:10px;top:-14px;font-size:20px;padding:2px 10px 0;border-radius:8px;background:${col};color:#0a0a0a;letter-spacing:.08em">${taken === "you" ? "You" : "Them"}</span>` : ""}
  </div>`;
}
function boardView(t, takenUpTo, { at = null, showFrom = null } = {}) {
  // takenUpTo: picks already made (0-10); at(i): when pick i lands; showFrom: tiles popping in, three a beat.
  const who = {};
  PICKS.forEach(([side, name], i) => {
    if (i < takenUpTo) who[name] = { side, at: at ? at(i) : -1 };
  });
  return BOARD.map((name, i) => {
    const x = BX + (i % 3) * (TWD + TG),
      y = BY + Math.floor(i / 3) * (THT + TG);
    const show = showFrom === null ? 1 : (popAt(t, showFrom + Math.floor(i / 3) * P, 0.2) ?? 0);
    const w = who[name];
    return boardTile(name, x, y, { taken: w ? w.side : null, at: w ? w.at : Infinity, t, show });
  }).join("");
}
// The order along the top: ten turns, the current one lit.
function orderStrip(t, cur = -1, upTo = 10, lightAt = null) {
  const W0 = 108,
    x0 = (1920 - 10 * W0) / 2;
  let h = "";
  PICKS.forEach(([side], i) => {
    const on = lightAt ? t >= lightAt(i) : i < upTo;
    const isCur = i === cur;
    const pu = isCur ? 0.5 + 0.5 * BEAT.kick : 0;
    const col = SIDE_COL[side];
    h += `<div class="abs barlow" style="left:${x0 + i * W0 + 6}px;top:${44}px;width:${W0 - 12}px;height:62px;box-sizing:border-box;border-radius:14px;border:3px solid ${on ? col : "#3f3f3f"};background:${isCur ? col : "rgba(10,10,10,.9)"};color:${isCur ? "#0a0a0a" : on ? col : "#525252"};display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;transform:scale(${1 + 0.1 * pu});box-shadow:0 0 ${isCur ? 30 : 0}px -4px ${col}">
      <span style="font-size:15px;opacity:.8">${i + 1}</span><span style="font-size:24px">${side === "you" ? "You" : "Them"}</span></div>`;
  });
  return h;
}
// Both courts on the sides.
const LX = 50,
  RX = 1410,
  CY = 300,
  CW = 460;
function courts(t, you, them, youPulse = {}, themPulse = {}) {
  const gl = glowAt(t);
  let h = court(you, LX, CY, CW, { glow: gl, pulses: youPulse });
  h += court(them, RX, CY, CW, { glow: gl, pulses: themPulse, side: "them" });
  h += text("You", LX, 220, 64, "color:#fbbf24;letter-spacing:.1em");
  h += `<div class="abs barlow" style="right:${1920 - RX - CW}px;top:220px;font-size:64px;line-height:.92;letter-spacing:.1em;color:#f87171">Them</div>`;
  return h;
}

// 3. The board (the bar after the title): it lays out three a beat; then the flip, then the order.
const B0 = SEC.verse + 4;
bars(B0, B0 + 1, (t, bn, b3) => {
  let h = courts(t, {}, {});
  h += boardView(t, 0, { showFrom: bn(0) });
  h += slide(t, bn(0), centerText("The board", 860, 60, "color:#fbbf24;letter-spacing:.2em"), 0, 16);
  return h;
});
bars(B0 + 1, B0 + 2, (t, bn, b3) => {
  let h = courts(t, {}, {}) + boardView(t, 0);
  h += pop(t, bn(0), centerText("Coin flip", 820, 60, "color:#a3a3a3;letter-spacing:.2em"), { y: 840 });
  h += stamp(t, b3(0), "They pick first", "#f87171", 960, 950, 80, -4);
  return h;
});
bars(B0 + 2, SEC.hook - 9, (t, bn, b3) => {
  let h = courts(t, {}, {}) + boardView(t, 0);
  h += orderStrip(t, -1, 0, (i) => bn(0) + (i * 4 * P) / 10);
  h += slide(t, bn(0), centerText("Then it snakes: two for you, two for them.", 860, 52, "color:#d4d4d4"), 0, 16);
  return h;
});

// 4. The picks: one a bar, the last landing on the hook's first beat. The pick shows on beat 1 (the tile
// lights in the picker's colour); he lands on his court on beat 3.
const PICK0 = SEC.hook - 9;
let youNow = {},
  themNow = {};
PICKS.forEach(([side, name, line], i) => {
  const you0 = { ...youNow },
    them0 = { ...themNow };
  const slot = slotOf(side === "you" ? USER_FINAL : CPU_FINAL, name);
  if (side === "you") youNow = { ...youNow, [slot]: USER_FINAL[slot] };
  else themNow = { ...themNow, [slot]: CPU_FINAL[slot] };
  const you1 = { ...youNow },
    them1 = { ...themNow },
    last = i === PICKS.length - 1;
  bars(PICK0 + i, PICK0 + i + 1, (t, bn, b3) => {
    const landed = t >= b3(0);
    const pu = { [slot]: pulseAt(t, b3(0)) };
    let h = courts(
      t,
      landed ? you1 : you0,
      landed ? them1 : them0,
      side === "you" ? pu : {},
      side === "them" ? pu : {},
    );
    h += boardView(t, i + 1, { at: (j) => (j === i ? bn(0) : -9) });
    h += orderStrip(t, i, i);
    h += pop(t, bn(0), chip(`Pick ${i + 1} · ${side === "you" ? "You" : "Them"}`, 860, 860, 34), { x: 960, y: 880 });
    const p = PL[name];
    if (line) h += slide(t, b3(0), centerText(line, 950, 64, `color:${SIDE_COL[side]}`), 0, 16);
    else h += slide(t, b3(0), centerText(`${p.name} · ${p.rating}`, 960, 44, "color:#d4d4d4"), 0, 16);
    if (name === "Larry Bird" || name === "Michael Jordan") h += hit(t, bn(0));
    else if (name === "Magic Johnson") h += hit(t, bn(0), 0.7);
    if (last) h += hit(t, b3(0), 0.8) + stamp(t, b3(0) + P, "Rosters full", "#fbbf24", 960, 860, 64, -4);
    return h;
  });
});

// 5. The hook: two left over (its second bar), then the teams (two bars), then the series.
const H = SEC.hook;
bars(H + 1, H + 2, (t, bn, b3) => {
  let h = courts(t, USER_FINAL, CPU_FINAL) + boardView(t, 10);
  h += pop(t, bn(0), centerText("Two left over", 860, 70, "color:#a3a3a3"), { y: 890 });
  h += slide(t, b3(0), centerText("Bob Cousy and Paul Arizin sit this one out.", 960, 44, "color:#737373"), 0, 16);
  return h;
});
const BIG = { L: 90, R: 1010, Y: 190, W: 820 };
function bigCourts(t, pul, { power = null, header = "", headerTb = null } = {}) {
  const gl = glowAt(t);
  let h = court(USER_FINAL, BIG.L, BIG.Y, BIG.W, { glow: gl, pulses: pul });
  h += court(CPU_FINAL, BIG.R, BIG.Y, BIG.W, { glow: gl, pulses: pul, side: "them" });
  const pw = (v, amber) => (v === null ? "" : ` <span class="${amber ? "amber" : ""}">${v}</span>`);
  h += text(`<span style="color:#a3a3a3">You</span>${pw(power && power[0], true)}`, BIG.L, 44, 120);
  h += `<div class="abs barlow" style="right:${1920 - BIG.R - BIG.W}px;top:44px;font-size:120px;line-height:.92;text-align:right"><span style="color:#a3a3a3">Them</span>${pw(power && power[1], false)}</div>`;
  if (header) h += pop(t, headerTb, centerText(header, 78, 50, "letter-spacing:.2em;color:#fbbf24"), { y: 100 });
  return h;
}
bars(H + 2, H + 4, (t, bn, b3) => {
  const pul = {};
  ["PG", "SG", "SF", "PF", "C"].forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + (i * 3 * P) / 4)));
  const u = clamp((t - bn(0)) / BAR);
  const fmt = (v) => v.toFixed(1);
  const power = t < bn(1) ? [fmt(93.6 * easeOut(u)), fmt(96.0 * easeOut(u))] : POWER;
  let h = pop(t, bn(0), bigCourts(t, pul, { power, header: t >= bn(1) ? "The underdog" : "", headerTb: bn(1) }), {
    from: 0.55,
    dur: 0.22,
  });
  h += slide(t, b3(1), centerText("They have Bird, Magic and Anthony Davis.", 1024, 40, sub), 0, 16);
  return h;
});
// The series through the rest of the hook: a game every two bars from H + 4; where it stands after five.
const seriesTiles = (t, upTo, at) => {
  let h = "",
    w = 0,
    l = 0;
  GAMES.slice(0, upTo).forEach(([a, b2], i) => {
    const tb = at(i);
    if (t < tb) return;
    const win = a > b2;
    win ? w++ : l++;
    const x = 155 + i * 230;
    const p = popAt(t, tb, 0.16);
    const s = 1.6 - 0.6 * p;
    h += `<div class="abs" style="left:${x}px;top:330px;width:210px;height:330px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${s});opacity:${clamp(p * 2)};text-align:center">
      <div class="barlow" style="font-size:34px;color:#a3a3a3;margin-top:18px;letter-spacing:.1em">Game ${i + 1}</div>
      <div class="barlow" style="font-size:92px;color:${win ? "#fbbf24" : "#737373"};margin-top:6px">${a}</div>
      <div class="barlow" style="font-size:92px;color:${win ? "#737373" : "#fca5a5"}">${b2}</div>
      <div class="barlow" style="font-size:44px;margin-top:4px;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</div></div>`;
  });
  return { h, w, l };
};
const score = (w, l) =>
  `<div class="abs barlow" style="left:0;width:1920px;top:720px;text-align:center;font-size:170px"><span class="amber">${w}</span> – ${l}</div>` +
  centerText("You · Them", 900, 40, "color:#a3a3a3;letter-spacing:.2em");
const standing = (t, tb, big, small, h) => {
  const fade = clamp((t - tb) / BAR);
  let o = `<div class="abs" style="inset:0;opacity:${0.25 - 0.08 * fade}">${h}</div>`;
  o += pop(t, tb, centerText(big, 300, 260), { y: 430, from: 1.5, dur: 0.18 });
  o += slide(t, tb + 2 * P, centerText(small, 620, 60, "color:#d4d4d4"), 0, 20);
  return o;
};
bars(H + 4, SEC.brk, (t, bn) => {
  let h = pop(t, bn(0), centerText("The series", 80, 150), { y: 150 });
  const r = seriesTiles(t, 5, (i) => bn(2 * i));
  h += r.h + score(r.w, r.l);
  if (t >= bn(10)) return standing(t, bn(10), `Up <span class="amber">3–2</span>`, "One win from the title.", h);
  return h;
});
// 6. The break: Game 6 on its first bar, the score on the second, 3-3 on the third.
const K = SEC.brk;
bars(K, SEC.verse2, (t, bn, b3) => {
  let h = centerText("The series", 80, 150);
  const r = seriesTiles(t, 6, (i) => (i < 5 ? -1 : bn(1)));
  h += r.h + score(r.w, r.l);
  const dim = (x) => `<div class="abs" style="inset:0;opacity:.18">${x}</div>`;
  if (t < bn(1))
    return dim(h) + pop(t, bn(0), centerText("Game 6", 300, 200, "color:#fbbf24;letter-spacing:.2em"), { y: 400 });
  if (t < bn(2)) {
    let o =
      dim(h) +
      pop(t, bn(1), centerText(`136 – <span style="color:#f87171">143</span>`, 300, 330), {
        y: 450,
        from: 1.6,
        dur: 0.16,
      });
    o += slide(t, b3(1), centerText("Bird and Magic answer.", 680, 70, "color:#d4d4d4"), 0, 20);
    return o;
  }
  return standing(t, bn(2), `Tied <span style="color:#f87171">3–3</span>`, "One game for everything.", h);
});
// 7. Game 7's build (verse 2 and the second pre-hook): the five matchups, a position every two bars, swelling
// into the last hook.
const MATCH = [
  ["PG", "Clyde Drexler", "Dave Bing"],
  ["SG", "Michael Jordan", "Sam Jones"],
  ["SF", "Dave DeBusschere", "Magic Johnson"],
  ["PF", "Wes Unseld", "Larry Bird"],
  ["C", "Willis Reed", "Anthony Davis"],
];
const V2 = SEC.verse2;
bars(V2, V2 + 2, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText("Game 7", 300, 260, "color:#fbbf24;letter-spacing:.2em"), { y: 430 });
  h += slide(t, bn(1), centerText("Five on five. Position by position.", 640, 60, "color:#d4d4d4"), 0, 20);
  return h;
});
MATCH.forEach(([pos, you, them], i) => {
  const n0 = V2 + 2 + 2 * i;
  bars(n0, n0 + 2, (t, bn, b3) => {
    let h = pop(t, bn(0), centerText(pos, 120, 200, "color:#fbbf24"), { y: 220 });
    h += whip(t, bn(0), playerCard(you, 60, 420, 860), -1100, 0.2);
    h += whip(t, b3(0), playerCard(them, 1000, 420, 860), 1100, 0.2);
    h += text("You", 70, 360, 48, "color:#fbbf24;letter-spacing:.12em");
    h += `<div class="abs barlow" style="right:60px;top:360px;font-size:48px;line-height:.92;color:#f87171;letter-spacing:.12em">Them</div>`;
    h += pop(t, bn(1), centerText("vs", 500, 80, "color:#737373"), { y: 540 });
    if (i === MATCH.length - 1) {
      const build = clamp((t - bn(1)) / BAR);
      h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.05 * build})">${h}</div>`;
    }
    return h;
  });
});
// The bars left before the last hook (if any): Game 7, swelling.
const MEND = V2 + 2 + 2 * MATCH.length;
if (MEND < SEC.last)
  bars(MEND, SEC.last, (t, bn) => {
    const build = clamp((t - bn(0)) / ((SEC.last - MEND) * BAR));
    const h = pop(t, bn(0), centerText("Game 7", 340, 260, "color:#fbbf24;letter-spacing:.2em"), { y: 470 });
    return `<div class="abs" style="inset:0;transform:scale(${1 + 0.08 * build})">${h}</div>`;
  });
// 8. The last hook: Game 7's score; the series a bar later; the line; the recap; the end card.
const L = SEC.last;
bars(L, L + 1, (t, bn) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("Game 7", 170, 120, "color:#fbbf24;letter-spacing:.2em"), { y: 230 });
  h += pop(t, bn(0), centerText(`<span class="amber">139</span> – 134`, 330, 330), { y: 480, from: 1.6, dur: 0.16 });
  return h;
});
bars(L + 1, L + 4, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("You win<br>the series", 140, 250), { y: 380, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), "4–3", "#fbbf24", 960, 720, 200, -6) + hit(t, b3(0), 0.6);
  h += slide(t, bn(2), centerText("Bird went first. Jordan went last.", 900, 64), 0, 20);
  return confetti(t, bn(0)) + h;
});
bars(L + 4, L + 9, (t, bn, b3) => {
  let h = slide(t, bn(0), centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, b3(0), centerText("Picked second, won it all", 240, 150), { y: 330 });
  const tiles = [
    ["Series", "4–3", "From 3–3", "#fbbf24"],
    ["Your first pick", "Jordan", "99 OVR · pick 2", "#fbbf24"],
    ["Their first pick", "Bird", "99 OVR · pick 1", "#f87171"],
    ["Left over", "2", "Cousy · Arizin", "#a3a3a3"],
  ];
  const TW = 400,
    X0 = (1920 - (4 * TW + 3 * 30)) / 2;
  tiles.forEach(([k, v, d, col], i) => {
    const x = X0 + i * (TW + 30);
    h += pop(
      t,
      bn(1 + i),
      `<div class="tile abs" style="left:${x}px;top:520px;height:230px;display:flex;flex-direction:column;justify-content:center;width:${TW}px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow" style="color:${col}">${v}</div><div class="d">${d}</div></div>`,
      { x: x + TW / 2, y: 640 },
    );
  });
  return h;
});
bars(L + 9, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, b3(0), centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, bn(1), centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(t, bn(2), centerText("Snake Draft · 30+ game modes · every era", 730, 40, sub), 0, 20);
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
    g.beginPath();
    g.moveTo(base + dir * 4 * s, cy - 3 * s);
    g.lineTo(base + dir * 4 * s, cy + 3 * s);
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
  drawPulse(g, 2000, 1160, 1000, 580, 102, (a) => drawCourt(a)); // the heartbeat from the centre circle
}

// ── Seek ───────────────────────────────────────────────────────────
const stage = document.getElementById("stage");
const fade = document.getElementById("fade");
window.seek = function (time) {
  setBeat(time, kicks, energy);
  drawBg(time);
  const sc = scenes.find((s) => time >= s.t0 && time < s.t1) ?? scenes[scenes.length - 1];
  stage.innerHTML = sc.draw(time);
  stage.style.transform = frameHit(); // still, except a punch on the big moments (hit)
  fade.style.opacity = time < 0.35 ? 1 - time / 0.35 : time > END - 1.4 ? clamp((time - (END - 1.4)) / 1.3) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
window.SECTIONS = [0, VERSE, barAt(SEC.pre), HOOK, barAt(SEC.hook + 4), BRK, barAt(SEC.verse2), LAST, END];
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
