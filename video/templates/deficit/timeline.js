// Deficit trailer (2:00) on NEFFEX "Go Down Swinging" (sped up to 137.9 BPM). seek(t) draws the frame at t.
// The game: you start with $10 against their $25 (NBA 75 pool, All-Star CPU, played on the engine, seed
// trailer-deficit-nba-75-145). They spend early; you wait, take Shaq for $4, fall 1-3 behind and win in 7.
const P = 0.4352; // one beat
const beatAt = (k) => 0.9004 + k * P; // beat 0 is a bar line; the song's bars fall every 4 beats from here
const BAR = 4 * P;
const barAt = (n) => beatAt(4 * n);
// Sections, each on a bar line: the first hook, verse 1, the second hook, verse 2, the quiet breakdown, the
// final hook (the big drop), the outro.
const D1 = barAt(7),
  V1 = barAt(15),
  H2 = barAt(23),
  V2 = barAt(31),
  BD = barAt(40),
  D3 = barAt(47),
  OUT = barAt(63),
  END = 120.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor((t - beatAt(0)) / P + 1e-6);
function energy(t) {
  if (t < D1) return 0.35;
  if (t < V1) return 1.05;
  if (t < H2) return 0.8;
  if (t < V2) return 1.1;
  if (t < BD) return 0.8;
  if (t < D3) return 0.35;
  if (t < OUT) return 1.2;
  return 0.4;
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

// ── The game ───────────────────────────────────────────────────────
const GAMES = [
  [131, 139],
  [132, 135],
  [133, 132],
  [135, 139],
  [133, 129],
  [138, 135],
  [140, 136],
];
// Where everyone ends up (the final lineups); each player lands in his spot as he's won.
const USER_FINAL = {
  PG: { name: "James Worthy", bid: 1, adj: "−5" },
  SG: { name: "Billy Cunningham", bid: 1, adj: "−2" },
  SF: { name: "Wes Unseld", bid: 2, adj: "−2" },
  PF: { name: "Dirk Nowitzki", bid: 2 },
  C: { name: "Shaquille O'Neal", bid: 4 },
};
const CPU_FINAL = {
  PG: { name: "Jerry West", bid: 5 },
  SG: { name: "Sam Jones", bid: 4 },
  SF: { name: "George Gervin", bid: 0 },
  PF: { name: "Karl Malone", bid: 10 },
  C: { name: "Patrick Ewing", bid: 2 },
};
const slotOf = (final, name) => Object.keys(final).find((k) => final[k].name === name);
const POWER = ["91.0", "92.6"];
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
const scene = (t0, t1, draw) => scenes.push({ t0, t1, draw });
let t = 0;
const next = (beats, draw) => {
  const t0 = t;
  scene(t0, t0 + beats * P, (tt) => draw(tt, t0, (b) => t0 + b * P));
  t = t0 + beats * P;
};
const ib = (n) => D1 - n * BAR; // n bars before the first drop

// 1. Logo
scene(0, ib(4), (t) => {
  const iconS = popAt(t, 0.25, 0.35);
  let h = "";
  if (iconS !== null)
    h += `<div class="abs" style="left:830px;top:180px;width:260px;height:260px;transform:scale(${0.5 + 0.5 * iconS});opacity:${clamp(iconS)}"><img src="../../shared/assets/icon.svg" style="width:260px;height:260px;border-radius:56px;box-shadow:0 30px 120px rgba(245,158,11,.4)"></div>`;
  h += pop(t, beatAt(1), centerText(`Courtside <span class="amber">GM</span>`, 500, 200), { y: 600 });
  h += slide(t, beatAt(4), centerText("Draft legends. Bid blind. Win the series.", 730, 46, sub), 0, 30);
  return h;
});
// 2. Title: the mode, and the hole you start in.
scene(ib(4), D1, (t) => {
  let h = slide(t, ib(4), centerText("Game mode · Deficit", 150, 48, "letter-spacing:.32em;color:#fbbf24"), 0, -20);
  h += pop(t, ib(4) + 2 * P, centerText("Start in<br>a hole", 230, 250), { y: 460 });
  const tiles = [
    ["You start with", "$10", "#f87171"],
    ["They start with", "$25", "#fafafa"],
    ["Roster", "5 players", "#fafafa"],
    ["Series", "Best of 7", "#fafafa"],
  ];
  const TW = 380,
    GAP = 30,
    X0 = (1920 - (4 * TW + 3 * GAP)) / 2;
  tiles.forEach(([k, v, col], i) => {
    const tb = ib(2) + i * 2 * P;
    const x = X0 + i * (TW + GAP);
    h += pop(
      t,
      tb,
      `<div class="tile abs" style="left:${x}px;top:760px;width:${TW}px;height:170px;text-align:center;padding:24px 20px"><div class="h barlow">${k}</div><div class="n barlow" style="font-size:64px;margin-top:14px;white-space:nowrap;color:${col}">${v}</div></div>`,
      { x: x + TW / 2, y: 845 },
    );
  });
  const swell = 1 + 0.06 * easeOut((t - ib(1)) / BAR) * (t > ib(1) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});

// From here: both courts side by side, every pick lands on one side or the other.
const LX = 400,
  RX = 1000,
  CY = 480,
  CW = 520;
function sides(
  t,
  you,
  them,
  youPulse = {},
  themPulse = {},
  { youBudget, themBudget, youDrop = null, themDrop = null },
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
  return h;
}
const roundTag = (t, tb, s) => pop(t, tb, chip(s, 96, 64, 30), { x: 200, y: 90 });
const bidLine = (t, tb, you, cpu, kind) => sideBids(t, tb, you, cpu, kind, LX + CW / 2, RX + CW / 2, 340, 84);

// 3. The first hook: the hole, then they start spending.
t = D1;
next(8, (t, t0, b) => {
  let h = hit(t, b(0));
  h += pop(
    t,
    b(0),
    centerText(`<span style="color:#f87171">$10</span> <span style="color:#525252">vs</span> $25`, 250, 300),
    {
      y: 400,
      from: 1.6,
      dur: 0.16,
    },
  );
  h += slide(t, b(3), centerText("You start $15 short.", 640, 100), 0, 30);
  h += slide(t, b(5), centerText("Same five spots. Same players. Less money.", 790, 46, sub), 0, 20);
  return h;
});

// The draft. Each round: name, kind, your bid, their bid, beats, extra line.
const ROUNDS = [
  ["Sam Jones", "lost", "$2", "$4", 8],
  ["Jerry West", "lost", "$2", "$5", 8],
  ["James Worthy", "steal", "$1", "Pass", 8],
  ["Patrick Ewing", "lost", "$1", "$2", 8],
  ["Karl Malone", "lost", "$2", "$10", 12],
  ["Wes Unseld", "tie", "$1", "$1", 4],
  ["Shaquille O'Neal", "won", "$4", "$3", 12],
  ["Dirk Nowitzki", "won", "$2", "$0", 8],
  ["Billy Cunningham", "steal", "$1", "Pass", 4],
  ["George Gervin", "tie", "$2", "$2", 4],
  ["Wes Unseld", "steal", "$2", "Pass", 4],
];
const PACE = { 12: [4, 8], 8: [4, 6], 4: [2, 2] };
const LINES = {
  "Karl Malone": ["They spend $10 on one player.", 8],
  "Shaquille O'Neal": ["Shaq. For four dollars.", 8],
};
let youNow = {},
  themNow = {},
  youCash = 10,
  themCash = 25;
ROUNDS.forEach(([name, kind, yb, cb, beats], i) => {
  const youBefore = { ...youNow },
    themBefore = { ...themNow },
    youCash0 = youCash,
    themCash0 = themCash;
  const youWin = kind === "won" || kind === "steal",
    themWin = kind === "lost";
  const yPaid = youWin ? Number(yb.slice(1)) : 0,
    tPaid = themWin ? Number(cb.slice(1)) : 0;
  const ySlot = youWin ? slotOf(USER_FINAL, name) : null,
    tSlot = themWin ? slotOf(CPU_FINAL, name) : null;
  if (ySlot) youNow = { ...youNow, [ySlot]: USER_FINAL[ySlot] };
  if (tSlot) themNow = { ...themNow, [tSlot]: CPU_FINAL[tSlot] };
  youCash -= yPaid;
  themCash -= tPaid;
  const youAfter = { ...youNow },
    themAfter = { ...themNow },
    youCash1 = youCash,
    themCash1 = themCash;
  // Shaq is the round the trailer turns on: a beat to look at him first.
  const [rv, ld] = PACE[beats];
  next(beats, (t, t0, b) => {
    const landed = t >= b(ld);
    const p = pulseAt(t, b(ld));
    let h = roundTag(t, b(0), `Round ${i + 1}`);
    h += sides(
      t,
      landed ? youAfter : youBefore,
      landed ? themAfter : themBefore,
      ySlot ? { [ySlot]: p } : {},
      tSlot ? { [tSlot]: p } : {},
      {
        youBudget: landed ? youCash1 : youCash0,
        themBudget: landed ? themCash1 : themCash0,
        youDrop: yPaid ? { amt: yPaid, at: b(ld) } : null,
        themDrop: tPaid ? { amt: tPaid, at: b(ld) } : null,
      },
    );
    h += whip(t, b(0), playerCard(name, 510, 90, 900), 1400, beats === 4 ? 0.16 : 0.22);
    h += bidLine(t, b(rv), yb, cb, kind);
    const [lab, col] = STAMP[kind];
    h += stamp(t, b(rv), lab, col, 1540, 110, 90, i % 2 ? 7 : -7);
    if (name === "Shaquille O'Neal") h += hit(t, b(rv));
    else if (kind === "steal" || name === "Karl Malone") h += hit(t, b(rv), 0.7);
    const line = LINES[name];
    if (line) h += slide(t, b(line[1]), centerText(line[0], 960, 52, "color:#fafafa"), 0, 20);
    return h;
  });
  // After Karl Malone: the money, side by side. They've spent nearly all of it; you've barely started.
  if (name === "Karl Malone") {
    const [you, them, y$, t$] = [{ ...youNow }, { ...themNow }, youCash, themCash]; // the board as it stands now
    next(12, (t, t0, b) => {
      let h = sides(t, you, them, {}, {}, { youBudget: y$, themBudget: t$ });
      h += pop(t, b(0), centerText("They've spent $21.", 150, 120, "color:#f87171"), { y: 200 });
      h += pop(t, b(4), centerText(`You've spent <span class="amber">$1</span>.`, 290, 120), { y: 340 });
      h += slide(t, b(8), centerText("Now they're the ones who are short.", 960, 52), 0, 20);
      return h;
    });
  }
});
// Their last spot: nobody bid on Gervin, so he's theirs for free.
next(4, (t, t0, b) => {
  const them = t >= b(1) ? CPU_FINAL : themNow;
  let h = sides(t, youNow, them, {}, { SF: pulseAt(t, b(1)) }, { youBudget: youCash, themBudget: themCash });
  h += pop(t, b(0), centerText("Gervin: free to them.", 150, 110), { y: 200 });
  h += stamp(t, b(1), "Free", "#34d399", RX + 76 * (CW / 500), CY + 192 * (CW / 500), 34, 8);
  return h;
});

// Roster full, then both courts at full size: each spot lights up and the power counts up.
const BIG = { L: 70, R: 990, Y: 190, W: 860 };
function bigCourts(t, pul, { power = null, header = "", headerTb = null } = {}) {
  const gl = glowAt(t);
  let h = court(USER_FINAL, BIG.L, BIG.Y, BIG.W, { glow: gl, pulses: pul });
  h += court(CPU_FINAL, BIG.R, BIG.Y, BIG.W, { glow: gl, pulses: pul, side: "them" });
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
next((BD - t) / P, (t, t0, b) => {
  if (t < b(6)) {
    let h = sides(t, USER_FINAL, CPU_FINAL, {}, {}, { youBudget: 0, themBudget: themCash });
    h += stamp(t, b(0), "Roster full", "#fbbf24", 960, 220, 110, -5);
    return h;
  }
  const order = ["PG", "SG", "SF", "PF", "C"];
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, b(8 + i * 2))));
  const u = clamp((t - b(8)) / (10 * P));
  const fmt = (v) => v.toFixed(1);
  const power = t < b(8) ? null : t < b(18) ? [fmt(91.0 * easeOut(u)), fmt(92.6 * easeOut(u))] : POWER;
  let h = pop(t, b(6), bigCourts(t, pul, { power, header: t >= b(18) ? "Still the underdog" : "", headerTb: b(18) }), {
    from: 0.55,
    dur: 0.22,
  });
  h += slide(t, b(22), centerText("No guards. Out of position. Doesn't matter.", 980, 44, sub), 0, 16);
  return h;
});

// 4. The breakdown: the series starts badly. A result every bar.
const seriesTiles = (t, upTo, at) => {
  let h = "",
    w = 0,
    l = 0;
  GAMES.slice(0, upTo).forEach(([a, b2], i) => {
    const tb = at(i);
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
  return { h, w, l };
};
scene(BD, D3, (t) => {
  const bt = (n) => BD + n * P;
  let h = pop(t, bt(0), centerText("The series", 80, 150), { y: 150 });
  h += slide(t, bt(2), centerText("Best of seven", 230, 50, "color:#a3a3a3;letter-spacing:.2em"), 0, 20);
  const r = seriesTiles(t, 4, (i) => bt(4 + i * 4));
  h += r.h;
  if (t >= bt(4)) {
    h += `<div class="abs barlow" style="left:0;width:1920px;top:720px;text-align:center;font-size:170px"><span class="amber">${r.w}</span> – ${r.l}</div>`;
    h += centerText("You · Them", 900, 40, "color:#a3a3a3;letter-spacing:.2em");
  }
  // Down 1-3: everything else fades, and the build pushes into the drop.
  if (t >= bt(20)) {
    const build = clamp((t - bt(20)) / (8 * P));
    h = `<div class="abs" style="inset:0;opacity:${0.25 - 0.1 * build}">${h}</div>`;
    h += pop(t, bt(20), centerText(`Down <span style="color:#f87171">1–3</span>`, 300, 280), {
      y: 440,
      from: 1.5,
      dur: 0.18,
    });
    h += slide(t, bt(24), centerText("One more loss and it's over.", 640, 60, "color:#d4d4d4"), 0, 20);
    h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.06 * build})">${h}</div>`;
  }
  return h;
});

// 5. The drop: three straight.
scene(D3, OUT, (t) => {
  const bt = (n) => D3 + n * P;
  let h = "";
  const fin = bt(28); // the series is won
  if (t < fin) {
    h += centerText("The series", 80, 150);
    const r = seriesTiles(t, 7, (i) => (i < 4 ? -1 : bt((i - 4) * 8)));
    h += r.h;
    h += `<div class="abs barlow" style="left:0;width:1920px;top:720px;text-align:center;font-size:170px"><span class="amber">${r.w}</span> – ${r.l}</div>`;
    h += centerText("You · Them", 900, 40, "color:#a3a3a3;letter-spacing:.2em");
    h += hit(t, bt(0)) + hit(t, bt(8), 0.8);
    // Game 7 takes the stage.
    const g7 = bt(16);
    if (t >= g7) {
      h = `<div class="abs" style="inset:0;opacity:.18">${h}</div>`;
      h += pop(t, g7, centerText("Game 7", 170, 120, "color:#fbbf24;letter-spacing:.2em"), { y: 230 });
      h += hit(t, g7 + 4 * P);
      h += pop(t, g7 + 4 * P, centerText(`<span class="amber">140</span> – 136`, 330, 330), {
        y: 480,
        from: 1.6,
        dur: 0.16,
      });
    }
  } else if (t < bt(48)) {
    h += hit(t, fin) + hit(t, fin + 4 * P, 0.7);
    h += pop(t, fin, centerText("You win<br>the series", 140, 250), { y: 380, from: 1.7, dur: 0.16 });
    h += stamp(t, fin + 4 * P, "4–3", "#fbbf24", 960, 720, 200, -6);
    h += slide(t, fin + 8 * P, centerText("From $15 short. From 1–3 down.", 900, 64), 0, 20);
    let c = "";
    for (let i = 0; i < 90; i++) {
      const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
      const dt = t - fin;
      const x = r(1) * 1920 + Math.sin(dt * 3 + i) * 30;
      const y = -60 + r(2) * -400 + dt * (380 + r(3) * 260);
      const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
      c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
    }
    h = c + h;
  } else {
    const tb = bt(48);
    h += slide(t, tb, centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
    h += pop(t, tb + 2 * P, centerText("Went down swinging", 240, 170), { y: 330 });
    const tiles = [
      ["Series", "4–3", "Down 1–3 after four", true],
      ["Steal", "Shaq", "97 OVR · $4", false],
      ["They spent", "$25", "You spent $10", false],
    ];
    tiles.forEach(([k, v, d, a], i) => {
      const x = 330 + i * 430;
      h += pop(
        t,
        tb + (6 + i * 3) * P,
        `<div class="tile abs" style="left:${x}px;top:520px;width:400px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}">${v}</div><div class="d">${d}</div></div>`,
        { x: x + 200, y: 640 },
      );
    });
  }
  return h;
});

// 6. Outro: the end card.
scene(OUT, END, (t) => {
  let h = pop(
    t,
    OUT,
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, OUT + 2 * P, centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, OUT + 5 * P, centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(t, OUT + 7 * P, centerText("Deficit · 30+ game modes · every era", 730, 40, sub), 0, 20);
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
window.SECTIONS = [0, D1, V1, H2, V2, BD, D3, OUT, END];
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
