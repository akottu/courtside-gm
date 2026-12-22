// Courtside GM Short: Mystery (1080x1920, ~50s) on NEFFEX - Anxiety's Short cut (anxiety-short.wav: one bar of
// build-up, the heavy drop, the bass-free break, the final drop). The game is the Mystery trailer's.
const W = 1080,
  H = 1920;
const P = 2 * 0.280391; // one beat of the groove (half of Anxiety's 214 BPM); beat k falls at k * P (k = 0 is the drop)
const bt = (k) => k * P;
const B2 = bt(32), // the break: lineups
  D3 = bt(48), // the final drop: the series
  OUT = bt(80), // the end card
  END = 48.18;
const PRE = bt(4); // the video opens one bar before the drop, on the build-up: timeline t = video time - PRE

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor(t / P + 1e-6);
function energy(t) {
  if (t < 0) return 0.3 + 0.5 * clamp((t + PRE) / PRE);
  if (t < B2) return 1.15;
  if (t < D3) return 0.35;
  if (t < OUT) return 1.2;
  return 0.4;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - bt(k);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick: Math.exp(-since / 0.09), barKick: bar ? Math.exp(-since / 0.14) : 0, barNo: Math.floor(k / 4) };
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
const LINE = { won: "#fbbf24", lost: "#f87171", steal: "#34d399", tie: "#d4d4d4" };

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
// the half-court line at 960). You take the top half; in the lineups shot they take the bottom half.
const FT = 19,
  CX0 = 65,
  TOP = 67,
  BOT = 1853,
  HALF = 960;
const SPOT = { PF: [15.5, 12.6], C: [34.5, 12.6], SF: [8, 27.6], SG: [42, 27.6], PG: [25, 37.4] }; // feet from the left sideline, from the baseline
const spotXY = (pos, top = true) => [CX0 + SPOT[pos][0] * FT, top ? TOP + SPOT[pos][1] * FT : BOT - SPOT[pos][1] * FT];
function team(slots, top = true, pulses = {}, k = 1.75) {
  return Object.keys(SPOT)
    .map((pos) => {
      const [x, y] = spotXY(pos, top);
      const [cx, cy] = SLOT_XY[pos];
      return `<div class="abs" style="left:${x}px;top:${y}px;transform:scale(${k});transform-origin:0 0"><div class="abs" style="left:${-cx}px;top:${-cy}px">${token(pos, slots[pos], pulses[pos] ?? 0)}</div></div>`;
    })
    .join("");
}
const tab = (inner, pos, size) =>
  `<div class="abs barlow" style="${pos};font-size:${size}px;line-height:1;background:rgba(7,7,7,.92);padding:10px 22px 4px;border-radius:16px;box-shadow:0 0 0 2px rgba(251,191,36,.18)">${inner}</div>`;
// During the draft: your five on the top half, both budgets just above the half-court line.
function sides(t, you, them, youPulse = {}, themPulse = {}, { youBudget = 14, themBudget = 25 } = {}) {
  let h = team(you, true, youPulse);
  h += tab(
    `<span style="color:#a3a3a3">You</span> <span class="amber">$${youBudget}</span>`,
    "left:90px;top:840px",
    74,
  );
  h += tab(`<span style="color:#a3a3a3">Them</span> $${themBudget}`, "right:90px;top:840px", 74);
  return h;
}
const CARD_Y = 1000;
const card = (t, tb, name, quick = false) =>
  pop(t, tb, playerCard(name, 40, CARD_Y, 1000), {
    y: CARD_Y + 120,
    from: quick ? 1.15 : 0.7,
    dur: quick ? 0.12 : 0.18,
  });
const bidLine = (t, tb, you, them, kind) =>
  pop(
    t,
    tb,
    centerText(
      `<span style="color:#a3a3a3;font-size:64px">You</span> ${you} <span style="color:#525252;font-size:64px">vs</span> ${them} <span style="color:#a3a3a3;font-size:64px">Them</span>`,
      CARD_Y + 300,
      130,
      `color:${LINE[kind]}`,
    ),
    { y: CARD_Y + 360, from: 1.4, dur: 0.14 },
  );
const label = (s) => centerText(s, 170, 50, "letter-spacing:.22em;color:#fbbf24");

// The draft log: one jersey per round, yours in gold, theirs in red; their last four came free.
const LOG = [
  ["LeBron James", "steal"],
  ["Moses Malone", "won"],
  ["Lenny Wilkens", "won"],
  ["Jason Kidd", "lost"],
  ["Hal Greer", "won"],
  ["Bill Russell", "won"],
  ["Earl Monroe", "lost"],
  ["Julius Erving", "lost"],
  ["John Havlicek", "lost"],
  ["Karl Malone", "lost"],
];
const LOGC = { won: "#fbbf24", steal: "#34d399", lost: "#f87171" };
function draftLog(t, n, tb = -1) {
  let h = centerText("Draft log", 1450, 36, "color:#737373;letter-spacing:.24em");
  const step = 100,
    x0 = (W - LOG.length * step) / 2 + 10;
  LOG.forEach(([name, kind], i) => {
    const x = x0 + i * step;
    if (i >= n)
      return (h += `<div class="abs" style="left:${x}px;top:1500px;width:84px;height:100px;border-radius:14px;border:3px dashed #4a4a4a;background:rgba(255,255,255,.03)"></div>`);
    const p = i === n - 1 && tb >= 0 ? (popAt(t, tb, 0.16) ?? 0) : 1;
    h += `<div class="abs" style="left:${x}px;top:1500px;width:84px;height:100px;border-radius:14px;background:#111;border:3px solid ${LOGC[kind]};display:flex;align-items:center;justify-content:center;transform:scale(${1.6 - 0.6 * p});opacity:${clamp(p * 2)};box-shadow:0 0 18px -4px ${LOGC[kind]}">${jersey(name, 64)}</div>`;
  });
  return h;
}
const MC = [40, CARD_Y, 1000]; // where the card sits
const HB = [80, CARD_Y + 190]; // where hint price tags pop: over the card's lower left

// 0. The build-up: a hidden card. Would you bid blind?
scene(-PRE, 0, (t) => {
  const u = clamp((t + PRE) / PRE);
  let h = sides(t, {}, {}, {}, {}, { youBudget: 25, themBudget: 25 });
  h += `<div class="abs" style="inset:0;transform-origin:540px 1150px;transform:scale(${1 + 0.03 * u * u})">${mysteryCard("LeBron James", {}, ...MC)}</div>`;
  h += centerText("Would you bid<br>on a mystery?", 1300, 100, "color:#fbbf24");
  h += hintBuy(t, -PRE * 0.45, "Tier −$2", ...HB);
  return h;
});
// 1. The draft (the heavy drop).
const ROUNDS = [
  // start, name, hints [[beat, label, fact]], bid beat, you, them, kind, flip beat, [side, slot], [you $, them $]
  [0, "LeBron James", [[-1, "", "tier"]], 1, "$1", "Pass", "steal", 3, ["you", "SF"], [22, 23]],
  [
    7,
    "Moses Malone",
    [
      [7.5, "Tier −$2", "tier"],
      [8.25, "Rating −$3", "rating"],
    ],
    9,
    "$12",
    "$5",
    "won",
    11,
    ["you", "C"],
    [5, 21],
  ],
  [14, "Lenny Wilkens", [], 14.5, "$1", "Pass", "won", 15.5, ["you", "PG"], [4, 21]],
  [16, "Jason Kidd", [], 16.5, "$1", "$2", "lost", 17.5, ["them", "PG"], [3, 19]],
  [18, "Hal Greer", [], 18.5, "$1", "$0", "won", 19.5, ["you", "SG"], [2, 17]],
  [20, "Bill Russell", [], 22, "$2", "$1", "won", 24, ["you", "PF"], [0, 17]],
];
next(32, (t, b) => {
  let you = {},
    them = {},
    yb = 23,
    tb = 25,
    pulse = null,
    logN = 0,
    logAt = -1,
    r = ROUNDS[0];
  ROUNDS.forEach((x, i) => {
    if (t >= b(x[0])) r = x;
    if (t >= b(x[7] + 0.5)) {
      const [side, slot] = x[8];
      if (side === "you") you = { ...you, [slot]: USER_FINAL[slot] };
      else them = { ...them, [slot]: CPU_FINAL[slot] };
      [yb, tb] = x[9];
      pulse = { side, slot, at: b(x[7] + 0.5) };
      logN = i + 1;
      logAt = b(x[7] + 0.5);
    }
  });
  const [s, name, hints, bidB, yv, tv, kind, flip] = r;
  for (const [hb, label] of hints)
    if (label && t >= b(hb) && t < b(flip + 0.5)) yb -= Number(label.match(/\$(\d+)/)[1]);
  const known = {};
  for (const [hb, , fact] of hints) if (t >= b(hb)) known[fact] = true;
  const pp = pulse ? pulseAt(t, pulse.at) : 0;
  let h = sides(
    t,
    you,
    them,
    pulse && pulse.side === "you" ? { [pulse.slot]: pp } : {},
    {},
    { youBudget: yb, themBudget: tb },
  );
  if (t < b(28)) {
    h += flipCard(
      t,
      b(flip),
      name,
      known,
      ...MC,
      hints.length ? pulseAt(t, b(Math.max(0, hints[hints.length - 1][0]))) : 0,
    );
    for (const [hb, label] of hints) if (label) h += hintBuy(t, b(hb), label, ...HB);
    if (s === 0 && t < b(bidB))
      h += pop(t, b(0), centerText(`<span style="color:#e879f9">Galaxy</span> tier`, CARD_Y + 300, 120), {
        y: CARD_Y + 360,
        from: 1.5,
        dur: 0.14,
      });
    if (s === 7 && t >= b(8.25) && t < b(bidB))
      h += pop(t, b(8.25), centerText(`Rating <span style="color:#d8b4fe">98</span>`, CARD_Y + 300, 120), {
        y: CARD_Y + 360,
        from: 1.5,
        dur: 0.14,
      });
    if (s === 20 && t < b(bidB))
      h += pop(t, b(20), centerText("Last $2. No hints.", CARD_Y + 300, 110), {
        y: CARD_Y + 360,
        from: 1.4,
        dur: 0.14,
      });
    if (t >= b(bidB)) h += bidLine(t, b(bidB), yv, tv, kind);
    const [lab, col] = STAMP[kind];
    h += stamp(t, b(bidB), lab, col, 900, CARD_Y + 8, 88, kind === "lost" ? 7 : -7);
  } else {
    h += pop(
      t,
      b(28),
      centerText('Roster full.<br><span style="color:#d4d4d4">Their last four: free.</span>', CARD_Y + 60, 130),
      { y: CARD_Y + 200 },
    );
    logN = 10;
    logAt = b(28);
  }
  h += draftLog(t, logN, logAt);
  return h;
});
// 2. The break: one court, two teams; the power counts up.
const BWK = 1.75;
scene(B2, D3, (t) => {
  const tb = (n) => B2 + n * P;
  const order = ["PG", "SG", "SF", "PF", "C"];
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, tb(2 + i))));
  const u = clamp((t - tb(2)) / (6 * P));
  const f = (v) => v.toFixed(1);
  const pw = t < tb(2) ? ["–", "–"] : t < tb(8) ? [f(95.0 * easeOut(u)), f(92.6 * easeOut(u))] : ["95.0", "92.6"];
  let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(t < tb(8) ? "Lineups locked" : "Best of seven · Simulated", "position:relative;letter-spacing:.2em;color:#fbbf24", 44)}</div>`;
  h += pop(t, tb(0), team(USER_FINAL, true, pul), { y: 480, from: 0.85 });
  h += pop(t, tb(1), team(CPU_FINAL, false, pul), { y: 1400, from: 0.85 });
  h += tab(`<span style="color:#a3a3a3">You</span> <span class="amber">${pw[0]}</span>`, "left:90px;top:840px", 74);
  h += tab(`<span style="color:#a3a3a3">Them</span> ${pw[1]}`, "left:90px;top:985px", 74);
  return h;
});
// 3. The final drop: the series (a game every two beats), Game 7 by one, the win.
scene(D3, OUT, (t) => {
  const b = (n) => D3 + n * P;
  let h = "";
  if (t < b(16)) {
    h += pop(t, b(0), centerText("The series", 200, 170), { y: 280 });
    let w = 0,
      l = 0;
    GAMES.forEach(([a, c], i) => {
      const tb = b(1 + i * 2);
      if (t < tb) return;
      const win = a > c;
      win ? w++ : l++;
      const p = popAt(t, tb, 0.16);
      const y = 660 + i * 136;
      h += `<div class="abs barlow" style="left:70px;top:${y}px;width:940px;height:122px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${1.5 - 0.5 * p});opacity:${clamp(p * 2)};display:flex;align-items:center;padding:0 34px;gap:20px">
        <span style="font-size:48px;color:#a3a3a3;width:230px;letter-spacing:.08em">Game ${i + 1}</span>
        <span style="font-size:96px;flex:1;text-align:center"><span style="color:${win ? "#fbbf24" : "#737373"}">${a}</span> <span style="color:#525252">–</span> <span style="color:${win ? "#737373" : "#fca5a5"}">${c}</span></span>
        <span style="font-size:76px;width:70px;text-align:right;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</span></div>`;
    });
    if (t >= b(1)) {
      const kk = kicks(t).kick;
      h += `<div class="abs barlow" style="left:0;width:${W}px;top:400px;text-align:center;font-size:170px;line-height:1;transform:scale(${1 + 0.05 * kk})"><span style="color:#a3a3a3;font-size:72px;vertical-align:middle">You</span>&nbsp;&nbsp;<span class="amber">${w}</span> – ${l}&nbsp;&nbsp;<span style="color:#a3a3a3;font-size:72px;vertical-align:middle">Them</span></div>`;
    }
    if (t >= b(14)) {
      h = `<div class="abs" style="inset:0;opacity:.16">${h}</div>`;
      h += pop(t, b(14), centerText('Game 7<br><span class="amber">137</span> – 136', 600, 200, "color:#fbbf24"), {
        y: 800,
        from: 1.6,
        dur: 0.16,
      });
      h += slide(t, b(15), centerText("By one point.", 1100, 90), 0, 30);
    }
    return h;
  }
  const tb = b(16);
  h += pop(t, tb, centerText("You win<br>the series", 560, 200), { y: 760, from: 1.7, dur: 0.16 });
  h += stamp(t, tb + 4 * P, "4–3", "#fbbf24", W / 2, 1180, 240, -6);
  h += slide(
    t,
    tb + 8 * P,
    centerText(
      "LeBron for $1. Russell for $2.<br>Bought blind.",
      1360,
      54,
      "color:#d4d4d4;text-transform:none;font-family:Geist;font-weight:600;line-height:1.3",
    ),
    0,
    20,
  );
  let c = "";
  const dt = t - tb;
  for (let i = 0; i < 70 && dt >= 0; i++) {
    const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
    const x = r(1) * W + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -500 + dt * (480 + r(3) * 300);
    const col = ["#fbbf24", "#e879f9", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c + h;
});
// 4. The end card.
scene(OUT, END, (t) => {
  const t0 = OUT;
  let h = pop(
    t,
    t0,
    `<div class="abs" style="left:400px;top:330px"><img src="../../shared/assets/icon.svg" style="width:280px;height:280px;border-radius:60px;box-shadow:0 30px 120px rgba(245,158,11,.4)"></div>`,
    { y: 470 },
  );
  h += pop(t, t0 + P, centerText(`Courtside<br><span class="amber">GM</span>`, 680, 240), { y: 900 });
  h += slide(t, t0 + 2 * P, centerText("Play free", 1150, 100, "color:#fbbf24"), 0, 20);
  h += slide(t, t0 + 2 * P, centerText("courtsidegm.com", 1265, 100), 0, 20);
  h += slide(
    t,
    t0 + 3 * P,
    centerText(
      "30+ game modes<br>160+ player pools",
      1410,
      52,
      "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600;line-height:1.3",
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
  const glow = 0.22 + 0.25 * E * (0.4 * kick + 0.6 * barKick);
  const grd = g.createRadialGradient(580, 1000, 50, 580, 1000, 1000);
  grd.addColorStop(0, `rgba(120,80,10,${glow})`);
  grd.addColorStop(1, "rgba(7,7,7,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 1160, 2000);
  const base = 0.06 + 0.1 * E * barKick + 0.04 * kick * E;
  const lit = 0.55 + 0.35 * clamp(E * (0.4 * kick + 0.6 * barKick));
  if (t >= 0 && t < B2) {
    drawCourt(lit, 0, 1000);
    drawCourt(base, 1000, 2000);
  } else if (t >= B2 && t < D3) drawCourt(0.5 + 0.3 * kick * E);
  else drawCourt(base);
  const k = beatIndex(t);
  for (let i = 0; i < 27; i++) {
    const r = (((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1;
    const hgt = (8 + r * 70) * E * (0.25 + 0.75 * kick);
    g.fillStyle = `rgba(251,191,36,${0.18 + 0.25 * kick * E})`;
    g.fillRect(44 + i * 40.5, 2000 - 40 - hgt, 26, hgt);
  }
}

// ── Seek ───────────────────────────────────────────────────────────
const stage = document.getElementById("stage");
const fade = document.getElementById("fade");
window.seek = function (video) {
  const time = video - PRE;
  drawBg(time);
  const sc = scenes.find((s) => time >= s.t0 && time < s.t1) ?? scenes[scenes.length - 1];
  stage.innerHTML = sc.draw(time);
  const { kick, barKick, barNo } = kicks(time);
  const E = energy(time);
  const s = 1 + E * (0.012 * kick + 0.028 * barKick);
  const rot = E * 0.45 * barKick * (barNo % 2 ? 1 : -1);
  stage.style.transform = `translateY(${-E * 7 * kick}px) rotate(${rot}deg) scale(${s})`;
  bg.style.transform = stage.style.transform;
  fade.style.opacity = time > END - 1.3 ? clamp((time - (END - 1.3)) / 1.2) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
window.SECTIONS = [0, PRE + B2, PRE + D3, PRE + END];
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
