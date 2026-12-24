// Courtside GM trailer: Mystery (2:00, 1920x1080) on NEFFEX - Anxiety (music/recipes/anxiety.py).
// The game: played on the engine (NBA 75 pool, the All-Star CPU), seed trailer-mystery-nba-75-44.
// seek(t) draws the frame at t seconds.

// ── Beat clock: Anxiety's 2:00 edit runs at 214 BPM; the groove is its half time, a "beat" here is 2 of those.
const P = 2 * 0.280391;
const T0 = 0.0239;
const BLOCK = 8 * P; // 4.486s, a phrase line of the song
const sec = (n) => T0 + n * BLOCK;
const INTRO = 0,
  EERIE = sec(2),
  BUILD = sec(4),
  FULL = sec(6),
  VERSE = sec(8),
  HEAVY = sec(12),
  BREAK = sec(16);
const VERSE2 = sec(18),
  FINAL = sec(22),
  END = 120.0;
const beatIndex = (t) => Math.floor((t - T0) / P + 1e-6);
const beatTime = (k) => T0 + k * P;
function energy(t) {
  if (t < EERIE) return 0.3;
  if (t < BUILD) return 0.35;
  if (t < FULL) return 0.6;
  if (t < VERSE) return 1;
  if (t < HEAVY) return 0.7;
  if (t < BREAK) return 1.2;
  if (t < VERSE2) return 0.35;
  if (t < FINAL) return 0.8;
  if (t < sec(26)) return 1.2;
  return 0.4;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatTime(k);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick: Math.exp(-since / 0.1), barKick: bar ? Math.exp(-since / 0.16) : 0, barNo: Math.floor(k / 4) };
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
const quiet = "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600";
const stamp = (t, tb, label, color, x, y, size = 120, rot = -8) => {
  const p = popAt(t, tb, 0.16);
  if (p === null) return "";
  const s = 1.9 - 0.9 * p;
  return `<div class="stamp" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${s});opacity:${clamp(p * 2)}">${label}</div>`;
};
const chip = (s, x, y, size = 34) =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px">${s}</div>`;
const roundTag = (t, tb, s) => pop(t, tb, chip(s, 96, 64, 30), { x: 200, y: 90 });

// ── The game ────────────────────────────────────────────────────────
const USER_FINAL = {
  PG: { name: "Lenny Wilkens", bid: 1 },
  SG: { name: "Hal Greer", bid: 1 },
  SF: { name: "LeBron James", bid: 1 },
  PF: { name: "Bill Russell", bid: 2, adj: "−2" },
  C: { name: "Moses Malone", bid: 12 },
};
const CPU_FINAL = {
  PG: { name: "Jason Kidd", bid: 2 },
  SG: { name: "Earl Monroe", bid: 0 },
  SF: { name: "Julius Erving", bid: 0 },
  PF: { name: "John Havlicek", bid: 0, adj: "−2" },
  C: { name: "Karl Malone", bid: 0 },
};
const GAMES = [
  [144, 141],
  [139, 140],
  [136, 133],
  [130, 137],
  [136, 135],
  [141, 143],
  [137, 136],
];
const STAMP = { won: ["Won", "#fbbf24"], lost: ["Lost", "#f87171"], steal: ["Steal", "#34d399"] };
const LINE = { won: "#fbbf24", lost: "#f87171", steal: "#34d399" };

// Both courts below the card, each side's budget beside its court.
const LX = 400,
  RX = 1000,
  CY = 480,
  CW = 520;
// drop: {side, amt, at} when the winner pays.
function sides(t, you, them, youPulse = {}, themPulse = {}, yb = 25, tb = 25, drop = null) {
  const gl = glowAt(t);
  const d = (side) => (drop && drop.side === side ? drop : null);
  let h = court(you, LX, CY, CW, { glow: gl, pulses: youPulse });
  h += court(them, RX, CY, CW, { glow: gl, pulses: themPulse, side: "them" });
  h += text("You", 120, 520, 56, "color:#a3a3a3;letter-spacing:.12em");
  h += text(`<span class="amber" style="position:relative">$${yb}${spendFloat(t, d("you"))}</span>`, 120, 580, 120);
  h += text("left", 124, 694, 40, "color:#8a8a8a;letter-spacing:.14em");
  h += text("Them", 1580, 520, 56, "color:#a3a3a3;letter-spacing:.12em");
  h += text(`<span style="position:relative">$${tb}${spendFloat(t, d("them"))}</span>`, 1580, 580, 120);
  h += text("left", 1584, 694, 40, "color:#8a8a8a;letter-spacing:.14em");
  return h;
}
// The bids: yours over your court, theirs over theirs; the winner's lights up.
const bidLine = (t, tb, you, them, kind) => sideBids(t, tb, you, them, kind, LX + CW / 2, RX + CW / 2, 340, 84);
const CARD = [460, 70, 1000];

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
const scene = (t0, t1, draw) => scenes.push({ t0, t1, draw });
const bAt = (t0) => (n) => t0 + n * P;

const wordmark = () =>
  `<div class="abs barlow" style="right:60px;top:1000px;font-size:40px;opacity:.85">Courtside <span class="amber">GM</span></div>`;
// 1. A cold open (the last round, a hidden player revealed), then the title (intro: dark, low).
scene(INTRO, EERIE, (t) => {
  const b = bAt(INTRO);
  let h = "";
  if (t < b(8)) {
    // Cold open: the last round, $2 and no hints, a hidden card; the bids, then it flips: Bill Russell.
    h += wordmark();
    h += whip(t, 0.02, flipCard(t, b(5), "Bill Russell", {}, ...CARD), 1400, 0.18);
    if (t < b(3)) h += pop(t, 0.3, centerText("Your last $2. No hints.", 520, 96), { y: 560, from: 1.4, dur: 0.14 });
    if (t >= b(3)) h += bidLine(t, b(3), "$2", "$1", "won");
    h += stamp(t, b(3), "Won", "#fbbf24", 1540, 110, 90, -7);
    h += hit(t, b(5), 0.8);
    h += pop(t, b(5) + 0.2, centerText(`It's <span class="amber">Bill Russell</span>.`, 620, 130), {
      y: 680,
      from: 1.4,
      dur: 0.16,
    });
    return h;
  }
  h += slide(t, b(8), centerText("Game mode 02", 140, 48, "letter-spacing:.32em;color:#fbbf24"), 0, -20);
  h += pop(t, b(9), centerText("Mystery", 230, 300), { y: 400 });
  const tiles = [
    ["Budget", "$25", true],
    ["Players", "Hidden", false],
    ["Hints", "$1–$3", false],
    ["Pool", "NBA 75", false],
  ];
  const TW = 380,
    GAP = 30,
    X0 = (1920 - (4 * TW + 3 * GAP)) / 2;
  tiles.forEach(([k, v, a], i) => {
    const x = X0 + i * (TW + GAP);
    h += pop(
      t,
      b(11 + i),
      `<div class="tile abs" style="left:${x}px;top:760px;width:${TW}px;height:170px;text-align:center;padding:24px 20px"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}" style="font-size:64px;margin-top:14px;white-space:nowrap">${v}</div></div>`,
      { x: x + TW / 2, y: 845 },
    );
  });
  return h;
});

// 2. The eerie part: every player is hidden.
scene(EERIE, BUILD, (t) => {
  const b = bAt(EERIE);
  const breathe = 1 + 0.015 * Math.sin((t - EERIE) * 2.2);
  let h = `<div class="abs" style="inset:0;transform-origin:960px 380px;transform:scale(${breathe})">${pop(t, b(0), mysteryCard("LeBron James", {}, 360, 230, 1200), { y: 380, from: 0.8, dur: 0.5 })}</div>`;
  h += slide(t, b(2), centerText("Every player is hidden.", 640, 110), 0, 30);
  h += slide(t, b(9), centerText("Until someone wins him.", 790, 80, "color:#fbbf24"), 0, 30);
  return h;
});

// 3. The build: the hint shop.
scene(BUILD, FULL, (t) => {
  const b = bAt(BUILD);
  let h = pop(t, b(0), centerText("Hints cost budget", 150, 140), { y: 220 });
  const HINTS = [
    ["Position", "$1"],
    ["Era", "$1"],
    ["Team", "$1"],
    ["Tier", "$2"],
    ["Rating", "$3"],
  ];
  HINTS.forEach(([k, v], i) => {
    const x = 160 + i * 330;
    h += pop(
      t,
      b(3 + i * 2),
      `<div class="htile" style="left:${x}px;top:390px"><div class="k">${k}</div><div class="v">${v}</div></div>`,
      { x: x + 150, y: 515, from: 1.6, dur: 0.15 },
    );
  });
  h += slide(t, b(13), centerText("Spend to see. Or bid blind.", 760, 76, "color:#fbbf24"), 0, 20);
  const swell = t > b(14) ? 1 + 0.05 * easeOut((t - b(14)) / (2 * P)) : 1;
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});

// 4. Round 1 (the first full section): a Galaxy-tier mystery, and they pass.
scene(FULL, VERSE, (t) => {
  const b = bAt(FULL);
  const known = t >= b(4) ? { tier: true } : {};
  const you = t >= b(9) ? { SF: USER_FINAL.SF } : {};
  let h = roundTag(t, b(0), "Round 1");
  h += sides(t, you, {}, { SF: pulseAt(t, b(9)) }, {}, t >= b(9) ? 22 : t >= b(2) ? 23 : 25, t >= b(9) ? 23 : 25, {
    side: "you",
    amt: 1,
    at: b(9),
  });
  h += flipCard(t, b(8), "LeBron James", known, ...CARD, pulseAt(t, b(4)));
  h += hintBuy(t, b(2), "Tier −$2");
  if (t >= b(4) && t < b(6))
    h += pop(t, b(4), centerText(`<span style="color:#e879f9">Galaxy</span> · the top tier`, 380, 84), {
      y: 420,
      from: 1.5,
      dur: 0.14,
    });
  if (t >= b(6)) h += bidLine(t, b(6), "$1", "Pass", "steal");
  h += stamp(t, b(6), "Steal", "#34d399", 1540, 110, 90, -7) + hit(t, b(6), 0.8);
  return h;
});

// 5. The verse: Moses on a rating hint, then three quick ones, then the last $2 goes in blind.
const R = [
  // start beat, name, hints [[beat, label, fact]], bid beat, you, them, kind, flip beat, land: [side, slot], budgets after [you, them]
  [
    0,
    "Moses Malone",
    [
      [2, "Tier −$2", "tier"],
      [4, "Rating −$3", "rating"],
    ],
    6,
    "$12",
    "$5",
    "won",
    8,
    ["you", "C"],
    [5, 21],
  ],
  [12, "Lenny Wilkens", [], 13, "$1", "Pass", "won", 14, ["you", "PG"], [4, 21]],
  [16, "Jason Kidd", [[17, "Position −$1", "position"]], 18, "$1", "$2", "lost", 19, ["them", "PG"], [3, 19]],
  [20, "Hal Greer", [], 21, "$1", "$0", "won", 22, ["you", "SG"], [2, 17]],
];
scene(VERSE, HEAVY, (t) => {
  const b = bAt(VERSE);
  // Who's where so far.
  let you = { SF: USER_FINAL.SF },
    them = {},
    yb = 22,
    tb = 23,
    pulse = null;
  let cur = null;
  for (const r of R) {
    const [s, name, , , , , , flip, land, after] = r;
    if (t >= b(s)) cur = r;
    if (t >= b(flip + 1)) {
      const [side, slot] = land;
      if (side === "you") you = { ...you, [slot]: USER_FINAL[slot] };
      else them = { ...them, [slot]: CPU_FINAL[slot] };
      [yb, tb] = after;
      pulse = { side, slot, at: b(flip + 1) };
      pulse.drop = { side, amt: Number((side === "you" ? r[4] : r[5]).slice(1)), at: pulse.at };
    }
  }
  // Hints come off your budget the moment they're bought.
  for (const [hb, label] of cur[2]) if (t >= b(hb) && t < b(cur[7] + 1)) yb -= Number(label.match(/\$(\d+)/)[1]);
  let h = "";
  if (t < b(24)) {
    const [s, name, hints, bidB, yv, tv, kind, flip] = cur;
    const known = {};
    for (const [hb, , fact] of hints) if (t >= b(hb)) known[fact] = fact === "position" ? PL[name].pos[0] : true;
    h += roundTag(t, b(s), `Round ${R.indexOf(cur) + 2}`);
    h += flipCard(t, b(flip), name, known, ...CARD, hints.length ? pulseAt(t, b(hints[hints.length - 1][0])) : 0);
    for (const [hb, label] of hints) h += hintBuy(t, b(hb), label);
    if (t >= b(bidB)) h += bidLine(t, b(bidB), yv, tv, kind);
    const [lab, col] = STAMP[kind];
    h += stamp(t, b(bidB), lab, col, 1540, 110, 90, kind === "lost" ? 7 : -7);
    if (s === 0 && t >= b(4) && t < b(6))
      h += pop(t, b(4), centerText(`Rating: <span style="color:#d8b4fe">98</span>`, 380, 84), {
        y: 420,
        from: 1.5,
        dur: 0.14,
      });
  } else {
    // Round 6: two dollars left, no hints.
    h += roundTag(t, b(24), "Round 6");
    h += mysteryCard("Bill Russell", {}, ...CARD);
    if (t < b(28)) h += pop(t, b(25), centerText("Your last $2. No hints.", 380, 84), { y: 420, from: 1.4, dur: 0.14 });
    if (t >= b(28)) h += bidLine(t, b(28), "$2", "$1", "won"); // no sealed "?" under the line above
    h += stamp(t, b(28), "Won", "#fbbf24", 1540, 110, 90, -7);
  }
  const pp = pulse ? pulseAt(t, pulse.at) : 0;
  h =
    sides(
      t,
      you,
      them,
      pulse && pulse.side === "you" ? { [pulse.slot]: pp } : {},
      pulse && pulse.side === "them" ? { [pulse.slot]: pp } : {},
      yb,
      tb,
      pulse && pulse.drop,
    ) + h;
  return h;
});

// 6. The heavy drop: it's Bill Russell. Roster full; their last four come free. Then both courts, full size.
const BIG = { L: 70, R: 990, Y: 190, W: 860 };
function bigCourts(t, pul, power, header) {
  const gl = glowAt(t);
  let h = court(USER_FINAL, BIG.L, BIG.Y, BIG.W, { glow: gl, pulses: pul });
  h += court(CPU_FINAL, BIG.R, BIG.Y, BIG.W, { glow: gl, pulses: pul, side: "them" });
  const pw = (v, amber) => (v ? ` <span class="${amber ? "amber" : ""}">${v}</span>` : "");
  h += text(`<span style="color:#a3a3a3">You</span>${pw(power && power[0], true)}`, BIG.L, 44, 120);
  h += `<div class="abs barlow" style="right:${1920 - BIG.R - BIG.W}px;top:44px;font-size:120px;line-height:.92;text-align:right"><span style="color:#a3a3a3">Them</span>${pw(power && power[1], false)}</div>`;
  if (header) h += centerText(header, 78, 50, "letter-spacing:.2em;color:#fbbf24");
  return h;
}
const THEIR_FREE = [
  ["SG", 8],
  ["SF", 10],
  ["PF", 12],
  ["C", 14],
];
scene(HEAVY, BREAK, (t) => {
  const b = bAt(HEAVY);
  if (t < b(16)) {
    const you = USER_FINAL;
    const them = { PG: CPU_FINAL.PG };
    const themPulse = {};
    for (const [slot, at] of THEIR_FREE)
      if (t >= b(at)) {
        them[slot] = CPU_FINAL[slot];
        themPulse[slot] = pulseAt(t, b(at));
      }
    let h = sides(
      t,
      t >= b(1) ? you : { ...you, PF: null },
      them,
      { PF: pulseAt(t, b(1)) },
      themPulse,
      t >= b(1) ? 0 : 2,
      17,
      {
        side: "you",
        amt: 2,
        at: b(1),
      },
    );
    h += flipCard(t, b(0) - 0.13, "Bill Russell", {}, ...CARD);
    h += stamp(t, b(0), "Won", "#fbbf24", 1540, 110, 90, -7) + hit(t, b(0));
    if (t >= b(2) && t < b(8))
      h += pop(t, b(2), centerText(`Bill Russell. <span class="amber">For $2.</span>`, 380, 84), {
        y: 420,
        from: 1.4,
        dur: 0.14,
      });
    h += stamp(t, b(4), "Roster full", "#fbbf24", 210, 800, 52, -6);
    if (t >= b(8))
      h += pop(t, b(8), centerText("Their last four come free.", 380, 84, "color:#d4d4d4"), {
        y: 420,
        from: 1.4,
        dur: 0.14,
      });
    for (const [slot, at] of THEIR_FREE) {
      const k = CW / 500,
        [cx, cy] = SLOT_XY[slot];
      h += stamp(
        t,
        b(at),
        "Free",
        "#34d399",
        RX + cx * k,
        CY + (cy - 64) * k,
        34,
        slot === "SF" || slot === "C" ? 8 : -8,
      );
    }
    return h;
  }
  const order = ["PG", "SG", "SF", "PF", "C"];
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, b(20 + i * 2))));
  const u = clamp((t - b(20)) / (10 * P));
  const f = (v) => v.toFixed(1);
  const power = t < b(20) ? null : t < b(30) ? [f(95.0 * easeOut(u)), f(92.6 * easeOut(u))] : ["95.0", "92.6"];
  return pop(t, b(16), bigCourts(t, pul, power, t >= b(30) ? "Power" : ""), { from: 0.55, dur: 0.22 });
});

// 7. The break (no bass): lineups locked.
scene(BREAK, VERSE2, (t) => {
  const b = bAt(BREAK);
  return bigCourts(t, {}, ["95.0", "92.6"], t < b(8) ? "Lineups locked" : "Best of seven · Simulated");
});

// 8. The second verse: the series, a result on every downbeat.
function tiles(t, b, upto) {
  let h = "",
    w = 0,
    l = 0;
  GAMES.slice(0, upto).forEach(([a, c], i) => {
    const tb = b(4 + i * 4);
    if (t < tb) return;
    const win = a > c;
    win ? w++ : l++;
    const p = popAt(t, tb, 0.16);
    const x = 120 + i * 245;
    h += `<div class="abs" style="left:${x}px;top:330px;width:215px;height:330px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${1.6 - 0.6 * p});opacity:${clamp(p * 2)};text-align:center">
      <div class="barlow" style="font-size:34px;color:#a3a3a3;margin-top:18px;letter-spacing:.1em">Game ${i + 1}</div>
      <div class="barlow" style="font-size:96px;color:${win ? "#fbbf24" : "#737373"};margin-top:6px">${a}</div>
      <div class="barlow" style="font-size:96px;color:${win ? "#737373" : "#fca5a5"}">${c}</div>
      <div class="barlow" style="font-size:44px;margin-top:4px;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</div></div>`;
  });
  return { h, w, l };
}
scene(VERSE2, FINAL, (t) => {
  const b = bAt(VERSE2);
  let h = pop(t, b(0), centerText("The series", 80, 150), { y: 150 });
  const r = tiles(t, b, 6);
  h += r.h;
  if (t >= b(4)) {
    h += `<div class="abs barlow" style="left:0;width:1920px;top:740px;text-align:center;font-size:150px;line-height:1"><span style="color:#a3a3a3;font-size:60px;vertical-align:middle">You</span>&nbsp;&nbsp;<span class="amber">${r.w}</span> – ${r.l}&nbsp;&nbsp;<span style="color:#a3a3a3;font-size:60px;vertical-align:middle">Them</span></div>`;
  }
  if (t >= b(28)) h += pop(t, b(28), centerText("Game 7", 930, 80, "color:#fbbf24;letter-spacing:.2em"), { y: 970 });
  return h;
});

// 9. The final drop: Game 7 by one point, the win, the recap, the end card.
scene(FINAL, END, (t) => {
  const b = bAt(FINAL);
  let h = "";
  if (t < b(8)) {
    h += pop(t, b(0), centerText("Game 7", 150, 120, "color:#fbbf24;letter-spacing:.2em"), { y: 210 });
    h += hit(t, b(0));
    h += pop(t, b(0), centerText(`<span class="amber">137</span> – 136`, 320, 330), { y: 480, from: 1.6, dur: 0.16 });
    h += slide(t, b(4), centerText("By one point.", 760, 90), 0, 30);
    return h;
  }
  if (t < b(16)) {
    const tb = b(8);
    h += hit(t, tb) + hit(t, tb + 4 * P, 0.7);
    h += pop(t, tb, centerText("You win<br>the series", 160, 250), { y: 400, from: 1.7, dur: 0.16 });
    h += stamp(t, tb + 4 * P, "4–3", "#fbbf24", 960, 800, 200, -6);
    let c = "";
    const dt = t - tb;
    for (let i = 0; i < 90; i++) {
      const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
      const x = r(1) * 1920 + Math.sin(dt * 3 + i) * 30;
      const y = -60 + r(2) * -400 + dt * (380 + r(3) * 260);
      const col = ["#fbbf24", "#e879f9", "#ffffff", "#fde68a"][i % 4];
      c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
    }
    return c + h;
  }
  if (t < b(24)) {
    h += slide(t, b(16), centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
    h += pop(t, b(17), centerText("Bought blind. Won anyway.", 240, 150), { y: 320 });
    const rec = [
      ["Series", "4–3", "Game 7 by one point", true],
      ["Steal", "LeBron", "Galaxy tier · $1", false],
      ["Hints", "$8 vs $6", "You vs them", false],
    ];
    rec.forEach(([k, v, d, a], i) => {
      const x = 330 + i * 430;
      h += pop(
        t,
        b(19 + i),
        `<div class="tile abs" style="left:${x}px;top:520px;height:230px;display:flex;flex-direction:column;justify-content:center;width:400px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}">${v}</div><div class="d">${d}</div></div>`,
        { x: x + 200, y: 640 },
      );
    });
    return h;
  }
  const t0 = b(24);
  h += pop(
    t,
    t0,
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, t0 + 2 * P, centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, t0 + 4 * P, centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(t, t0 + 6 * P, centerText("30+ game modes · 160+ player pools · every era", 730, 40, quiet), 0, 20);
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
    const dir = side ? -1 : 1,
      base = side ? x0 + W : x0,
      hoop = base + dir * 5.25 * s;
    g.strokeRect(side ? base - 19 * s : base, cy - 8 * s, 19 * s, 16 * s);
    g.beginPath();
    g.arc(base + dir * 19 * s, cy, 6 * s, 0, Math.PI * 2);
    g.stroke();
    const a = Math.asin(22 / 23.75);
    g.beginPath();
    g.moveTo(base, cy - 22 * s);
    g.lineTo(base + dir * 14 * s, cy - 22 * s);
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
  // Mystery's glow is purple-gold: the hidden tiers.
  const glow = 0.22 + 0.12 * E * (0.4 * kick + 0.6 * barKick);
  const grd = g.createRadialGradient(1000, 600, 50, 1000, 600, 900);
  grd.addColorStop(0, `rgba(110,60,120,${glow})`);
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
window.SECTIONS = [0, EERIE, FULL, VERSE, HEAVY, BREAK, VERSE2, FINAL, END];
const keep = document.createElement("div");
keep.style.cssText = "position:absolute;left:-99999px;top:0";
document.body.appendChild(keep);
window.ready = Promise.all([
  ...["../../shared/assets/icon.svg"].map((src) => {
    const i = new Image();
    i.src = src;
    keep.appendChild(i);
    return i.decode().catch(() => console.error("missing " + src));
  }),
  document.fonts.ready,
]);
