// Full GM trailer (2:00) on NEFFEX "Til I Hear 'Em Say", version A: the second verse cut out (one cut on a bar
// line), at the original speed (88 BPM). seek(t) draws the frame at t.
// The game: 13-man rosters, $100 each, money left buys facilities (NBA 75 pool, All-Star CPU, played on the
// engine, seed trailer-full-gm-nba-75-168). They spend $56 on Kareem, bank $31 for a Sports Science Center and
// get ten players free once you're full; you spread $100 over thirteen, take Bird for $7, fall 2-3 behind and
// win in 7.
// The rule: every new event starts on beat 1 of a bar (barAt(n)); what follows from it (the winner lighting
// up, a player landing, money leaving) can land later in that bar, usually beat 3 (barAt(n) + 2 * P).
const P = 0.6818; // one beat
const BAR = 4 * P;
const barAt = (n) => 0.036 + n * BAR; // bar 0's first beat; the song's bars fall every 4 beats from here
const beatAt = (k) => barAt(0) + k * P;
const on3 = (n) => barAt(n) + 2 * P; // beat 3 of bar n
// Sections, each on a bar line: the verse, the full beat, the quiet stretch, the hook, the second quiet
// stretch, the last hook.
const VERSE = barAt(4),
  FULL = barAt(8),
  QUIET = barAt(12),
  HOOK = barAt(20),
  QUIET2 = barAt(28),
  LAST = barAt(36),
  END = 120.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor((t - beatAt(0)) / P + 1e-6);
function energy(t) {
  if (t < VERSE) return 0.35;
  if (t < FULL) return 0.75;
  if (t < QUIET) return 1.0;
  if (t < HOOK) return 0.5;
  if (t < QUIET2) return 1.1;
  if (t < LAST) return 0.5;
  return 1.2;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatAt(k);
  const kick = Math.exp(-since / 0.13);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick, barKick: bar ? Math.exp(-since / 0.22) : 0, barNo: Math.floor(k / 4) };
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
  [136, 140],
  [138, 137],
  [140, 139],
  [133, 142],
  [135, 146],
  [136, 135],
  [138, 135],
];
// Where everyone ends up: five on the court, eight on the bench. Each player lands in his spot as he's won.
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
  "6th": { name: "Wes Unseld", bid: 0 },
  "7th": { name: "Elgin Baylor", bid: 0 },
  "8th": { name: "George Mikan", bid: 5 },
  "9th": { name: "James Worthy", bid: 0 },
  "10th": { name: "Elvin Hayes", bid: 0 },
  "11th": { name: "Billy Cunningham", bid: 0 },
  "12th": { name: "Pete Maravich", bid: 0 },
  "13th": { name: "Dave DeBusschere", bid: 0 },
};
// The ten they get free once you're full, in the order they land.
const FREE = ["C", "SF", "PG", "6th", "7th", "9th", "10th", "11th", "12th", "13th"];
const slotOf = (final, name) => Object.keys(final).find((k) => final[k].name === name);
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  steal: ["Steal", "#34d399"],
};
const POWER = ["96.4", "98.9"];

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
  h += whip(t, t0 + 0.02, playerCard(name, 460, 90, 1000, { by: false }), 1400, 0.18);
  const tb = t0 + 0.6;
  h += sideBids(t, tb, you, them, kind, 660, 1260, 450, 84);
  const [lab, col] = STAMP[kind];
  h += stamp(t, tb, lab, col, 1540, 110, 90, 7);
  h += hit(t, t0 + 1.2, 0.6);
  h += pop(t, t0 + 1.2, centerText(line, 660, line.length > 26 ? 96 : 120), { y: 720, from: 1.4, dur: 0.16 });
  if (tease) h += pop(t, teaseAt, centerText(tease, 850, 76, "color:#fbbf24"), { y: 890, from: 1.4, dur: 0.16 });
  return h;
}
// 1. Cold open (bars 0-1): the Kareem round, then a tease. Then the title (bars 2-3): the mode on bar 2,
// the rules on bar 3, two tiles on beat 1 and two on beat 3.
bars(0, 2, (t, bn) =>
  coldRound(
    t,
    0,
    "Kareem Abdul-Jabbar",
    "$7",
    "$56",
    "lost",
    "They spend $56 on Kareem.",
    "You have $100 for thirteen.",
    bn(1) + P,
  ),
);
bars(2, 4, (t, bn, b3) => {
  // Bar 2 the label, its beat 3 the name, bar 3 the tiles (two on beat 1, two on beat 3).
  const h = modeTitleCard(
    t,
    4,
    "Full GM",
    [
      ["Budget", "$100", "#fbbf24"],
      ["Roster", "13 players"],
      ["Best player", "Counts ×2", "#fbbf24"],
      ["Money left", "Facilities", "#34d399"],
    ],
    { label: bn(0), name: b3(0), tiles: (i) => (i < 2 ? bn(1) : b3(1)) + (i % 2) * 0.12 },
  );
  const swell = 1 + 0.05 * easeOut((t - bn(1)) / BAR) * (t > bn(1) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});

// The draft board: both sides, each a purse on the outside, a court for the five and, next to it on the
// inside, the bench in two columns of four.
const SIDE = {
  you: { purse: 30, court: 230, bench: 740, label: "You" },
  them: { purse: 1705, court: 1190, bench: 970, label: "Them" },
};
const CW = 500,
  CY = 390,
  BY = 380,
  BW = 210;
const starters = (slots) => Object.fromEntries(Object.entries(slots).filter(([k]) => !BENCH.includes(k)));
function sides(t, you, them, youPulse = {}, themPulse = {}, m) {
  const gl = glowAt(t);
  let h = "";
  for (const [who, slots, pul] of [
    ["you", you, youPulse],
    ["them", them, themPulse],
  ]) {
    const S = SIDE[who];
    h += court(starters(slots), S.court, CY, CW, { glow: gl, pulses: pul, side: who });
    h += benchGrid(slots, S.bench, BY, BW, { cols: 2, pulses: pul });
    const amber = who === "you";
    h += text(S.label, S.purse, 420, 50, "color:#a3a3a3;letter-spacing:.12em");
    h += text(
      `<span class="${amber ? "amber" : ""}" style="position:relative">$${m[who + "Cash"]}${spendFloat(t, m[who + "Spend"])}</span>`,
      S.purse,
      476,
      96,
    );
    h += text("left", S.purse + 4, 574, 36, "color:#8a8a8a;letter-spacing:.14em");
    const n = Object.keys(slots).length;
    h += text(`${n}/13`, S.purse + 4, 640, 44, `color:${n === 13 ? "#fbbf24" : "#d4d4d4"};letter-spacing:.06em`);
    h += text("players", S.purse + 4, 690, 30, "color:#8a8a8a;letter-spacing:.14em");
  }
  return h;
}
const roundTag = (t, tb, s) => pop(t, tb, chip(s, 96, 64, 30), { x: 200, y: 90 });
const bidLine = (t, tb, you, cpu, kind) =>
  sideBids(t, tb, you, cpu, kind, SIDE.you.court + CW / 2, SIDE.them.court + CW / 2, 256, 76);
const CARD = (t, tb, name, quick) => whip(t, tb, playerCard(name, 560, 40, 800), 1400, quick ? 0.16 : 0.22);

// The draft. Each round: name, kind, your bid, their bid; laid out bar by bar below. In Full GM the winner
// pays, the loser keeps his money.
const R = {
  cp3: ["Chris Paul", "won", 9, 0],
  shaq: ["Shaquille O'Neal", "won", 23, 0],
  kareem: ["Kareem Abdul-Jabbar", "lost", 7, 56],
  dirk: ["Dirk Nowitzki", "lost", 7, 8],
  giannis: ["Giannis Antetokounmpo", "won", 7, 5],
  hondo: ["John Havlicek", "won", 7, 0],
  dolph: ["Dolph Schayes", "won", 2, 0],
  duncan: ["Tim Duncan", "won", 20, 0],
  russ: ["Russell Westbrook", "won", 5, 0],
  isiah: ["Isiah Thomas", "won", 5, 2],
  mikan: ["George Mikan", "lost", 2, 5],
  nique: ["Dominique Wilkins", "won", 2, 0],
  nate: ["Nate Thurmond", "won", 2, 0],
  tiny: ["Nate Archibald", "won", 1, 0],
  pierce: ["Paul Pierce", "won", 10, 0],
  bird: ["Larry Bird", "steal", 7, 0],
};
const bidStr = (v) => (v === 0 ? "Pass" : `$${v}`);
// Bars 4-11 one pick a bar (bar 7 the money, bar 10 two picks); bars 12-15 two a bar; bar 16 Bird.
const PLAN = [
  [4, ["cp3"]],
  [5, ["shaq"]],
  [6, ["kareem"]],
  [7, "money"],
  [8, ["dirk"]],
  [9, ["giannis"]],
  [10, ["hondo", "dolph"]],
  [11, ["duncan"], "Tim Duncan. $20."],
  [12, ["russ", "isiah"]],
  [13, ["mikan", "nique"]],
  [14, ["nate", "tiny"]],
  [15, ["pierce"]],
  [16, ["bird"], "Larry Bird. $7."],
];
let youNow = {},
  themNow = {},
  M = { youCash: 100, themCash: 100 },
  roundNo = 0;
for (const [bar, what, line] of PLAN) {
  if (what === "money") {
    const [you, them, m] = [{ ...youNow }, { ...themNow }, { ...M }];
    bars(bar, bar + 1, (t, bn, b3) => {
      let h = sides(t, you, them, {}, {}, m);
      h += pop(t, bn(0), centerText(`<span style="color:#f87171">$56</span> on one player.`, 90, 100), { y: 140 });
      h += pop(
        t,
        b3(0),
        centerText(`They have <span style="color:#fafafa">$44</span> for twelve more.`, 220, 64, "color:#d4d4d4"),
        { y: 250 },
      );
      return h;
    });
    continue;
  }
  // One or two rounds in this bar: the first on beat 1, the second on beat 3.
  const steps = what.map((key, j) => {
    const [name, kind, yb, cb] = R[key];
    roundNo++;
    const before = { you: { ...youNow }, them: { ...themNow }, m: { ...M } };
    const youWin = kind !== "lost";
    const ySlot = youWin ? slotOf(USER_FINAL, name) : null,
      tSlot = youWin ? null : slotOf(CPU_FINAL, name);
    if (ySlot) youNow = { ...youNow, [ySlot]: USER_FINAL[ySlot] };
    if (tSlot) themNow = { ...themNow, [tSlot]: CPU_FINAL[tSlot] };
    if (youWin) M.youCash -= yb;
    else M.themCash -= cb;
    return {
      name,
      kind,
      yb,
      cb,
      ySlot,
      tSlot,
      no: roundNo,
      j,
      before,
      after: { you: { ...youNow }, them: { ...themNow }, m: { ...M } },
    };
  });
  const two = steps.length === 2;
  bars(bar, bar + 1, (t, bn, b3) => {
    // A round's bids show on its beat (1, or 3 for the second of two); its player lands a beat later (or on 3).
    const at = (st) => (st.j === 0 ? bn(0) : b3(0));
    const land = (st) => (two ? at(st) + P : b3(0));
    const cur = steps.filter((st) => t >= at(st)).pop() ?? steps[0];
    const landed = t >= land(cur);
    const view = landed ? cur.after : cur.before;
    const p = pulseAt(t, land(cur));
    const yb = cur.kind !== "lost" ? cur.yb : 0,
      cb = cur.kind === "lost" ? cur.cb : 0;
    let h = roundTag(t, at(cur), `Pick ${cur.no}`);
    h += sides(t, view.you, view.them, cur.ySlot ? { [cur.ySlot]: p } : {}, cur.tSlot ? { [cur.tSlot]: p } : {}, {
      ...view.m,
      youSpend: yb ? { amt: yb, at: land(cur) } : null,
      themSpend: cb ? { amt: cb, at: land(cur) } : null,
    });
    h += CARD(t, at(cur), cur.name, two || cur.j > 0);
    h += bidLine(t, at(cur), bidStr(cur.yb), bidStr(cur.cb), cur.kind);
    const [lab, col] = STAMP[cur.kind];
    h += stamp(t, at(cur), lab, col, 1450, 70, 80, cur.no % 2 ? 7 : -7);
    if (cur.name === "Larry Bird" || cur.name === "Kareem Abdul-Jabbar") h += hit(t, at(cur));
    else if (cur.name === "Tim Duncan" || cur.name === "Shaquille O'Neal") h += hit(t, at(cur), 0.7);
    if (line) h += slide(t, b3(0), centerText(line, 330, 50, "color:#fafafa"), 0, 16);
    if (cur.name === "Larry Bird") h += stamp(t, b3(0) + P, "13 / 13", "#fbbf24", 960, 960, 70, -4);
    return h;
  });
}

// Bar 17: you're full, so the last ten go to them free, one every half beat.
{
  const you = { ...youNow },
    m = { ...M };
  bars(17, 18, (t, bn) => {
    const them = { ...themNow },
      pul = {};
    FREE.forEach((k, i) => {
      const at = bn(0) + (i * P) / 2;
      if (t >= at) them[k] = CPU_FINAL[k];
      pul[k] = pulseAt(t, at);
    });
    let h = sides(t, you, them, {}, pul, m);
    h += pop(t, bn(0), centerText("You're full. The last ten go to them free.", 90, 70), { y: 130 });
    h += slide(t, bn(0) + 2 * P, centerText("Moses Malone. David Robinson. $0.", 200, 50, "color:#34d399"), 0, 16);
    return h;
  });
}
// Bars 18-19: where the money went, and what the leftovers buy.
bars(18, 20, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText(`Thirteen for <span class="amber">$100</span>`, 150, 150), { y: 230 });
  h += slide(t, b3(0), centerText("Every dollar on the roster. No facilities.", 330, 50, sub), 0, 16);
  h += pop(t, bn(1), centerText(`They kept <span style="color:#34d399">$31</span>`, 520, 150), { y: 600 });
  h += pop(
    t,
    b3(1),
    centerText(`Sports Science Center · <span style="color:#34d399">+4</span>`, 720, 70, "color:#d4d4d4"),
    {
      y: 760,
    },
  );
  return h;
});

// Both teams at full size: the court and the bench.
// Both teams at full size: the court, the bench in two rows of four under it, and the stars' multipliers.
const BIG = { L: 110, R: 1150, Y: 130, W: 660, BY: 778, BW: 540 };
// Full GM's stars (src/domain/modes/fullGm designateStars): the best weighted player counts ×2, the next two ×1.5.
const STARS = {
  you: { PF: "×2", SF: "×1.5", C: "×1.5" },
  them: { C: "×2", PF: "×1.5", SG: "×1.5" },
};
// Their multipliers, shown on the tokens once they're named: the lineup with each star's entry marked.
const withStars = (final, side) =>
  Object.fromEntries(Object.entries(final).map(([k, e]) => [k, STARS[side][k] ? { ...e, star: STARS[side][k] } : e]));
function bigTeams(t, pul, { power = null, header = "", headerTb = null, starsAt = null } = {}) {
  const gl = glowAt(t);
  const on = starsAt !== null && t >= starsAt;
  const you = on ? withStars(USER_FINAL, "you") : USER_FINAL,
    them = on ? withStars(CPU_FINAL, "them") : CPU_FINAL;
  const sp = (side) => ({
    ...pul,
    ...(on ? Object.fromEntries(Object.keys(STARS[side]).map((k) => [k, pulseAt(t, starsAt)])) : {}),
  });
  let h = court(starters(you), BIG.L, BIG.Y, BIG.W, { glow: gl, pulses: sp("you") });
  h += court(starters(them), BIG.R, BIG.Y, BIG.W, { glow: gl, pulses: sp("them"), side: "them" });
  h += benchGrid(USER_FINAL, BIG.L + (BIG.W - BIG.BW) / 2, BIG.BY, BIG.BW, { cols: 4, gap: 0.12, pulses: pul });
  h += benchGrid(CPU_FINAL, BIG.R + (BIG.W - BIG.BW) / 2, BIG.BY, BIG.BW, { cols: 4, gap: 0.12, pulses: pul });
  const pw = (v, amber) => (v === null ? "" : ` <span class="${amber ? "amber" : ""}">${v}</span>`);
  h += text(`<span style="color:#a3a3a3">You</span>${pw(power && power[0], true)}`, 90, 24, 92);
  h += `<div class="abs barlow" style="right:90px;top:24px;font-size:92px;line-height:.92;text-align:right"><span style="color:#a3a3a3">Them</span>${pw(power && power[1], false)}</div>`;
  if (header) h += pop(t, headerTb, centerText(header, 56, 36, "letter-spacing:.12em;color:#fbbf24"), { y: 80 });
  return h;
}
// 2. The hook, bars 20-21: the teams, the power counting up over bar 20; bar 21 the verdict.
bars(20, 22, (t, bn, b3) => {
  const pul = {};
  ["PG", "SG", "SF", "PF", "C"].forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + (i * 3 * P) / 4)));
  BENCH.forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + 2 * P + (i * P) / 4)));
  const u = clamp((t - bn(0)) / BAR);
  const fmt = (v) => v.toFixed(1);
  const power = t < bn(1) ? [fmt(96.4 * easeOut(u)), fmt(98.9 * easeOut(u))] : POWER;
  let h = pop(
    t,
    bn(0),
    bigTeams(t, pul, {
      power,
      header: t >= bn(1) ? "Best player ×2 · next two ×1.5" : "",
      headerTb: bn(1),
      starsAt: bn(1),
    }),
    {
      from: 0.55,
      dur: 0.22,
    },
  );
  h += hit(t, bn(0), 0.6);
  return h;
});

// 3. The series. A game a bar through the hook (bars 22-26), down 2-3 on 27.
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
bars(22, 30, (t, bn) => {
  let h = pop(t, bn(0), centerText("The series", 80, 150), { y: 150 });
  const r = seriesTiles(t, 5, (i) => bn(i));
  h += r.h + score(r.w, r.l);
  h += hit(t, bn(0), 0.5);
  // The quiet stretch from bar 28: the same picture, holding its breath.
  if (t >= bn(5))
    return standing(t, bn(5), `Down <span style="color:#f87171">2–3</span>`, "One more loss and the season's over.", h);
  return h;
});
// 4. The second quiet stretch (bars 30-35): Game 6 on 30, its score on 31, 3-3 on 32; Game 7 on 34.
bars(30, 36, (t, bn, b3) => {
  let h = centerText("The series", 80, 150);
  const r = seriesTiles(t, 6, (i) => (i < 5 ? -1 : bn(1)));
  h += r.h + score(r.w, r.l);
  const dim = (x) => `<div class="abs" style="inset:0;opacity:.18">${x}</div>`;
  if (t < bn(1)) {
    h = dim(h) + pop(t, bn(0), centerText("Game 6", 300, 200, "color:#fbbf24;letter-spacing:.2em"), { y: 400 });
    h += slide(t, b3(0), centerText("Your bench against their free one.", 560, 60, "color:#d4d4d4"), 0, 20);
    return h;
  }
  if (t < bn(2)) {
    h = dim(h) + hit(t, bn(1), 0.8);
    h += pop(t, bn(1), centerText(`<span class="amber">136</span> – 135`, 300, 330), { y: 450, from: 1.6, dur: 0.16 });
    h += slide(t, b3(1), centerText("By one.", 680, 70, "color:#d4d4d4"), 0, 20);
    return h;
  }
  if (t < bn(4)) return standing(t, bn(2), `<span class="amber">3–3</span>`, "It comes down to one game.", h);
  const build = clamp((t - bn(4)) / (2 * BAR));
  h = `<div class="abs" style="inset:0;opacity:${0.18 - 0.06 * build}">${h}</div>`;
  h += pop(t, bn(4), centerText("Game 7", 300, 220, "color:#fbbf24;letter-spacing:.2em"), { y: 400 });
  h += slide(t, b3(4), centerText("All thirteen.", 580, 70, "color:#d4d4d4"), 0, 20);
  return `<div class="abs" style="inset:0;transform:scale(${1 + 0.07 * build})">${h}</div>`;
});
// 5. The last hook (bar 36): Game 7's score; bar 37 the series; bar 38 the line.
bars(36, 37, (t, bn) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("Game 7", 170, 120, "color:#fbbf24;letter-spacing:.2em"), { y: 230 });
  h += pop(t, bn(0), centerText(`<span class="amber">138</span> – 135`, 330, 330), { y: 480, from: 1.6, dur: 0.16 });
  return h;
});
bars(37, 39, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("You win<br>the series", 140, 250), { y: 380, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), "4–3", "#fbbf24", 960, 720, 200, -6) + hit(t, b3(0), 0.6);
  h += slide(t, bn(1), centerText("Thirteen deep. Every dollar spent.", 900, 64), 0, 20);
  return confetti(t, bn(0)) + h;
});
// 6. The recap (bars 39-41): the title, then two tiles a bar.
bars(39, 42, (t, bn, b3) => {
  let h = slide(t, bn(0), centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, b3(0), centerText("Built thirteen deep", 240, 170), { y: 330 });
  const tiles = [
    ["Series", "4–3", "From 2–3 down", "#fbbf24"],
    ["They spent", "$56", "On Kareem alone", "#f87171"],
    ["Steal", "Bird", "98 OVR · $7", "#34d399"],
    ["Your bench", "$34", "Eight players", "#fafafa"],
  ];
  const TW = 400,
    X0 = (1920 - (4 * TW + 3 * 30)) / 2;
  tiles.forEach(([k, v, d, col], i) => {
    const x = X0 + i * (TW + 30);
    h += pop(
      t,
      (i % 2 ? b3 : bn)(1 + (i >> 1)),
      `<div class="tile abs" style="left:${x}px;top:520px;height:230px;display:flex;flex-direction:column;justify-content:center;width:${TW}px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow" style="color:${col}">${v}</div><div class="d">${d}</div></div>`,
      { x: x + TW / 2, y: 640 },
    );
  });
  return h;
});
// 7. Outro (bar 42 on): the end card.
bars(42, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, b3(0), centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, bn(1), centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(t, b3(1), centerText("Full GM · 30+ game modes · every era", 730, 40, sub), 0, 20);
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
window.SECTIONS = [0, VERSE, QUIET, HOOK, QUIET2, LAST, barAt(42), END];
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
