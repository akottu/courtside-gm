// Deficit Short (1080x1920, 60s) on NEFFEX "Go Down Swinging": the trailer's track from just before its second
// hook (the 2:00 version from 0:40.07). You start with $10 against their $25; they spend, you wait, Shaq for $4,
// down 1-3, win in 7. The game: video/games/deficit-nba75 (played on the engine).
const W = 1080,
  H = 1920;
const P = 0.4352; // one beat; beat k falls at S0 + k * P
const S0 = 0.869; // beat 0: the second hook's first downbeat
const bt = (k) => S0 + k * P;
const V = bt(32), // the verse
  LAST = bt(64), // the last pick
  BD = bt(68), // the quiet breakdown: lineups, then the bad start
  D3 = bt(96), // the final hook: the comeback
  END = 60.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor((t - S0) / P + 1e-6);
function energy(t) {
  if (t < S0) return 0.6;
  if (t < V) return 1.1;
  if (t < BD) return 0.85;
  if (t < D3) return 0.35;
  return 1.2;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - bt(k);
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
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
const GAMES = [
  [131, 139],
  [132, 135],
  [133, 132],
  [135, 139],
  [133, 129],
  [138, 135],
  [140, 136],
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
  { youBudget, themBudget, bids = null, tb = Infinity, kind = null, youDrop = null, themDrop = null },
) {
  let h = team(you, false, youPulse);
  h += bidRow(t, { who: "them", y: THEM_Y, budget: themBudget, bid: bids && bids[1], tb, kind, drop: themDrop });
  h += bidRow(t, { who: "you", y: YOU_Y, budget: youBudget, bid: bids && bids[0], tb, kind, drop: youDrop });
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

// The draft log along the top: one jersey per round, yours in gold, theirs in red, ties in grey.
const LOG = [
  ["Sam Jones", "lost"],
  ["Jerry West", "lost"],
  ["James Worthy", "steal"],
  ["Patrick Ewing", "lost"],
  ["Karl Malone", "lost"],
  ["Wes Unseld", "tie"],
  ["Shaquille O'Neal", "won"],
  ["Dirk Nowitzki", "won"],
  ["Billy Cunningham", "steal"],
  ["George Gervin", "tie"],
  ["Wes Unseld", "steal"],
];
const LOGC = { won: "#fbbf24", steal: "#34d399", lost: "#f87171", tie: "#737373" };
// n entries shown; the newest pops in at tb.
function draftLog(t, n, tb = -1) {
  let h = centerText("Draft log", LOG_Y - 40, 28, "color:#737373;letter-spacing:.24em");
  const step = 92,
    x0 = (W - LOG.length * step) / 2 + 6;
  LOG.forEach(([name, kind], i) => {
    const x = x0 + i * step;
    if (i >= n) {
      h += `<div class="abs" style="left:${x}px;top:${LOG_Y}px;width:80px;height:92px;border-radius:14px;border:3px dashed #4a4a4a;background:rgba(255,255,255,.03)"></div>`;
      return;
    }
    const p = i === n - 1 && tb >= 0 ? (popAt(t, tb, 0.16) ?? 0) : 1;
    const s = 1.6 - 0.6 * p;
    h += `<div class="abs" style="left:${x}px;top:${LOG_Y}px;width:80px;height:92px;border-radius:14px;background:#111;border:3px solid ${LOGC[kind]};display:flex;align-items:center;justify-content:center;transform:translateY(${-14 * ripple(i)}px) scale(${s});opacity:${clamp(p * 2)};box-shadow:0 0 18px -4px ${LOGC[kind]}">${jersey(name, 60)}</div>`;
  });
  return h;
}

// 0. The opening half bar: the mode, and the two budgets.
scene(0, S0, (t) => {
  let h = centerText("Deficit · blind bids", LOG_Y, 44, "color:#a3a3a3;letter-spacing:.08em");
  h += board(t, {}, {}, { youBudget: 10, themBudget: 25 });
  h += centerText("Start<br>in a hole", CARD_Y + 10, 140);
  return h;
});
// 1. The drop: the gap.
cur = S0;
next(8, (t, b) => {
  let h = hit(t, b(0)) + centerText("Deficit · blind bids", LOG_Y, 44, "color:#a3a3a3;letter-spacing:.08em");
  h += board(t, {}, {}, { youBudget: 10, themBudget: 25 });
  h += centerText("Start<br>in a hole", CARD_Y + 10, 140);
  h += pop(t, b(0), centerText(`<span style="color:#f87171">$10</span>`, 1040, 300), { y: 1190, from: 1.7, dur: 0.16 });
  h += pop(t, b(2), centerText(`vs <span style="color:#fafafa">$25</span>`, 1340, 160, "color:#737373"), { y: 1420 });
  h += slide(t, b(4), say(t, b(4), "You start $15 short.", 64), 0, 0);
  return h;
});

// 2. The draft, fast. Each round: name, kind, your bid, their bid, beats.
const ROUNDS = [
  ["Sam Jones", "lost", "$2", "$4", 4],
  ["Jerry West", "lost", "$2", "$5", 4],
  ["James Worthy", "steal", "$1", "Pass", 4],
  ["Patrick Ewing", "lost", "$1", "$2", 4],
  ["Karl Malone", "lost", "$2", "$10", 8],
  null, // the money, side by side
  ["Wes Unseld", "tie", "$1", "$1", 4],
  ["Shaquille O'Neal", "won", "$4", "$3", 8],
  ["Dirk Nowitzki", "won", "$2", "$0", 4],
  ["Billy Cunningham", "steal", "$1", "Pass", 4],
  ["George Gervin", "tie", "$2", "$2", 4],
  ["Wes Unseld", "steal", "$2", "Pass", 4],
];
let youNow = {},
  youCash = 10,
  themCash = 25,
  logN = 0;
ROUNDS.forEach((r) => {
  if (!r) {
    const [you, y$, t$, n] = [{ ...youNow }, youCash, themCash, logN];
    next(8, (t, b) => {
      let h = board(t, you, {}, { youBudget: y$, themBudget: t$ });
      h += draftLog(t, n);
      h += pop(t, b(0), centerText(`They've spent<br><span style="color:#f87171">$21</span>`, CARD_Y - 10, 120), {
        y: CARD_Y + 100,
      });
      h += pop(t, b(4), say(t, b(4), `You've spent <span class="amber">$1</span>.`, 72), { y: TXT_Y + 30 });
      return h;
    });
    return;
  }
  const [name, kind, yb, cb, beats] = r;
  const youBefore = { ...youNow },
    y0$ = youCash,
    t0$ = themCash,
    n = logN;
  const youWin = kind === "won" || kind === "steal";
  const yPaid = youWin ? Number(yb.slice(1)) : 0,
    tPaid = kind === "lost" ? Number(cb.slice(1)) : 0;
  const slot = youWin ? slotOf(USER_FINAL, name) : null;
  if (slot) youNow = { ...youNow, [slot]: USER_FINAL[slot] };
  youCash -= yPaid;
  themCash -= tPaid;
  logN++;
  const youAfter = { ...youNow },
    y1$ = youCash,
    t1$ = themCash,
    last = logN === LOG.length;
  const [rv, ld] = beats === 8 ? [3, 5] : [2, 2];
  next(beats, (t, b) => {
    const landed = t >= b(ld);
    let h = board(t, landed ? youAfter : youBefore, slot ? { [slot]: pulseAt(t, b(ld)) } : {}, {
      youBudget: landed ? y1$ : y0$,
      themBudget: landed ? t1$ : t0$,
      bids: [yb, cb],
      tb: b(rv),
      kind,
      youDrop: yPaid ? { amt: yPaid, at: b(ld) } : null,
      themDrop: tPaid ? { amt: tPaid, at: b(ld) } : null,
    });
    h += card(t, b(0), name, beats === 4);
    h += draftLog(t, t >= b(rv) ? n + 1 : n, t >= b(rv) ? b(rv) : -1);
    const [lab, col] = STAMP[kind];
    const word = name === "Shaquille O'Neal" ? "Shaq · $4" : name === "Karl Malone" ? "$10 on one player" : lab;
    h += stamp(t, b(rv), word, col, W / 2, TXT_Y + 34, word.length > 6 ? 60 : 84, kind === "lost" ? 3 : -3);
    if (name === "Shaquille O'Neal") h += hit(t, b(rv));
    else if (kind === "steal" || name === "Karl Malone") h += hit(t, b(rv), 0.7);
    if (last) h += stamp(t, b(3), "Roster full", "#fbbf24", W / 2, 1640, 90, -5);
    return h;
  });
});

// 3. The breakdown: the lineups (them on top, you on the bottom), then a bad start to the series.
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
    const y = 660 + i * 136;
    h += `<div class="abs barlow" style="left:70px;top:${y}px;width:940px;height:122px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${s});opacity:${clamp(p * 2)};display:flex;align-items:center;padding:0 34px;gap:20px">
      <span style="font-size:48px;color:#a3a3a3;width:230px;letter-spacing:.08em">Game ${i + 1}</span>
      <span style="font-size:96px;flex:1;text-align:center"><span style="color:${win ? "#fbbf24" : "#737373"}">${a}</span> <span style="color:#525252">–</span> <span style="color:${win ? "#737373" : "#fca5a5"}">${c}</span></span>
      <span style="font-size:76px;width:70px;text-align:right;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</span></div>`;
  });
  h += `<div class="abs barlow" style="left:0;width:${W}px;top:400px;text-align:center;font-size:170px;line-height:1"><span style="color:#a3a3a3;font-size:72px;letter-spacing:.08em;vertical-align:middle">You</span>&nbsp;&nbsp;<span class="amber">${w}</span> – ${l}&nbsp;&nbsp;<span style="color:#a3a3a3;font-size:72px;letter-spacing:.08em;vertical-align:middle">Them</span></div>`;
  return h;
};
scene(BD, D3, (t) => {
  const tb = (n) => BD + n * P;
  if (t < tb(12)) {
    const order = ["PG", "SG", "SF", "PF", "C"];
    const pul = {};
    order.forEach((k, i) => (pul[k] = pulseAt(t, tb(2 + i))));
    const u = clamp((t - tb(2)) / (6 * P));
    const f = (v) => v.toFixed(1);
    const pw = t < tb(2) ? ["", ""] : t < tb(8) ? [f(91.0 * easeOut(u)), f(92.6 * easeOut(u))] : ["91.0", "92.6"];
    let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(t < tb(8) ? "Lineups locked" : "Still the underdog", "position:relative;letter-spacing:.2em;color:#fbbf24", 44)}</div>`;
    h += pop(t, tb(0), team(USER_FINAL, false, pul), { y: 1400, from: 0.85 });
    h += pop(t, tb(1), team(CPU_FINAL, true, pul), { y: 480, from: 0.85 });
    h += tab(`<span style="color:#a3a3a3">Them</span> ${pw[1] || "–"}`, "left:90px;top:840px", 74);
    h += tab(
      `<span style="color:#a3a3a3">You</span> <span class="amber">${pw[0] || "–"}</span>`,
      "left:90px;top:985px",
      74,
    );
    return h;
  }
  let h = pop(t, tb(12), centerText("The series", 200, 170), { y: 280 });
  h += seriesRows(t, 4, (i) => tb(13 + i * 2));
  if (t >= tb(21)) {
    const build = clamp((t - tb(21)) / (7 * P));
    h = `<div class="abs" style="inset:0;opacity:${0.22 - 0.08 * build}">${h}</div>`;
    h += pop(t, tb(21), centerText(`Down<br><span style="color:#f87171">1–3</span>`, 560, 260), {
      y: 800,
      from: 1.5,
      dur: 0.18,
    });
    h += slide(t, tb(24), centerText("One more loss<br>and it's over.", 1120, 80, "color:#d4d4d4"), 0, 20);
    h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.06 * build})">${h}</div>`;
  }
  return h;
});

// 4. The final hook: three straight, then the end card.
scene(D3, END, (t) => {
  const b = (n) => D3 + n * P;
  let h = "";
  const fin = b(16);
  if (t < fin) {
    h += centerText("The series", 200, 170);
    h += seriesRows(t, 7, (i) => (i < 4 ? -1 : b((i - 4) * 4)));
    h += hit(t, b(0)) + hit(t, b(4), 0.8);
    const g7 = b(8);
    if (t >= g7) {
      h = `<div class="abs" style="inset:0;opacity:.16">${h}</div>`;
      h += pop(t, g7, centerText("Game 7", 520, 150, "color:#fbbf24;letter-spacing:.2em"), { y: 590 });
      h += hit(t, g7 + 2 * P);
      h += pop(t, g7 + 2 * P, centerText(`<span class="amber">140</span><br>136`, 720, 360), {
        y: 1050,
        from: 1.6,
        dur: 0.16,
      });
    }
  } else if (t < b(26)) {
    h += hit(t, fin) + hit(t, fin + 2 * P, 0.7);
    h += pop(t, fin, centerText("You win<br>the series", 460, 200), { y: 660, from: 1.7, dur: 0.16 });
    h += stamp(t, fin + 2 * P, "4–3", "#fbbf24", W / 2, 1060, 240, -6);
    h += slide(t, fin + 4 * P, centerText("From $15 short.<br>From 1–3 down.", 1280, 80), 0, 20);
    let c = "";
    const dt = t - fin;
    for (let i = 0; i < 70 && dt >= 0; i++) {
      const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
      const x = r(1) * W + Math.sin(dt * 3 + i) * 30;
      const y = -60 + r(2) * -500 + dt * (480 + r(3) * 300);
      const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
      c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
    }
    h = c + h;
  } else {
    const t0 = b(26);
    h += pop(
      t,
      t0,
      `<div class="abs" style="left:400px;top:330px"><img src="../../shared/assets/icon.svg" style="width:280px;height:280px;border-radius:60px;box-shadow:0 30px 120px rgba(245,158,11,.4)"></div>`,
      { y: 470 },
    );
    h += pop(t, t0 + 2 * P, centerText(`Courtside<br><span class="amber">GM</span>`, 680, 240), { y: 900 });
    h += slide(t, t0 + 4 * P, centerText("Play free", 1150, 100, "color:#fbbf24"), 0, 20);
    h += slide(t, t0 + 4 * P, centerText("courtsidegm.com", 1265, 100), 0, 20);
    h += slide(
      t,
      t0 + 6 * P,
      centerText(
        "Deficit · 30+ game modes",
        1410,
        52,
        "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600",
      ),
      0,
      20,
    );
  }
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
  if (t >= S0 && t < BD) {
    drawCourt(base, 0, 1000);
    drawCourt(lit, 1000, 2000);
  } else if (t >= BD && t < BD + 12 * P) drawCourt(0.5 + 0.3 * kick * E);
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
window.SECTIONS = [0, V, BD, D3, END];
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
