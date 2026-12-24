// Sunk Cost trailer (2:00) on NEFFEX "No Turning Back": bars 28-44 of the original cut out (one cut on a bar
// line), the rest sped up 1.021x (122.5 BPM). seek(t) draws the frame at t.
// The game: $50 each, and every bid is spent, won or lost (NBA 75 pool, All-Star CPU, played on the engine,
// seed trailer-sunk-cost-nba-75-11). You go hard on three and win them all; they lose bid after bid and burn
// $31 on players they never get, then fill up for free once you're full. Up 2-0, tied 2-2, you win in 6.
// The rule: every new event starts on beat 1 of a bar (barAt(n)); what follows from it (the winner lighting
// up, a player landing, money leaving) can land later in that bar, usually beat 3 (barAt(n) + 2 * P).
const P = 0.4897; // one beat
const BAR = 4 * P;
const barAt = (n) => 0.0235 + n * BAR; // bar 0's first beat; the song's bars fall every 4 beats from here
const beatAt = (k) => barAt(0) + k * P;
const on3 = (n) => barAt(n) + 2 * P; // beat 3 of bar n
// Sections, each on a bar line: the drop, the full beat, the loud verse, the break (no hats), the build, the
// final, the last hit.
const DROP = barAt(8),
  FULL = barAt(12),
  LOUD = barAt(28),
  BRK = barAt(36),
  BUILD = barAt(40),
  FINAL = barAt(44),
  LAST = barAt(60),
  END = 120.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor((t - beatAt(0)) / P + 1e-6);
function energy(t) {
  if (t < DROP) return 0.35;
  if (t < FULL) return 0.8;
  if (t < LOUD) return 1.0;
  if (t < BRK) return 1.05;
  if (t < BUILD) return 0.35;
  if (t < FINAL) return 0.7;
  if (t < LAST) return 1.2;
  return 0.3;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatAt(k);
  const kick = Math.exp(-since / 0.11);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick, barKick: bar ? Math.exp(-since / 0.18) : 0, barNo: Math.floor(k / 4) };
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
  [138, 133],
  [138, 136],
  [128, 141],
  [139, 141],
  [148, 142],
  [141, 138],
];
// Where everyone ends up (the final lineups); each player lands in his spot as he's won.
const USER_FINAL = {
  PG: { name: "John Havlicek", bid: 5, adj: "−2" },
  SG: { name: "Dennis Rodman", bid: 2, adj: "−2" },
  SF: { name: "LeBron James", bid: 15 },
  PF: { name: "Shaquille O'Neal", bid: 11, adj: "−2" },
  C: { name: "Hakeem Olajuwon", bid: 13 },
};
const CPU_FINAL = {
  PG: { name: "Earl Monroe", bid: 0 },
  SG: { name: "Dwyane Wade", bid: 0 },
  SF: { name: "George Gervin", bid: 12 },
  PF: { name: "Carmelo Anthony", bid: 0 },
  C: { name: "Karl Malone", bid: 0 },
};
const FREE = ["SG", "C", "PF", "PG"]; // the order their free players land once you're full: Wade, Malone, Melo, Monroe
const slotOf = (final, name) => Object.keys(final).find((k) => final[k].name === name);
const POWER = ["94.4", "92.6"];
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Both pass", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};

// ── Scenes, bar by bar ─────────────────────────────────────────────
const scenes = [];
// bars [n0, n1): draws with bn(k) = the first beat of the k-th bar of the scene.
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

// 1. Cold open, bars 0-3 (the quiet intro): the game from the first frame, no logo (it's on the end card).
// Bars 0-1: the LeBron round, the card at once, the bids on beat 2, their lost $11 burning on beat 3; bar 1
// says so. Bars 2-3: every bid they lost, a beat each, and the total.
const wordmark = (t) =>
  `<div class="abs barlow" style="right:60px;top:1000px;font-size:40px;opacity:.85">Courtside <span class="amber">GM</span></div>`;
bars(0, 2, (t, bn, b3) => {
  let h = wordmark(t);
  h += whip(t, 0.02, playerCard("LeBron James", 510, 90, 900), 1400, 0.18);
  h += bidLine(t, bn(0) + P, "$15", "$11", "won");
  h += stamp(t, bn(0) + P, "Won", "#fbbf24", 1540, 110, 90, 7);
  h += hit(t, b3(0), 0.6);
  h += pop(t, b3(0), centerText(`They lost the bid.`, 560, 110), { y: 610 });
  h += pop(t, bn(1), centerText(`They still pay <span style="color:${BURN}">$11</span>.`, 700, 130), {
    y: 760,
    from: 1.5,
    dur: 0.16,
  });
  return h;
});
bars(2, 4, (t, bn, b3) => {
  let h = wordmark(t);
  const lost = [
    ["LeBron", 11],
    ["Hakeem", 9],
    ["Shaq", 9],
    ["Havlicek", 2],
  ];
  lost.forEach(([n, v], i) => {
    const x = 180 + i * 400;
    h += pop(
      t,
      bn(0) + i * P,
      `<div class="tile abs" style="left:${x}px;top:200px;width:360px;text-align:center"><div class="h barlow">Lost bid · ${n}</div><div class="n barlow" style="color:${BURN}">−$${v}</div><div class="d">Paid anyway</div></div>`,
      { x: x + 180, y: 300, from: 1.5, dur: 0.16 },
    );
  });
  h += hit(t, bn(1), 0.6);
  h += pop(t, bn(1), centerText(`<span style="color:${BURN}">$31</span> burned. Zero players.`, 600, 130), {
    y: 660,
    from: 1.5,
    dur: 0.16,
  });
  h += slide(t, b3(1), centerText("Can you spend smarter?", 800, 60, "color:#d4d4d4"), 0, 20);
  return h;
});
// 2. Title, bars 4-7: bar 4 the mode, bar 5 the rule, bars 6 and 7 two tiles each; swelling into the drop.
bars(4, 8, (t, bn) => {
  // Bar 4 the label, bar 5 the name, bars 6 and 7 two tiles each (beat 1 and beat 3); swelling into the drop.
  const h = modeTitleCard(
    t,
    10,
    "Sunk Cost",
    [
      ["Budget", "$50", "#fbbf24"],
      ["Lost bids", "Still paid", "#fb923c"],
      ["Ties", "Refunded"],
      ["Pool", "NBA 75"],
    ],
    { label: bn(0), name: bn(1), tiles: (i) => bn(2 + (i >> 1)) + (i & 1) * 2 * P },
  );
  const swell = 1 + 0.06 * easeOut((t - bn(3)) / BAR) * (t > bn(3) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});

// 3. The drop (bar 8): the rule, hard.
bars(8, 9, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(`Win or lose,<br><span style="color:${BURN}">you pay.</span>`, 200, 230), {
    y: 400,
    from: 1.6,
    dur: 0.16,
  });
  h += slide(t, b3(0), centerText("Pick your fights.", 720, 100), 0, 30);
  return h;
});

// Both courts side by side; every pick lands on one side or the other. Under each budget, what that side
// has burned on bids it lost.
const LX = 400,
  RX = 1000,
  CY = 480,
  CW = 520;
function sides(t, you, them, youPulse = {}, themPulse = {}, m) {
  const gl = glowAt(t);
  let h = court(you, LX, CY, CW, { glow: gl, pulses: youPulse });
  h += court(them, RX, CY, CW, { glow: gl, pulses: themPulse, side: "them" });
  const purse = (x, label, cash, spend, burn, burned, amber) =>
    text(label, x, 520, 56, "color:#a3a3a3;letter-spacing:.12em") +
    text(
      `<span class="${amber ? "amber" : ""}" style="position:relative">$${cash}${spendFloat(t, spend)}${burnFloat(t, burn)}</span>`,
      x,
      580,
      120,
    ) +
    text("left", x + 4, 694, 40, "color:#8a8a8a;letter-spacing:.14em") +
    (burned ? burnedLine(t, x + 4, 760, burned, burn) : "");
  h += purse(120, "You", m.youCash, m.youSpend, m.youBurn, m.youBurned, true);
  h += purse(1580, "Them", m.themCash, m.themSpend, m.themBurn, m.themBurned, false);
  return h;
}
// "$29 burned" under a budget; it swells and glows when it goes up.
function burnedLine(t, x, y, burned, burn, size = 44) {
  const pu = burn && burn.amt ? pulseAt(t, burn.at) : 0;
  return `<div class="abs barlow" style="left:${x}px;top:${y}px;font-size:${size}px;line-height:.92;color:${BURN};letter-spacing:.06em;transform-origin:0 50%;transform:scale(${1 + 0.35 * pu});text-shadow:0 0 ${30 * pu}px ${BURN}">$${burned} burned</div>`;
}
const roundTag = (t, tb, s) => pop(t, tb, chip(s, 96, 64, 30), { x: 200, y: 90 });
const bidLine = (t, tb, you, cpu, kind) => sideBids(t, tb, you, cpu, kind, LX + CW / 2, RX + CW / 2, 340, 84);

// The draft, bars 9-21. Each round: name, kind, your bid, their bid, bars (2: the card on bar 1, the bids on
// bar 2; 1: card and bids together), and a line that follows the bids. In Sunk Cost both sides pay their bid.
const ROUNDS = [
  ["LeBron James", "won", 15, 11, 2, "They lose $11 and get nothing."],
  ["Carmelo Anthony", "tie", 0, 0, 1],
  ["Hakeem Olajuwon", "won", 13, 9, 2],
  ["Shaquille O'Neal", "won", 11, 9, 2],
  "money", // bar 16: what they've burned
  ["George Gervin", "lost", 4, 12, 2, "You lose one. It still costs you $4."],
  ["John Havlicek", "won", 5, 2, 2],
  ["Dennis Rodman", "steal", 2, 0, 1, "last"],
];
const bidStr = (v) => (v === 0 ? "Pass" : `$${v}`);
let youNow = {},
  themNow = {},
  M = { youCash: 50, themCash: 50, youBurned: 0, themBurned: 0 },
  bar = 9,
  roundNo = 0;
for (const r of ROUNDS) {
  if (r === "money") {
    const [you, them, m] = [{ ...youNow }, { ...themNow }, { ...M }];
    bars(bar, bar + 1, (t, bn, b3) => {
      let h = sides(t, you, them, {}, {}, m);
      h += pop(t, bn(0), centerText(`They've burned <span style="color:${BURN}">$${m.themBurned}</span>.`, 150, 120), {
        y: 200,
      });
      h += pop(t, b3(0), centerText("They have zero players.", 290, 90, "color:#d4d4d4"), { y: 330 });
      return h;
    });
    bar += 1;
    continue;
  }
  const [name, kind, yb, cb, len, line] = r;
  roundNo++;
  const youBefore = { ...youNow },
    themBefore = { ...themNow },
    m0 = { ...M };
  const youWin = kind === "won" || kind === "steal",
    themWin = kind === "lost";
  const ySlot = youWin ? slotOf(USER_FINAL, name) : null,
    tSlot = themWin ? slotOf(CPU_FINAL, name) : null;
  if (ySlot) youNow = { ...youNow, [ySlot]: USER_FINAL[ySlot] };
  if (tSlot) themNow = { ...themNow, [tSlot]: CPU_FINAL[tSlot] };
  M.youCash -= yb;
  M.themCash -= cb;
  if (!youWin) M.youBurned += yb;
  if (!themWin) M.themBurned += cb;
  const youAfter = { ...youNow },
    themAfter = { ...themNow },
    m1 = { ...M },
    no = roundNo,
    last = line === "last";
  bars(bar, bar + len, (t, bn, b3) => {
    const rv = bn(len - 1); // the bids, on beat 1 of the round's last bar
    const ld = b3(len - 1); // the player lands, and the money leaves, on beat 3 of it
    const landed = t >= ld;
    const p = pulseAt(t, ld);
    let h = roundTag(t, bn(0), `Round ${no}`);
    const pay = (amt, won) => (amt ? { amt, at: ld, won } : null);
    h += sides(
      t,
      landed ? youAfter : youBefore,
      landed ? themAfter : themBefore,
      ySlot ? { [ySlot]: p } : {},
      tSlot ? { [tSlot]: p } : {},
      {
        ...(landed ? m1 : m0),
        youSpend: youWin ? pay(yb) : null,
        youBurn: youWin ? null : pay(yb),
        themSpend: themWin ? pay(cb) : null,
        themBurn: themWin ? null : pay(cb),
      },
    );
    h += whip(t, bn(0), playerCard(name, 510, 90, 900), 1400, len === 1 ? 0.16 : 0.22);
    h += bidLine(t, rv, bidStr(yb), bidStr(cb), kind);
    const [lab, col] = STAMP[kind];
    h += stamp(t, rv, lab, col, 1540, 110, kind === "tie" ? 70 : 90, no % 2 ? 7 : -7);
    if (name === "LeBron James" || name === "Hakeem Olajuwon") h += hit(t, rv, 0.8);
    else if (name === "Shaquille O'Neal") h += hit(t, rv);
    else if (kind === "steal") h += hit(t, rv, 0.6);
    if (line && !last) h += slide(t, ld, centerText(line, 960, 52, "color:#fafafa"), 0, 20);
    if (last) h += stamp(t, ld, "Roster full", "#fbbf24", 960, 1030, 64, -4);
    return h;
  });
  bar += len;
}
// bar is 22 here. Bars 22-23: you're full, so the players left go to them for free, two a bar.
{
  const you = { ...youNow },
    m = { ...M };
  bars(22, 24, (t, bn, b3) => {
    const at = [bn(0), b3(0), bn(1), b3(1)];
    const them = { ...themNow };
    const pul = {};
    FREE.forEach((pos, i) => {
      if (t >= at[i]) them[pos] = CPU_FINAL[pos];
      pul[pos] = pulseAt(t, at[i]);
    });
    let h = sides(t, you, them, {}, pul, m);
    h += pop(t, bn(0), centerText("You're full. Theirs fills up free.", 150, 90), { y: 200 });
    FREE.forEach((pos, i) => {
      const [sx, sy] = SLOT_XY[pos];
      h += `<div class="abs" style="inset:0;opacity:${1 - clamp((t - at[i] - 0.7) / 0.3)}">${stamp(t, at[i], "Free", "#34d399", RX + sx * (CW / 500), CY + sy * (CW / 500) - 62, 34, i % 2 ? -8 : 8)}</div>`; // shows, then clears off the jersey
    });
    h += slide(t, bn(1), centerText("Dwyane Wade and Karl Malone, for $0.", 290, 56, "color:#d4d4d4"), 0, 16);
    return h;
  });
}

// 4. Bars 24-25: the bill.
bars(24, 26, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText(`They burned <span style="color:${BURN}">$31</span>`, 200, 200), {
    y: 300,
    from: 1.6,
    dur: 0.16,
  });
  h += hit(t, bn(0), 0.7);
  h += slide(t, b3(0), centerText("on four players they didn't get.", 430, 64, "color:#d4d4d4"), 0, 20);
  h += pop(t, bn(1), centerText(`You burned <span class="amber">$4</span>.`, 640, 130), { y: 700 });
  h += slide(t, b3(1), centerText("You went hard three times, and won all three.", 820, 48, sub), 0, 16);
  return h;
});

// Both courts at full size.
const BIG = { L: 70, R: 990, Y: 190, W: 860 };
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
// 5. Bars 26-27: the lineups, the power counting up over bar 26; bar 27 the verdict.
bars(26, 28, (t, bn, b3) => {
  const order = ["PG", "SG", "SF", "PF", "C"];
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + (i * 3 * P) / 4)));
  const u = clamp((t - bn(0)) / BAR);
  const fmt = (v) => v.toFixed(1);
  const power = t < bn(1) ? [fmt(94.4 * easeOut(u)), fmt(92.6 * easeOut(u))] : POWER;
  let h = pop(t, bn(0), bigCourts(t, pul, { power, header: t >= bn(1) ? "Paid in full" : "", headerTb: bn(1) }), {
    from: 0.55,
    dur: 0.22,
  });
  h += slide(
    t,
    b3(1),
    centerText("$46 on your five. $12 on theirs. Their other four were free.", 1024, 40, sub),
    0,
    16,
  );
  return h;
});

// 6. The series, the loud verse (bars 28-35): a game a bar, then where it stands.
const seriesTiles = (t, upTo, at) => {
  let h = "",
    w = 0,
    l = 0;
  GAMES.slice(0, upTo).forEach(([a, b2], i) => {
    const tb = at(i);
    if (t < tb) return;
    const win = a > b2;
    win ? w++ : l++;
    const x = 225 + i * 250;
    const p = popAt(t, tb, 0.16);
    const s = 1.6 - 0.6 * p;
    h += `<div class="abs" style="left:${x}px;top:330px;width:220px;height:330px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${s});opacity:${clamp(p * 2)};text-align:center">
      <div class="barlow" style="font-size:34px;color:#a3a3a3;margin-top:18px;letter-spacing:.1em">Game ${i + 1}</div>
      <div class="barlow" style="font-size:96px;color:${win ? "#fbbf24" : "#737373"};margin-top:6px">${a}</div>
      <div class="barlow" style="font-size:96px;color:${win ? "#737373" : "#fca5a5"}">${b2}</div>
      <div class="barlow" style="font-size:44px;margin-top:4px;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</div></div>`;
  });
  return { h, w, l };
};
const score = (w, l) =>
  `<div class="abs barlow" style="left:0;width:1920px;top:720px;text-align:center;font-size:170px"><span class="amber">${w}</span> – ${l}</div>` +
  centerText("You · Them", 900, 40, "color:#a3a3a3;letter-spacing:.2em");
// Where the series stands, over the dimmed games: a big line on beat 1, a small one on beat 3.
const standing = (t, tb, big, small, h) => {
  const fade = clamp((t - tb) / BAR);
  let o = `<div class="abs" style="inset:0;opacity:${0.25 - 0.08 * fade}">${h}</div>`;
  o += pop(t, tb, centerText(big, 300, 260), { y: 430, from: 1.5, dur: 0.18 });
  o += slide(t, tb + 2 * P, centerText(small, 620, 60, "color:#d4d4d4"), 0, 20);
  return o;
};
// Bars 28-29 games 1 and 2, bar 30 up 2-0; bars 32-33 games 3 and 4, bar 34 tied.
const GAME_BAR = [28, 29, 32, 33];
bars(28, 36, (t, bn) => {
  let h = pop(t, bn(0), centerText("The series", 80, 150), { y: 150 });
  const r = seriesTiles(t, 4, (i) => barAt(GAME_BAR[i]));
  h += r.h + score(r.w, r.l);
  h += hit(t, bn(0), 0.6);
  if (t >= bn(2) && t < bn(4)) return standing(t, bn(2), `Up <span class="amber">2–0</span>`, "Money well spent?", h);
  if (t >= bn(6))
    return standing(t, bn(6), `Tied <span style="color:#f87171">2–2</span>`, "Their free guys came to play.", h);
  return h;
});
// 7. The break (bars 36-39, no hats): the stakes, quiet.
bars(36, 40, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText("Best of three", 300, 200), { y: 400 });
  h += slide(t, b3(0), centerText("for everything you spent.", 520, 70, "color:#d4d4d4"), 0, 20);
  h += pop(t, bn(2), centerText(`<span class="amber">$0</span> left`, 700, 120, "color:#a3a3a3"), { y: 760 });
  h += slide(t, b3(2), centerText("No turning back.", 860, 56, sub), 0, 16);
  return `<div class="abs" style="inset:0;transform:scale(${1 + 0.03 * clamp((t - bn(0)) / (4 * BAR))})">${h}</div>`;
});
// 8. The build (bars 40-43): game 5 on bar 40, Game 6 on 42, swelling into the final.
bars(40, 44, (t, bn, b3) => {
  let h = centerText("The series", 80, 150);
  const r = seriesTiles(t, 5, (i) => (i < 4 ? -1 : bn(0)));
  h += r.h + score(r.w, r.l);
  h += hit(t, bn(0), 0.7);
  if (t >= bn(2)) {
    const build = clamp((t - bn(2)) / (2 * BAR));
    h = `<div class="abs" style="inset:0;opacity:${0.2 - 0.06 * build}">${h}</div>`;
    h += pop(t, bn(2), centerText("Game 6", 300, 200, "color:#fbbf24;letter-spacing:.2em"), { y: 400 });
    h += slide(t, b3(2), centerText("Win it, and it all pays off.", 560, 60, "color:#d4d4d4"), 0, 20);
    h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.07 * build})">${h}</div>`;
  }
  return h;
});
// 9. The final (bar 44): Game 6's score; bar 45 the series; bars 46-47 the line.
bars(44, 45, (t, bn) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("Game 6", 170, 120, "color:#fbbf24;letter-spacing:.2em"), { y: 230 });
  h += pop(t, bn(0), centerText(`<span class="amber">141</span> – 138`, 330, 330), { y: 480, from: 1.6, dur: 0.16 });
  return h;
});
bars(45, 48, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("You win<br>the series", 140, 250), { y: 380, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), "4–2", "#fbbf24", 960, 720, 200, -6) + hit(t, b3(0), 0.6);
  h += slide(t, bn(1), centerText("All $50 spent. Worth every dollar.", 900, 64), 0, 20);
  return confetti(t, bn(0)) + h;
});
// 10. The recap (bars 48-54): the title, then a tile a bar.
bars(48, 55, (t, bn, b3) => {
  let h = slide(t, bn(0), centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, b3(0), centerText("Pick your fights", 240, 170), { y: 330 });
  const tiles = [
    ["Series", "4–2", "From 2–2", true, "#fbbf24"],
    ["They burned", "$31", "On four bids they lost", false, BURN],
    ["You burned", "$4", "One lost bid", false, "#fafafa"],
    ["Big three", "$39", "LeBron · Hakeem · Shaq", false, "#fafafa"],
  ];
  const TW = 400,
    X0 = (1920 - (4 * TW + 3 * 30)) / 2;
  tiles.forEach(([k, v, d, a, col], i) => {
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
// 11. Outro (bar 55 on): the end card, a piece a bar.
bars(55, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, b3(0), centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, bn(1), centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(t, bn(2), centerText("Sunk Cost · 30+ game modes · every era", 730, 40, sub), 0, 20);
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
window.SECTIONS = [0, DROP, barAt(16), LOUD, BRK, FINAL, barAt(55), END];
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
