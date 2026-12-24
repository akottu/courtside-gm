// Courtside GM trailer v2: everything moves on the beat. seek(t) draws the frame at t seconds.
// One beat of the sped-up track, measured from it (150 BPM x 1.33575): beat k falls at 0.0430 + k * P.
const P = 0.29946;
const beatAt = (k) => 0.043 + k * P;
// Section starts, each on a downbeat (beats 43, 111, 143, 271, 303, 367).
const D1 = beatAt(43),
  B1 = beatAt(111),
  D2 = beatAt(143),
  B2 = beatAt(271),
  D3 = beatAt(303),
  OUT = beatAt(367),
  END = 120.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor((t - D1) / P + 1e-6);
const beatTime = (k) => D1 + k * P;
function energy(t) {
  if (t < D1) return 0.35;
  if (t < B1) return 1;
  if (t < D2) return 0.3;
  if (t < B2) return 1.15;
  if (t < D3) return 0.35;
  if (t < OUT) return 1.2;
  return 0.4;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatTime(k);
  const kick = Math.exp(-since / 0.09);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick, barKick: bar ? Math.exp(-since / 0.14) : 0, barNo: Math.floor(k / 4) };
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
// Appears at time tb: scale pops in over 0.2s with overshoot.
const popAt = (t, tb, dur = 0.2) => (t < tb ? null : back((t - tb) / dur));
const fadeAt = (t, tb, dur = 0.15) => clamp((t - tb) / dur);

// Wrap content so it pops/scales from its centre at time tb.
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
const stamp = (t, tb, label, color, x, y, size = 120, rot = -8) => {
  const p = popAt(t, tb, 0.16);
  if (p === null) return "";
  const s = 1.9 - 0.9 * p;
  return `<div class="stamp" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${s});opacity:${clamp(p * 2)}">${label}</div>`;
};
const chip = (s, x, y, size = 34) =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px">${s}</div>`;

// ── The game: a Standard Draft against the Pro CPU, recorded on the site (Dec 2026) ──
const GAMES = [
  [131, 125, "Pippen 41"],
  [130, 139, "Jones 34"],
  [131, 132, "Davis 37"],
  [134, 133, "Pippen 46"],
  [124, 140, "Davis 38"],
  [135, 129, "Pippen 44"],
  [133, 127, "Pippen 37"],
];

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
const scene = (t0, t1, draw) => scenes.push({ t0, t1, draw });
const BAR = 4 * P;

// Intro bars counted back from the drop.
const ib = (n) => D1 - n * BAR; // n bars before the drop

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
// 1. Cold open (the intro, up to the title): Pippen's round, then a tease.
scene(0, ib(6), (t) =>
  coldRound(
    t,
    0,
    "Scottie Pippen",
    "$11",
    "$9",
    "won",
    "Scottie Pippen. $11.",
    "Then 46 points in Game 4.",
    ib(6) - 2.4,
  ),
);
// 2. Title
scene(ib(6), D1, (t) => {
  let h = "";
  h += slide(t, ib(6), centerText("Game mode 01", 170, 48, "letter-spacing:.32em;color:#fbbf24"), 0, -20);
  h += pop(t, ib(5), centerText("Standard<br>Draft", 250, 260), { y: 480 });
  const tiles = [
    ["Budget", "$25", true],
    ["Roster", "5 players", false],
    ["Pool", "All Players", false],
    ["Series", "Best of 7", false],
  ];
  const TW = 380,
    GAP = 30,
    X0 = (1920 - (4 * TW + 3 * GAP)) / 2;
  tiles.forEach(([k, v, a], i) => {
    const tb = ib(3) + i * 2 * P;
    const x = X0 + i * (TW + GAP);
    h += pop(
      t,
      tb,
      `<div class="tile abs" style="left:${x}px;top:760px;width:${TW}px;height:170px;text-align:center;padding:24px 20px"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}" style="font-size:64px;margin-top:14px;white-space:nowrap">${v}</div></div>`,
      { x: x + TW / 2, y: 845 },
    );
  });
  // The riser: the whole card swells into the drop.
  const swell = 1 + 0.06 * easeOut((t - ib(1)) / BAR) * (t > ib(1) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});

// 3. The board (drop 1)
const roundTag = (t, tb, s) => pop(t, tb, chip(s, 96, 64, 30), { x: 200, y: 90 });
const budgets = (t, tb, you, cpu) =>
  pop(
    t,
    tb,
    `<div class="abs barlow" style="right:96px;top:52px;font-size:40px;text-align:right;line-height:1"><span style="color:#a3a3a3;font-size:28px">You</span> <span class="amber">$${you}</span> <span style="color:#8a8a8a;font-size:24px">left</span> &nbsp; <span style="color:#a3a3a3;font-size:28px">Them</span> $${cpu} <span style="color:#8a8a8a;font-size:24px">left</span></div>`,
    { x: 1700, y: 80 },
  );
let t = D1;
const next = (beats, draw) => {
  const t0 = t;
  scene(t0, t0 + beats * P, (tt) => draw(tt, t0, (b) => t0 + b * P));
  t = t0 + beats * P;
};
const glowAt = (t) => {
  const { kick, barKick } = kicks(t);
  return clamp(energy(t) * (0.35 * kick + 0.65 * barKick));
};
const PIP = { name: "Scottie Pippen", bid: 11 };
const USER_FINAL = {
  PF: { name: "Vern Mikkelsen", bid: 0 },
  C: { name: "Steven Adams", bid: 1 },
  SF: { name: "Johnny Green", bid: 0, adj: "−2" },
  SG: { name: "Allan Houston", bid: 1 },
  PG: PIP,
};
const CPU_FINAL = {
  PF: { name: "Gordon Hayward", bid: 5, adj: "−2" },
  C: { name: "Sam Perkins", bid: 3 },
  SF: { name: "Kevin Martin", bid: 2, adj: "−2" },
  SG: { name: "Baron Davis", bid: 9 },
  PG: { name: "Damon Jones", bid: 5 },
};
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
const roundLayout = (t, b, name, you, cpu, kind, slots, { pulseSlot = null, pb = 8 } = {}) => {
  const pulse = pulseSlot && t >= b(pb) ? Math.exp(-(t - b(pb)) / 0.25) : 0;
  let h = slide(t, b(0), court(slots, 110, 180, 720, { pulseSlot, pulse, glow: glowAt(t) }), -100, 0);
  h += slide(t, b(0), playerCard(name, 910, 200, 900), 160, 0);
  h += slide(t, b(4), bidResult(name, you, cpu, kind, 960, 520, 800), 0, 90);
  const [lab, col] = STAMP[kind];
  h += stamp(t, b(4), lab, col, 1690, 545, 96, kind === "lost" ? 7 : -7);
  return h;
};

next(8, (t, t0, b) => {
  let h = hit(t, b(0));
  h += slide(t, b(0), court({}, 110, 180, 720, { glow: glowAt(t) }), -120, 0);
  h += slide(t, b(2), playerCard("Gordon Hayward", 910, 220, 900), 120, 0);
  h += pop(t, b(4), text(`You <span class="amber">$25</span>`, 990, 520, 150));
  h += pop(t, b(5), text(`Them $25`, 990, 680, 150, "color:#e5e5e5"));
  h += slide(
    t,
    b(6),
    text(
      "Each. Five players to buy.",
      996,
      840,
      44,
      "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600",
    ),
    0,
    20,
  );
  return h;
});
next(12, (t, t0, b) => {
  const words = [
    ["10 players", "come up for bid"],
    ["Blind bids", "you and them, at once"],
    ["High bid wins", "tie? back in the pool"],
  ];
  const i = Math.min(2, Math.floor((t - t0) / BAR));
  const tb = b(i * 4);
  let h = `<div class="abs" style="inset:0;opacity:.22">${court({}, 110, 180, 720, { glow: glowAt(t) })}</div>`;
  h += pop(t, tb, centerText(words[i][0], 330, 230), { y: 440, from: 1.6, dur: 0.16 });
  h += slide(t, tb + 2 * P, centerText(words[i][1], 600, 64, "color:#fbbf24"), 0, 30);
  return h;
});
// Round 1: Hayward, a tie.
next(8, (t, t0, b) => {
  let h = roundTag(t, b(0), "Round 1") + budgets(t, b(0), 25, 25);
  h += roundLayout(t, b, "Gordon Hayward", "$1", "$1", "tie", {});
  h += slide(
    t,
    b(6),
    text("He'll be back.", 960, 900, 44, "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600"),
    0,
    20,
  );
  return h;
});
// Pippen comes up: his honours light up on the beat.
next(16, (t, t0, b) => {
  let h = roundTag(t, b(0), "Round 2");
  const lit = t < b(4) ? -1 : Math.min(PL["Scottie Pippen"].chips.length - 1, Math.floor((t - b(4)) / (2 * P)));
  const litKick = lit >= 0 ? Math.exp(-(t - b(4 + lit * 2)) / 0.12) : 0;
  h += pop(
    t,
    b(0),
    playerCard("Scottie Pippen", 210, 300, 1500, { lit, litKick, glow: 1 + 0.6 * kicks(t).barKick, dw: 1400 }),
    { y: 500, from: 0.4 },
  );
  h += slide(t, b(12), centerText("That season. 1996 Bulls.", 830, 70), 0, 30);
  return h;
});
next(8, (t, t0, b) => {
  let h = `<div class="abs" style="inset:0;opacity:.9">${playerCard("Scottie Pippen", 460, 90, 1000, { dw: 1400 })}</div>`;
  h += pop(t, b(0), centerText("What's he<br>worth?", 430, 230), { y: 600, from: 1.5, dur: 0.16 });
  return h;
});
next(B1 - t > 0 ? (B1 - t) / P : 16, (t, t0, b) => {
  const n = Math.min(11, Math.max(1, beatIndex(t) - beatIndex(t0) + 1));
  const { kick } = kicks(t);
  let h = slide(t, b(0), bidPad(n, 150, 170, 600, kick), -100, 0);
  h += `<div class="abs barlow amber" style="left:900px;top:170px;font-size:420px;line-height:1;transform-origin:30% 60%;transform:scale(${1 + 0.06 * kick})">$${n}</div>`;
  h += slide(t, b(4), text("of your $25", 920, 610, 64, "color:#d4d4d4"), 0, 20);
  h += stamp(t, b(12), "Locked in", "#fbbf24", 1300, 830, 90, -5);
  return h;
});

// 4. Breakdown: blind bids.
scene(B1, D2, (t) => {
  const { k, kick } = kicks(t);
  const cpu = ["?", "5", "8", "3", "12", "7", "10", "2", "9", "6", "4", "11"][((k % 12) + 12) % 12];
  const build = clamp((t - (D2 - 2 * BAR)) / (2 * BAR));
  let h = centerText("Blind bids · both at once", 170, 50, "letter-spacing:.24em;color:#a3a3a3");
  h += `<div class="tile abs" style="left:300px;top:290px;width:560px;text-align:center"><div class="h barlow">You</div><div class="n barlow amber" style="font-size:220px">$11</div></div>`;
  h += `<div class="abs barlow" style="left:900px;top:430px;font-size:90px;color:#525252;width:120px;text-align:center">vs</div>`;
  h += `<div class="tile abs" style="left:1060px;top:290px;width:560px;text-align:center"><div class="h barlow">Them</div><div class="n barlow" style="font-size:220px;color:${t - B1 < 1.2 ? "#fafafa" : "#737373"};transform:scale(${1 + 0.08 * kick})">$${t - B1 < 1.2 ? "?" : cpu}</div></div>`;
  h += slide(t, B1 + 4 * P, centerText("Scottie Pippen · 1996 Bulls · 95", 740, 70), 0, 20);
  return `<div class="abs" style="inset:0;transform:scale(${1 + 0.08 * build})">${h}</div>`;
});

// 5. Big drop: the reveal and the rest of the draft.
t = D2;
next(8, (t, t0, b) => {
  let h = pop(t, b(0), bidResult("Scottie Pippen", "$11", "$9", "won", 410, 230, 1100), { y: 440, from: 0.3 });
  h += stamp(t, b(0), "Sold", "#fbbf24", 1450, 250, 170, -10) + hit(t, b(0));
  h += slide(t, b(4), centerText("By two dollars.", 820, 90), 0, 30);
  return h;
});

// From here: both courts side by side, every pick lands on one side or the other.
const LX = 400,
  RX = 1000,
  CY = 480,
  CW = 520;
const pulseAt = (t, tb) => (t >= tb ? Math.exp(-(t - tb) / 0.25) : 0);
// Who's where as the draft goes (each lands in the spot he ends up in).
function sides(
  t,
  b,
  you,
  them,
  youPulse = {},
  themPulse = {},
  { youBudget = 14, themBudget = 25, power = null, youDrop = null, themDrop = null } = {},
) {
  const gl = glowAt(t);
  let h = court(you, LX, CY, CW, { glow: gl, pulses: youPulse });
  h += court(them, RX, CY, CW, { glow: gl, pulses: themPulse, side: "them" });
  h += text("You", 120, 520, 56, "color:#a3a3a3;letter-spacing:.12em");
  h += text(
    `<span class="amber" style="position:relative">$${youBudget}${spendFloat(t, youDrop)}</span>`,
    120,
    580,
    120,
  );
  h += text("left", 124, 694, 40, "color:#8a8a8a;letter-spacing:.14em");
  h += text("Them", 1580, 520, 56, "color:#a3a3a3;letter-spacing:.12em");
  h += text(`<span style="position:relative">$${themBudget}${spendFloat(t, themDrop)}</span>`, 1580, 580, 120);
  h += text("left", 1584, 694, 40, "color:#8a8a8a;letter-spacing:.14em");
  if (power) {
    h += text("Power", 120, 760, 36, "color:#a3a3a3;letter-spacing:.16em");
    h += text(`<span class="amber">${power[0]}</span>`, 120, 800, 110);
    h += text("Power", 1580, 760, 36, "color:#a3a3a3;letter-spacing:.16em");
    h += text(power[1], 1580, 800, 110);
  }
  return h;
}
const THEM_ORDER = []; // filled as they win players
const themSlot = {
  "Baron Davis": "SG",
  "Kevin Martin": "SF",
  "Damon Jones": "PG",
  "Sam Perkins": "C",
  "Gordon Hayward": "PF",
};
// The bids: yours over your court, theirs over theirs; the winner's lights up.
const bidLine = (t, tb, you, cpu, kind) => sideBids(t, tb, you, cpu, kind, LX + CW / 2, RX + CW / 2, 340, 84);

// Pippen lands.
next(8, (t, t0, b) => {
  const you = t >= b(2) ? { SF: PIP } : {};
  const paid = { youBudget: t >= b(2) ? 14 : 25, youDrop: { amt: 11, at: b(2) } };
  let h = slide(t, b(0), sides(t, b, you, {}, { SF: pulseAt(t, b(2)) }, {}, paid), 0, 60);
  h += pop(t, b(2), centerText(`<span class="amber">SF</span> · Scottie Pippen · $11`, 170, 110), { y: 220 });
  return h;
});

// The rest of the draft, faster and faster: beats per round, then when the bids show and he lands.
const PACE = { 12: [4, 8], 8: [4, 6], 4: [2, 2] };
const ROUNDS4 = [
  // name, kind, your bid, their bid, your budget, beats, your slot if you win him
  ["Baron Davis", "lost", "$4", "$9", 14, 12],
  ["Vern Mikkelsen", "tie", "$1", "$1", 14, 12],
  ["Johnny Green", "tie", "$1", "$1", 14, 8],
  ["Steven Adams", "won", "$1", "$0", 14, 8, "C"],
  ["Kevin Martin", "lost", "$1", "$2", 13, 8],
  ["Damon Jones", "lost", "$1", "$5", 13, 8],
  ["Allan Houston", "steal", "$1", "Pass", 13, 8, "SG"],
  ["Sam Perkins", "lost", "$1", "$3", 12, 4],
  ["Gordon Hayward", "lost", "$1", "$5", 12, 4],
];
let youNow = { SF: PIP },
  themNow = {},
  themCash = 25;
ROUNDS4.forEach(([name, kind, yb, cb, budget, beats, slot], i) => {
  const youBefore = { ...youNow },
    themBefore = { ...themNow };
  if (slot) youNow = { ...youNow, [slot]: { name, bid: Number(yb.slice(1)) } };
  if (kind === "lost") themNow = { ...themNow, [themSlot[name]]: CPU_FINAL[themSlot[name]] };
  const themBefore$ = themCash;
  if (kind === "lost") themCash -= Number(cb.slice(1));
  const themAfter$ = themCash;
  const youAfter = { ...youNow },
    themAfter = { ...themNow };
  const [rv, ld] = PACE[beats];
  next(beats, (t, t0, b) => {
    const landed = t >= b(ld);
    const p = pulseAt(t, b(ld));
    let h = roundTag(t, b(0), `Round ${i + 3}`);
    h += sides(
      t,
      b,
      landed ? youAfter : youBefore,
      landed ? themAfter : themBefore,
      slot ? { [slot]: p } : {},
      kind === "lost" ? { [themSlot[name]]: p } : {},
      {
        youBudget: landed && slot ? budget - Number(yb.slice(1)) : budget,
        themBudget: landed ? themAfter$ : themBefore$,
        youDrop: slot ? { amt: Number(yb.slice(1)), at: b(ld) } : null,
        themDrop: kind === "lost" ? { amt: Number(cb.slice(1)), at: b(ld) } : null,
      },
    );
    const quick = beats === 4;
    h += whip(t, b(0), playerCard(name, 510, 90, 900), 1400, quick ? 0.16 : 0.22); // flies in from the right
    const [lab, col] = STAMP[kind];
    h += bidLine(t, b(rv), yb, cb, kind);
    h += stamp(t, b(rv), lab, col, 1540, 110, 90, i % 2 ? 7 : -7);
    if (kind === "steal") h += hit(t, b(rv), 0.8);
    return h;
  });
});

// The last two nobody bid on: free to you.
next(8, (t, t0, b) => {
  const you = t >= b(4) ? USER_FINAL : t >= b(2) ? { ...youNow, PF: USER_FINAL.PF } : youNow;
  const pul = { PF: pulseAt(t, b(2)), SF: pulseAt(t, b(4)), PG: pulseAt(t, b(4)) };
  let h = sides(t, b, you, themNow, pul, {}, { youBudget: 12, themBudget: themCash });
  h += pop(t, b(0), centerText("Two left. Nobody bids.", 150, 110), { y: 200 });
  h += stamp(t, b(2), "Free", "#34d399", LX + 150 * (CW / 500), CY + 58 * (CW / 500), 34, -8);
  h += stamp(t, b(4), "Free", "#34d399", LX + 76 * (CW / 500), CY + 192 * (CW / 500), 34, 8);
  return h;
});

// Roster full, then both courts at full size: each spot lights up on both sides and the power counts up.
const BIG = { L: 70, R: 990, Y: 190, W: 860 };
function bigCourts(t, you, them, pul, { power = null, header = "", headerTb = null } = {}) {
  const gl = glowAt(t);
  let h = court(you, BIG.L, BIG.Y, BIG.W, { glow: gl, pulses: pul });
  h += court(them, BIG.R, BIG.Y, BIG.W, { glow: gl, pulses: pul, side: "them" });
  const pw = (v, amber) => (v === null ? "" : ` <span class="${amber ? "amber" : ""}">${v}</span>`);
  h += text(`<span style="color:#a3a3a3">You</span>${pw(power && power[0], true)}`, BIG.L, 44, 120);
  h += `<div class="abs barlow" style="right:${1920 - BIG.R - BIG.W}px;top:44px;font-size:120px;line-height:.92;text-align:right"><span style="color:#a3a3a3">Them</span>${pw(power && power[1], false)}</div>`;
  if (header)
    h +=
      headerTb === null
        ? centerText(header, 78, 50, "letter-spacing:.2em;color:#fbbf24")
        : pop(t, headerTb, centerText(header, 78, 50, "letter-spacing:.2em;color:#fbbf24"), { y: 100 });
  return h;
}
next((B2 - t) / P, (t, t0, b) => {
  if (t < b(8)) {
    let h = sides(t, b, USER_FINAL, CPU_FINAL, {}, {}, { youBudget: 12, themBudget: themCash });
    h += stamp(t, b(0), "Roster full", "#fbbf24", 960, 220, 110, -5);
    return h;
  }
  const order = ["PG", "SG", "SF", "PF", "C"];
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, b(12 + i * 2))));
  const u = clamp((t - b(12)) / (10 * P));
  const fmt = (v) => v.toFixed(1);
  const power = t < b(12) ? null : t < b(22) ? [fmt(87.6 * easeOut(u)), fmt(86.2 * easeOut(u))] : ["87.6", "86.2"];
  const k = pulseAt(t, b(22));
  const body = bigCourts(t, USER_FINAL, CPU_FINAL, pul, { power, header: t >= b(22) ? "Power" : "", headerTb: b(22) });
  const s = 1 + 0.025 * k;
  return pop(t, b(8), `<div class="abs" style="inset:0;transform:scale(${s})">${body}</div>`, {
    from: 0.55,
    dur: 0.22,
  });
});

// 6. Breakdown 2: the two lineups, in full, locked.
scene(B2, D3, (t) => {
  const tb = (n) => B2 + n * P;
  const header = t < tb(16) ? "Lineups locked" : "Best of seven · Simulated";
  return bigCourts(
    t,
    USER_FINAL,
    CPU_FINAL,
    {},
    { power: ["87.6", "86.2"], header, headerTb: t < tb(16) ? tb(0) : tb(16) },
  );
});

// 7. The series: a result on every downbeat.
scene(D3, OUT, (t) => {
  const bt = (n) => D3 + n * P;
  let h = "";
  const gamesStart = 8; // beats
  const inSeries = t < bt(gamesStart + 28 + 8);
  if (inSeries) {
    h += pop(t, bt(0), centerText("The series", 80, 150), { y: 150 });
    h += slide(t, bt(4), centerText("Best of seven", 230, 50, "color:#a3a3a3;letter-spacing:.2em"), 0, 20);
    let w = 0,
      l = 0;
    GAMES.forEach(([a, b2, top], i) => {
      const tb = bt(gamesStart + i * 4);
      if (t < tb) return;
      const win = a > b2;
      win ? w++ : l++;
      const x = 120 + i * 245;
      const p = popAt(t, tb, 0.16);
      const s = 1.6 - 0.6 * p;
      h += `<div class="abs" style="left:${x}px;top:330px;width:215px;height:330px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${s});opacity:${clamp(p * 2)};text-align:center">
        <div class="barlow" style="font-size:34px;color:#a3a3a3;margin-top:18px;letter-spacing:.1em">Game ${i + 1}</div>
        <div class="barlow" style="font-size:96px;color:${win ? "#fbbf24" : "#737373"};margin-top:6px">${a}</div>
        <div class="barlow" style="font-size:96px;color:${win ? "#737373" : "#fca5a5"}">${b2}</div>
        <div class="barlow" style="font-size:44px;margin-top:4px;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</div></div>`;
    });
    if (t >= bt(gamesStart)) {
      h += `<div class="abs barlow" style="left:0;width:1920px;top:720px;text-align:center;font-size:170px"><span class="amber">${w}</span> – ${l}</div>`;
      h += centerText("You · Them", 900, 40, "color:#a3a3a3;letter-spacing:.2em");
    }
    // Game 7 takes the stage.
    const g7 = bt(gamesStart + 28);
    if (t >= g7) {
      h = `<div class="abs" style="inset:0;opacity:.18">${h}</div>`;
      h += pop(t, g7, centerText("Game 7", 170, 120, "color:#fbbf24;letter-spacing:.2em"), { y: 230 });
      h += hit(t, g7 + 2 * P);
      h += pop(t, g7 + 2 * P, centerText(`<span class="amber">133</span> – 127`, 330, 330), {
        y: 480,
        from: 1.6,
        dur: 0.16,
      });
    }
  } else {
    const tb = bt(gamesStart + 36);
    h += hit(t, tb) + hit(t, tb + 4 * P, 0.7);
    h += pop(t, tb, centerText("You win<br>the series", 160, 250), { y: 400, from: 1.7, dur: 0.16 });
    h += stamp(t, tb + 4 * P, "4–3", "#fbbf24", 960, 800, 200, -6);
    // Confetti in the team's colours, falling from the win.
    let c = "";
    for (let i = 0; i < 90; i++) {
      const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
      const dt = t - tb;
      if (dt < 0) break;
      const x = r(1) * 1920 + Math.sin(dt * 3 + i) * 30;
      const y = -60 + r(2) * -400 + dt * (380 + r(3) * 260);
      const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
      c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
    }
    h = c + h;
  }
  return h;
});

// 8. Outro: the recap, then the end card.
scene(OUT, OUT + 5.2, (t) => {
  let h = slide(t, OUT, centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, OUT + 2 * P, centerText("Seven games deep", 240, 190), { y: 330 });
  const tiles = [
    ["Series", "4–3", "Game 7: 133–127", true],
    ["MVP", "Pippen", "95 OVR · $11", false],
    ["Biggest steal", "Houston", "88 OVR · $1", false],
  ];
  tiles.forEach(([k, v, d, a], i) => {
    const x = 330 + i * 430;
    h += pop(
      t,
      OUT + (8 + i * 4) * P,
      `<div class="tile abs" style="left:${x}px;top:520px;height:230px;display:flex;flex-direction:column;justify-content:center;width:400px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}">${v}</div><div class="d">${d}</div></div>`,
      { x: x + 200, y: 640 },
    );
  });
  return h;
});
scene(OUT + 5.2, END, (t) => {
  const t0 = OUT + 5.2;
  let h = pop(
    t,
    t0,
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, t0 + 2 * P, centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, t0 + 6 * P, centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(
    t,
    t0 + 8 * P,
    centerText(
      "30+ game modes · 160+ player pools · every era",
      730,
      40,
      "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600",
    ),
    0,
    20,
  );
  return h;
});

// ── Background: a court drawn to scale, glowing with the beat ──────
const bg = document.getElementById("bg");
const g = bg.getContext("2d");
function drawCourt(alpha) {
  // NBA court, 94 x 50 ft, centred.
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
    // Lane: 16 ft wide, 19 ft to the free-throw line.
    const laneX = side ? base - 19 * s : base;
    g.strokeRect(laneX, cy - 8 * s, 19 * s, 16 * s);
    // Free-throw circle round the line.
    g.beginPath();
    g.arc(base + dir * 19 * s, cy, 6 * s, 0, Math.PI * 2);
    g.stroke();
    // Three-point line: straight corners 22 ft out, then a 23.75 ft arc round the hoop.
    const cornerLen = 14 * s;
    const a = Math.asin(22 / 23.75);
    g.beginPath();
    g.moveTo(base, cy - 22 * s);
    g.lineTo(base + dir * cornerLen, cy - 22 * s);
    if (side) g.arc(hoop, cy, 23.75 * s, Math.PI + a, Math.PI - a, true);
    else g.arc(hoop, cy, 23.75 * s, -a, a, false);
    g.lineTo(base, cy + 22 * s);
    g.stroke();
    // Hoop and backboard.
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
window.SECTIONS = [0, D1, B1, D2, B2, D3, OUT, END];
// Warm every image so frames never wait.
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
