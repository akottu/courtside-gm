// Sunk Cost Short (1080x1920, 60s) on NEFFEX "No Turning Back" (122.5 BPM): the trailer's track from bar 28
// (0:54.87, the loud verse), rising in over the first bar. $50 each, every bid spent, won or lost: you go hard
// three times and win all three, they burn $31 on bids they lose, then fill up free; tied 2-2, you win in 6.
// The game: video/games/sunk-cost-nba75 (played on the engine).
// The rule: every new event starts on beat 1 of a bar (barAt(k)); what follows from it lands later in that
// bar, usually beat 3 (on3(k)). One bar per pick here.
const W = 1080,
  H = 1920;
const P = 0.4897; // one beat
const BAR = 4 * P;
const barAt = (k) => k * BAR; // bar k of the Short (the trailer's bar 28 + k)
const bt = (k) => k * P;
const on3 = (k) => barAt(k) + 2 * P;
const BRK = barAt(8), // the break (no hats): their free fill, the bill, the lineups
  BUILD = barAt(12), // the build: games 1-4
  FINAL = barAt(16), // the final: games 5 and 6, the win
  END = 60.0;

// ── Beat clock ─────────────────────────────────────────────────────
const beatIndex = (t) => Math.floor(t / P + 1e-6);
function energy(t) {
  if (t < BAR) return 0.5 + 0.5 * clamp(t / BAR);
  if (t < BRK) return 1.05;
  if (t < BUILD) return 0.35;
  if (t < FINAL) return 0.7;
  return 1.2;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - bt(k);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick: Math.exp(-since / 0.11), barKick: bar ? Math.exp(-since / 0.18) : 0, barNo: Math.floor(k / 4) };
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
const FREE = ["SG", "C", "PF", "PG"]; // their free players, in the order they land: Wade, Malone, Melo, Monroe
const slotOf = (final, name) => Object.keys(final).find((k) => final[k].name === name);
const BURN = "#fb923c";
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Both pass", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
const GAMES = [
  [138, 133],
  [138, 136],
  [128, 141],
  [139, 141],
  [148, 142],
  [141, 138],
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

// The draft log along the top: one jersey per pick, yours in gold, theirs in red, a pass in grey.
const LOG = [
  ["LeBron James", "won"],
  ["Carmelo Anthony", "tie"],
  ["Hakeem Olajuwon", "won"],
  ["Shaquille O'Neal", "won"],
  ["George Gervin", "lost"],
  ["John Havlicek", "won"],
  ["Dennis Rodman", "steal"],
];
const LOGC = { won: "#fbbf24", steal: "#34d399", lost: "#f87171", tie: "#737373" };
function draftLog(t, n, tb = -1) {
  let h = centerText("Draft log", LOG_Y - 40, 28, "color:#737373;letter-spacing:.24em");
  const step = 120,
    x0 = (W - LOG.length * step) / 2 + 16;
  LOG.forEach(([name, kind], i) => {
    const x = x0 + i * step;
    if (i >= n) {
      h += `<div class="abs" style="left:${x}px;top:${LOG_Y}px;width:88px;height:92px;border-radius:14px;border:3px dashed #4a4a4a;background:rgba(255,255,255,.03)"></div>`;
      return;
    }
    const p = i === n - 1 && tb >= 0 ? (popAt(t, tb, 0.16) ?? 0) : 1;
    const s = 1.6 - 0.6 * p;
    h += `<div class="abs" style="left:${x}px;top:${LOG_Y}px;width:88px;height:92px;border-radius:14px;background:#111;border:3px solid ${LOGC[kind]};display:flex;align-items:center;justify-content:center;transform:translateY(${-14 * ripple(i)}px) scale(${s});opacity:${clamp(p * 2)};box-shadow:0 0 18px -4px ${LOGC[kind]}">${jersey(name, 60)}</div>`;
  });
  return h;
}

// Bar 0: the rule. (The music rises in over this bar.)
bars(0, 1, (t, bn, b3) => {
  let h = hit(t, bn(0)) + centerText("Sunk Cost · blind bids", LOG_Y, 44, "color:#a3a3a3;letter-spacing:.08em");
  h += board(t, {}, {}, { youBudget: 50, themBudget: 50 });
  h += pop(t, bn(0), centerText("Every bid<br>costs", CARD_Y + 10, 140), { y: CARD_Y + 140 });
  h += pop(t, b3(0), centerText(`Win or lose,<br><span style="color:${BURN}">you pay.</span>`, 1100, 150), {
    y: 1250,
    from: 1.6,
    dur: 0.16,
  });
  return h;
});

// Bars 1-7: a pick a bar. The card and the bids come together on beat 1; the player lands and the money
// leaves on beat 3. Both sides pay their bid; the loser's money burns.
const ROUNDS = [
  ["LeBron James", "won", 15, 11, "They burn $11"],
  ["Carmelo Anthony", "tie", 0, 0],
  ["Hakeem Olajuwon", "won", 13, 9, "They burn $9"],
  ["Shaquille O'Neal", "won", 11, 9, "$29 burned"],
  ["George Gervin", "lost", 4, 12, "Lost · still $4"],
  ["John Havlicek", "won", 5, 2],
  ["Dennis Rodman", "steal", 2, 0],
];
const bidStr = (v) => (v === 0 ? "Pass" : `$${v}`);
let youNow = {},
  youCash = 50,
  themCash = 50,
  k = 1;
ROUNDS.forEach(([name, kind, yb, cb, word], i) => {
  const youBefore = { ...youNow },
    y0$ = youCash,
    t0$ = themCash;
  const youWin = kind === "won" || kind === "steal",
    themWin = kind === "lost";
  const slot = youWin ? slotOf(USER_FINAL, name) : null;
  if (slot) youNow = { ...youNow, [slot]: USER_FINAL[slot] };
  youCash -= yb;
  themCash -= cb;
  const youAfter = { ...youNow },
    y1$ = youCash,
    t1$ = themCash,
    last = i === ROUNDS.length - 1;
  bars(k, k + 1, (t, bn, b3) => {
    const rv = bn(0),
      ld = b3(0);
    const landed = t >= ld;
    const pay = (amt) => (amt ? { amt, at: ld } : null);
    let h = board(t, landed ? youAfter : youBefore, slot ? { [slot]: pulseAt(t, ld) } : {}, {
      youBudget: landed ? y1$ : y0$,
      themBudget: landed ? t1$ : t0$,
      bids: [bidStr(yb), bidStr(cb)],
      tb: rv,
      kind,
      youDrop: youWin ? pay(yb) : null,
      youBurn: youWin ? null : pay(yb),
      themDrop: themWin ? pay(cb) : null,
      themBurn: themWin ? null : pay(cb),
    });
    h += card(t, bn(0), name, true);
    h += draftLog(t, i + 1, rv);
    const [lab, col] = STAMP[kind];
    const w = word ?? lab;
    const burnt = word && kind !== "lost";
    h += stamp(t, rv, w, burnt ? BURN : col, W / 2, TXT_Y + 34, w.length > 6 ? 64 : 84, kind === "lost" ? 3 : -3);
    if (name === "Shaquille O'Neal") h += hit(t, rv);
    else if (name === "LeBron James" || name === "Hakeem Olajuwon" || kind === "steal") h += hit(t, rv, 0.7);
    if (last) h += stamp(t, ld, "Roster full", "#fbbf24", W / 2, CARD_Y + 135, 100, -5);
    return h;
  });
  k++;
});

// The break (bars 8-11): their free fill on 8, the bill on 9, the lineups on 10 (the power counting up) and
// the verdict on 11.
bars(8, 9, (t, bn, b3) => {
  const at = [bn(0), bn(0) + P, b3(0), b3(0) + P];
  const them = { SF: CPU_FINAL.SF },
    pul = {};
  FREE.forEach((pos, i) => {
    if (t >= at[i]) them[pos] = CPU_FINAL[pos];
    pul[pos] = pulseAt(t, at[i]);
  });
  let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(`You're full · theirs fills up <span style="color:#34d399">free</span>`, "position:relative;letter-spacing:.08em;color:#fbbf24", 44)}</div>`;
  h += team(USER_FINAL, false);
  h += team(them, true, pul);
  FREE.forEach((pos, i) => {
    const [x, y] = spotXY(pos, true);
    h += `<div class="abs" style="inset:0;opacity:${1 - clamp((t - at[i] - 0.6) / 0.3)}">${stamp(t, at[i], "Free", "#34d399", x, y - 78, 44, i % 2 ? -8 : 8)}</div>`; // shows, then clears off the jersey
  });
  return h;
});
bars(9, 10, (t, bn, b3) => {
  let h = hit(t, bn(0), 0.7);
  h += pop(t, bn(0), centerText(`They burned<br><span style="color:${BURN}">$31</span>`, 420, 200), {
    y: 600,
    from: 1.6,
    dur: 0.16,
  });
  h += slide(t, bn(0) + 0.2, centerText("on four bids they lost", 840, 64, "color:#d4d4d4"), 0, 16);
  h += pop(t, b3(0), centerText(`You burned <span class="amber">$4</span>`, 1120, 120), { y: 1170 });
  return h;
});
bars(10, 12, (t, bn, b3) => {
  const order = ["PG", "SG", "SF", "PF", "C"];
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + (i * 3 * P) / 4)));
  const u = clamp((t - bn(0)) / BAR);
  const f = (v) => v.toFixed(1);
  const pw = t < bn(1) ? [f(94.4 * easeOut(u)), f(92.6 * easeOut(u))] : ["94.4", "92.6"];
  let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(t < bn(1) ? "Lineups locked" : "Their best two were free", "position:relative;letter-spacing:.14em;color:#fbbf24", 44)}</div>`;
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

// The series. The build (bars 12-15): a game a bar, to 2-2.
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
bars(12, 16, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText("The series", 200, 170), { y: 280 });
  h += seriesRows(t, 4, (i) => bn(i));
  h += stamp(t, b3(3), "Tied", "#f87171", W / 2, 1600, 130, -5);
  const build = clamp((t - bn(3)) / BAR);
  return `<div class="abs" style="inset:0;transform:scale(${1 + 0.04 * build})">${h}</div>`;
});
// The final (bar 16): game 5, Game 6 (17, the score on 18), the series (19), the line (20).
bars(16, 19, (t, bn, b3) => {
  let h = centerText("The series", 200, 170);
  h += seriesRows(t, 5, (i) => (i < 4 ? -1 : bn(0)));
  h += hit(t, bn(0));
  if (t >= bn(1)) {
    h = `<div class="abs" style="inset:0;opacity:.16">${h}</div>`;
    h += pop(t, bn(1), centerText("Game 6", 520, 150, "color:#fbbf24;letter-spacing:.2em"), { y: 590 });
    h += slide(t, b3(1), centerText("Win it and it all pays off.", 720, 64, "color:#d4d4d4"), 0, 16);
  }
  if (t >= bn(2)) {
    h += hit(t, bn(2));
    h += pop(t, bn(2), centerText(`<span class="amber">141</span><br>138`, 860, 330), {
      y: 1150,
      from: 1.6,
      dur: 0.16,
    });
  }
  return h;
});
bars(19, 22, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText("You win<br>the series", 460, 200), { y: 660, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), "4–2", "#fbbf24", W / 2, 1060, 240, -6) + hit(t, b3(0), 0.6);
  h += slide(t, bn(1), centerText("All $50 spent.<br>Worth every dollar.", 1280, 80), 0, 20);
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
// The recap (bars 22-25): the title, then a tile a bar.
bars(22, 26, (t, bn, b3) => {
  let h = slide(t, bn(0), centerText("The recap", 300, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, b3(0), centerText("Pick your<br>fights", 380, 170), { y: 520 });
  const tiles = [
    ["They burned", "$31", "On four bids they lost", BURN],
    ["You burned", "$4", "One lost bid", "#fafafa"],
    ["Big three", "$39", "LeBron · Hakeem · Shaq", "#fbbf24"],
  ];
  tiles.forEach(([k, v, d, col], i) => {
    const y = 780 + i * 250;
    h += pop(
      t,
      bn(1 + i),
      `<div class="tile abs" style="left:140px;top:${y}px;width:800px;height:220px;box-sizing:border-box;display:flex;align-items:center;gap:40px;padding:0 50px"><div class="n barlow" style="color:${col};font-size:120px;width:250px;margin:0">${v}</div><div><div class="h barlow" style="font-size:44px">${k}</div><div class="d" style="font-size:34px">${d}</div></div></div>`,
      { y: y + 110 },
    );
  });
  return h;
});
bars(26, null, (t, bn, b3) => {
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
      "Sunk Cost · 30+ game modes",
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
window.SECTIONS = [0, BRK, BUILD, FINAL, barAt(22), END];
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
