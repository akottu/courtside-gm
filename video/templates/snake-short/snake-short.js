// Snake Draft Short (1080x1920, 60s) on NEFFEX "Free Me" (152 BPM): its own edit of the trailer's track, the
// first hook (16 bars), the second pre-hook (8) and the last hook, cut on bar lines. No money: they take Bird
// first, you answer with Jordan and Willis Reed, they take Magic and Anthony Davis; you win in 7.
// The game: video/games/snake-nba75 (played on the engine).
// The rule: every new event starts on beat 1 of a bar (barAt(k)); what follows from it lands later in that
// bar, usually beat 3 (on3(k)).
const W = 1080,
  H = 1920;
const P = 0.39995 / 1.0135; // one beat
const BAR = 4 * P;
const barAt = (k) => k * BAR;
const bt = (k) => k * P;
const on3 = (k) => barAt(k) + 2 * P;
const BRK = barAt(13), // the draft ends: the teams on the whole court
  BUILD = barAt(15),
  PRE = barAt(16), // the second pre-hook
  FINAL = barAt(24), // the last hook: Game 7, the win
  END = 60.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor(t / P + 1e-6);
function energy(t) {
  if (t < BAR) return 0.5 + 0.5 * clamp(t / BAR);
  if (t < PRE) return 1.15;
  if (t < FINAL) return 0.8;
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
const GAMES = [
  [142, 138],
  [125, 141],
  [129, 140],
  [142, 141],
  [142, 139],
  [136, 143],
  [139, 134],
];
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
const PICKS = [
  ["them", "Larry Bird", "Bird first"],
  ["you", "Michael Jordan", "You: Jordan"],
  ["you", "Willis Reed"],
  ["them", "Magic Johnson", "Magic"],
  ["them", "Anthony Davis"],
  ["you", "Wes Unseld"],
  ["you", "Clyde Drexler"],
  ["them", "Dave Bing"],
  ["them", "Sam Jones"],
  ["you", "Dave DeBusschere"],
];
const slotOf = (final, name) => Object.keys(final).find((k) => final[k].name === name);
const SIDE_COL = { you: "#fbbf24", them: "#f87171" };
const STARTERS = ["PG", "SG", "SF", "PF", "C"];

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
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

// Layout, top to bottom: the order, their five, the board, a line, your five on the bottom half of the court.
const FT = 19,
  CX0 = 65,
  TOP = 67,
  BOT = 1853;
const LIFT = 70;
const SPOT = { PF: [15.5, 12.6], C: [34.5, 12.6], SF: [8, 27.6], SG: [42, 27.6], PG: [25, 37.4] };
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

const TW_ = 318,
  TH_ = 120,
  TG_ = 14,
  BX_ = (W - (3 * TW_ + 2 * TG_)) / 2,
  BY_ = 304;
function boardTile(name, x, y, { taken = null, at = Infinity, t = 0, show = 1 } = {}) {
  const p = PL[name];
  const live = taken && t >= at;
  const pu = live ? pulseAt(t, at) : 0;
  const dim = live ? clamp((t - at - 2 * P) / 0.3) : 0;
  const col = taken ? SIDE_COL[taken] : p.color;
  const s = (1 + 0.12 * pu) * show;
  const last = p.name.split(" ").slice(-1)[0];
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${TW_}px;height:${TH_}px;box-sizing:border-box;border-radius:20px;background:#111;border:3px solid ${live ? col : p.color + "88"};box-shadow:0 0 ${live ? 20 + 40 * pu : 14}px -4px ${live ? col : p.color + "88"};transform:scale(${s});opacity:${(1 - 0.72 * dim) * clamp(show * 1.4)};display:flex;align-items:center;gap:10px;padding:0 14px">
    ${jersey(name, 62)}
    <div style="flex:1;min-width:0"><div style="font-family:Geist;font-weight:700;font-size:${last.length > 9 ? 19 : last.length > 7 ? 23 : 28}px;color:#fafafa;white-space:nowrap">${last}</div><div style="font-family:Geist;font-size:17px;color:#a3a3a3;white-space:nowrap;overflow:hidden">${p.pos.slice(0, 2).join("/")} · ${p.year}</div></div>
    <div style="line-height:1">${ratingNum(p, 50)}</div>
    ${live ? `<span class="barlow" style="position:absolute;right:10px;top:-15px;font-size:22px;padding:2px 10px 0;border-radius:8px;background:${col};color:#0a0a0a;letter-spacing:.08em">${taken === "you" ? "You" : "Them"}</span>` : ""}
  </div>`;
}
function boardView(t, takenUpTo, { at = null, showFrom = null } = {}) {
  const who = {};
  PICKS.forEach(([side, name], i) => {
    if (i < takenUpTo) who[name] = { side, at: at ? at(i) : -1 };
  });
  return BOARD.map((name, i) => {
    const x = BX_ + (i % 3) * (TW_ + TG_),
      y = BY_ + Math.floor(i / 3) * (TH_ + TG_);
    const show = showFrom === null ? 1 : (popAt(t, showFrom + Math.floor(i / 3) * P, 0.2) ?? 0);
    const w = who[name];
    return boardTile(name, x, y, { taken: w ? w.side : null, at: w ? w.at : Infinity, t, show });
  }).join("");
}
function orderStrip(t, cur = -1, upTo = 10) {
  const W0 = 100,
    x0 = (W - 10 * W0) / 2;
  let h = "";
  PICKS.forEach(([side], i) => {
    const on = i < upTo || i === cur;
    const isCur = i === cur;
    const col = SIDE_COL[side];
    h += `<div class="abs barlow" style="left:${x0 + i * W0 + 5}px;top:40px;width:${W0 - 10}px;height:62px;box-sizing:border-box;border-radius:14px;border:3px solid ${on ? col : "#3f3f3f"};background:${isCur ? col : "rgba(10,10,10,.9)"};color:${isCur ? "#0a0a0a" : on ? col : "#525252"};display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;transform:scale(${1 + (isCur ? 0.08 * BEAT.kick : 0)})">
      <span style="font-size:15px;opacity:.8">${i + 1}</span><span style="font-size:23px">${side === "you" ? "You" : "Them"}</span></div>`;
  });
  return h;
}
// Their five, small, under the order: a chip a spot.
function theirFive(t, slots, pulses = {}) {
  let h = text("Them", 40, 140, 36, "color:#f87171;letter-spacing:.12em");
  STARTERS.forEach((k, i) => (h += benchChip(k, slots[k], 190 + i * 176, 122, 150, pulses[k] ?? 0)));
  return h;
}
const say = (t, tb, s, col = "#d4d4d4", size = 64) => slide(t, tb, centerText(s, 858, size, `color:${col}`), 0, 16);

// Bar 0: the mode and the board (the hook's first bar; the music rises in over it).
bars(0, 1, (t, bn, b3) => {
  let h = hit(t, bn(0)) + orderStrip(t, -1, 0) + theirFive(t, {});
  h += team({}, false);
  h += boardView(t, 0, { showFrom: bn(0) });
  h += pop(t, b3(0), centerText(`Snake Draft · <span class="amber">no money</span>`, 858, 60), { y: 880 });
  return h;
});
// Bar 1: the flip.
bars(1, 2, (t, bn, b3) => {
  let h = orderStrip(t, -1, 0) + theirFive(t, {}) + team({}, false) + boardView(t, 0);
  h += pop(t, bn(0), centerText("Coin flip", 858, 56, "color:#a3a3a3;letter-spacing:.2em"), { y: 880 });
  h += stamp(t, b3(0), "They pick first", "#f87171", W / 2, 1180, 90, -4);
  return h;
});
// Bars 2-11: a pick a bar; the tile lights on beat 1, the player lands on beat 3.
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
  bars(2 + i, 3 + i, (t, bn, b3) => {
    const landed = t >= b3(0);
    const pu = { [slot]: pulseAt(t, b3(0)) };
    let h = orderStrip(t, i, i);
    h += theirFive(t, landed ? them1 : them0, side === "them" ? pu : {});
    h += team(landed ? you1 : you0, false, side === "you" ? pu : {});
    h += boardView(t, i + 1, { at: (j) => (j === i ? bn(0) : -9) });
    const p = PL[name];
    h += say(t, bn(0), line ?? `${p.name} · ${p.rating}`, SIDE_COL[side], line ? 72 : 56);
    if (name === "Larry Bird" || name === "Michael Jordan") h += hit(t, bn(0));
    else h += hit(t, bn(0), 0.4);
    if (last) h += stamp(t, b3(0) + P, "Rosters full", "#fbbf24", W / 2, 1720, 90, -4);
    return h;
  });
});
// Bar 12: two left over. Bars 13-14: the teams.
bars(12, 13, (t, bn, b3) => {
  let h = orderStrip(t, -1, 10) + theirFive(t, CPU_FINAL) + team(USER_FINAL, false) + boardView(t, 10);
  h += say(t, bn(0), "Two left over", "#a3a3a3", 64);
  h += slide(t, b3(0), centerText("Cousy and Arizin sit out.", 1700, 48, "color:#a3a3a3"), 0, 16);
  return h;
});
bars(13, 15, (t, bn, b3) => {
  const pul = {};
  STARTERS.forEach((s, i) => (pul[s] = pulseAt(t, bn(0) + (i * 3 * P) / 4)));
  const u = clamp((t - bn(0)) / BAR);
  const f = (v) => v.toFixed(1);
  const pw = t < bn(1) ? [f(93.6 * easeOut(u)), f(96.0 * easeOut(u))] : ["93.6", "96.0"];
  let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(t < bn(1) ? "Lineups locked" : "The underdog", "position:relative;letter-spacing:.2em;color:#fbbf24", 44)}</div>`;
  h += pop(t, bn(0), team(USER_FINAL, false, pul), { y: 1400, from: 0.85 });
  h += pop(t, bn(0), team(CPU_FINAL, true, pul), { y: 480, from: 0.85 });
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
// The series: a game a bar from 15 (through the second pre-hook from 16), 3-3 on 21, Game 7 building on 22-23.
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
bars(15, 24, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText("The series", 200, 170), { y: 280 });
  h += seriesRows(t, 6, (i) => bn(i));
  if (t >= bn(6) && t < bn(7)) h += stamp(t, bn(6), "Tied 3–3", "#f87171", W / 2, 1560, 120, -5);
  if (t >= bn(7)) {
    const build = clamp((t - bn(7)) / (2 * BAR));
    h = `<div class="abs" style="inset:0;opacity:${0.2 - 0.06 * build}">${h}</div>`;
    h += pop(t, bn(7), centerText("Game 7", 640, 200, "color:#fbbf24;letter-spacing:.2em"), { y: 740 });
    h += slide(t, b3(7), centerText("Bird. Magic. Jordan.<br>One game.", 900, 80, "color:#d4d4d4"), 0, 20);
    h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.06 * build})">${h}</div>`;
  }
  return h;
});
// The last hook (bar 24): Game 7; the series (25); the end card (29).
bars(24, 25, (t, bn) => {
  let h = `<div class="abs" style="inset:0;opacity:.16">${centerText("The series", 200, 170) + seriesRows(t, 6, () => -1)}</div>`;
  h += hit(t, bn(0));
  h += pop(t, bn(0), centerText("Game 7", 520, 150, "color:#fbbf24;letter-spacing:.2em"), { y: 590 });
  h += pop(t, bn(0) + 0.05, centerText(`<span class="amber">139</span><br>134`, 720, 360), {
    y: 1050,
    from: 1.6,
    dur: 0.16,
  });
  return h;
});
bars(25, 29, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("You win<br>the series", 460, 200), { y: 660, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), "4–3", "#fbbf24", W / 2, 1060, 240, -6) + hit(t, b3(0), 0.6);
  h += slide(t, bn(2), centerText("Bird went first.<br>Jordan won it.", 1280, 80), 0, 20);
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
bars(29, null, (t, bn, b3) => {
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
      "Snake Draft · 30+ game modes",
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
window.SECTIONS = [0, barAt(6), BRK, barAt(19), FINAL, END];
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
