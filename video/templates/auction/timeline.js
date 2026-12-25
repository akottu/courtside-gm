// A 1v1 auction mode's trailer (2:00), laid out on its song. games/<g>/video.js says what to show (window.V: the
// mode's title card, the rounds, the lineups, the series, the recap); music/fits/<song>.js says where the song's
// bars and sections are (tools/fit_song.py). The scenes are placed on the song's own moments:
//   - the title card swells into the song's first drop, where the mode's hook lands;
//   - the series is timed back from the song's last big drop, so the deciding game lands on it;
//   - the draft fills the bars between, a key round two bars and the rest one (or two to a bar if short);
//   - the win, the recap and the end card share what's left.
// Every new event starts on beat 1 of a bar; what follows from it lands on beat 3 (or later in that bar).
const FIT = window.FITS[V.song];
const F2 = FIT["2m"];
const P = F2.P;
const BAR = 4 * P;
const barAt = (n) => F2.t0 + n * BAR;
const beatAt = (k) => barAt(0) + k * P;
const on3 = (n) => barAt(n) + 2 * P;
const END = 119.5;
const NB = Math.floor((END - F2.t0) / BAR + 1e-6); // whole bars in the song
const SECS = F2.sections.filter((s) => s.bar < NB);

// ── Beat clock ─────────────────────────────────────────────────────
const NS = Object.keys(SLOT_XY).length;
const LEVEL = { quiet: 0.35, mid: 0.85, loud: 1.2 };
const beatIndex = (t) => Math.floor((t - beatAt(0)) / P + 1e-6);
function energy(t) {
  const b = (t - F2.t0) / BAR;
  let e = LEVEL[SECS[0].level];
  for (const s of SECS) if (b >= s.bar) e = LEVEL[s.level];
  return t > END - 3 ? e * 0.5 : e;
}
function kicks(t) {
  const k = beatIndex(t);
  const since = t - beatAt(k);
  const kick = Math.exp(-since / 0.11);
  const bar = ((k % 4) + 4) % 4 === 0;
  return { k, kick, barKick: bar ? Math.exp(-since / 0.18) : 0, barNo: Math.floor(k / 4) };
}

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
// Where a round's stamp goes: off the card's top-right corner; above the right card when two cards share the row.
const STAMP_AT = (r) => (r.pair ? [1770, 64] : [1540, 110]);
const stealStamp = (t, r, at, x, y, size, rot) =>
  stamp(
    t,
    at,
    r.stolenBy === "you" ? "You steal him" : "Stolen",
    r.stolenBy === "you" ? "#34d399" : "#f87171",
    x,
    y,
    size,
    rot,
  );
const chip = (s, x, y, size = 34, bg = "#f59e0b", fg = "#111") =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px;background:${bg};color:${fg}">${s}</div>`;
const pulseAt = (t, tb) => (t >= tb ? Math.exp(-(t - tb) / 0.25) : 0);
const glowAt = (t) => {
  const { kick, barKick } = kicks(t);
  return clamp(energy(t) * (0.35 * kick + 0.65 * barKick));
};
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
// A mode can rename a stamp (Steal: a pass is just "Won", so "Steal" means a real steal).
Object.assign(STAMP, V.stamps ?? {});
const money = (v) => (typeof v === "number" ? `$${v}` : v);

// ── The plan: which bars each part gets ────────────────────────────
const firstDrop = (() => {
  const s = SECS.find((x) => x.bar >= 6 && x.bar <= 10 && x.level !== "quiet");
  return s ? s.bar : 8;
})();
const TITLE = Math.min(5, firstDrop - 2);
// Short bars (a fast song): most things take twice the bars, so they last as long on screen.
const U = BAR < 1.9 ? 2 : 1;
const DEC = U; // the deciding game's bars
const HOOK = BAR < 2 ? 2 : 1;
const OUTRO = Math.max(3, Math.ceil(6.5 / BAR));
const OUT = NB - OUTRO;
const WIN = Math.max(2, Math.ceil(4.5 / BAR));
const RECAP_MIN = Math.max(2, Math.ceil(4.5 / BAR));
const RECAP_MAX = Math.ceil(13 / BAR);
// The climax: the last loud section that leaves room for the win and the recap after it.
const CLIMAX = (() => {
  const ok = SECS.filter((s) => s.level === "loud" && s.bar + DEC + WIN + RECAP_MIN <= OUT && s.bar > firstDrop + 12);
  const c = ok.length ? ok[ok.length - 1].bar : 0;
  // None late enough: land it where the recap gets at most ~13 s (on a 4-bar line if one is close).
  const lo = OUT - DEC - WIN - RECAP_MAX;
  return c >= lo ? c : Math.max(lo, OUT - DEC - WIN - RECAP_MIN - ((OUT - DEC - WIN - RECAP_MIN) % 4));
})();
const RECAP = OUT - CLIMAX - DEC - WIN; // the deciding game's bar, then the win, then the recap
const GAMES = V.series.games;
const TO21 = V.series.type === "to21";
let LINEUP = 2 * U;
const draftFrom = firstDrop + HOOK;
// The draft needs: a key round 2 bars, the rest 1; with spare bars, every round 2 and the extra lines their own.
const ROUNDS = V.rounds;
const need1 = ROUNDS.reduce((n, r) => n + (r.key ? 2 : 1), 0);
let seriesBars, roundBars;
const POOLBARS = V.pool ? 2 : 0; // Blacktop: the whole pool shown first
const MATCHUPS = TO21 ? NS : 0; // Blacktop: a bar for each matchup after the lineups
if (TO21) {
  // Blacktop: the game to 21 gets up to 14 bars; the draft the rest (key rounds three bars, the others two).
  const room = CLIMAX - LINEUP - MATCHUPS - draftFrom - POOLBARS;
  const want = ROUNDS.reduce((n, r) => n + (r.key ? 3 : 2), 0) + (V.interludes ?? []).length;
  seriesBars = Math.max(6, Math.min(15, room - want));
  roundBars = room - seriesBars;
} else {
  seriesBars = (GAMES.length - 1 + 1) * U; // a bar a game (two if bars are short), then the lead-in to the last one
  roundBars = CLIMAX - seriesBars - LINEUP - draftFrom - POOLBARS;
}
// Each round's length: 1 or 2 bars, or half a bar (two to a bar) when the draft is short of bars.
const plan = (() => {
  const items = [];
  const inter = [...(V.interludes ?? [])];
  const units = Math.floor(roundBars / U);
  let spare = units - need1;
  const lens = ROUNDS.map((r) => (r.key ? 2 : 1));
  if (spare < 0) {
    // Pair up non-key rounds, two to a bar, from the end of the draft back.
    for (let i = ROUNDS.length - 1; i > 0 && spare < 0; i--)
      if (lens[i] === 1 && lens[i - 1] === 1) {
        lens[i] = lens[i - 1] = 0.5;
        spare += 1;
        i--;
      }
  }
  // Spare: the interludes first, then a longer look at the rounds (those with a line first, the key ones most).
  const interBars = Math.min(inter.length, Math.max(0, spare));
  spare -= interBars;
  const grow = (from, to, pref) => {
    for (let i = 0; i < ROUNDS.length && spare > 0; i++)
      if (lens[i] === from && pref(ROUNDS[i])) {
        lens[i] = to;
        spare--;
      }
  };
  grow(1, 2, (r) => r.line);
  grow(1, 2, () => true);
  grow(2, 3, (r) => r.key);
  grow(2, 3, (r) => r.line);
  if (spare > 6) grow(3, 4, (r) => r.key);
  ROUNDS.forEach((r, i) => {
    items.push({ r, len: lens[i] * U });
    const it = inter.findIndex((x) => x.after === i);
    if (it >= 0 && items.filter((x) => x.inter).length < interBars) items.push({ inter: inter[it], len: U });
  });
  const used = items.reduce((n, x) => n + x.len, 0);
  // What's left: a hold on the courts (up to two bars' worth), and the rest to a longer look at the lineups.
  let left = roundBars - used;
  const hold = Math.min(left, 2 * U);
  if (hold > 0) items.push({ hold: true, len: hold });
  left -= hold;
  roundBars -= left;
  LINEUP += left;
  return items;
})();
const LINEUP_AT = draftFrom + POOLBARS + roundBars;
const SERIES_AT = LINEUP_AT + LINEUP + MATCHUPS;
console.log(
  `bars ${NB}: drop ${firstDrop}, draft ${draftFrom}-${LINEUP_AT} (${roundBars}), lineups ${LINEUP_AT}, series ${SERIES_AT}, climax ${CLIMAX}, recap ${CLIMAX + DEC + WIN}, outro ${OUT}`,
);

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
const bars = (n0, n1, draw) =>
  scenes.push({
    t0: barAt(n0),
    t1: n1 === null ? END : barAt(n1),
    n0,
    draw: (t) =>
      draw(
        t,
        (k) => barAt(n0 + k),
        (k) => on3(n0 + k),
      ),
  });

const wordmark = () =>
  `<div class="abs barlow" style="right:60px;top:1000px;font-size:40px;opacity:.85">Courtside <span class="amber">GM</span></div>`;
// 1. A cold open, from the first frame to the title (V.cold): the game's best round (the card at once, the bids
// on beat 2), its line on beat 3, and on bar 2 a tease of what's coming. The logo is only a wordmark here.
const COLD = firstDrop - TITLE;
scenes.push({
  t0: 0,
  t1: barAt(COLD),
  n0: 0,
  draw: (t) => {
    const bn = (k) => barAt(k),
      b3 = (k) => on3(k);
    const r = ROUNDS[V.cold.round];
    let h = wordmark();
    h += card(t, r, 0.02, 0.18);
    h += extrasFor(t, r, 0.02);
    const tb = bn(0) + P;
    h += sideBids(t, tb, money(r.you), money(r.them), r.kind, LX + CW / 2, RX + CW / 2, 340, 84);
    if ((r.show ?? V.show) === "second" && r.pays !== undefined && r.kind !== "tie")
      h += pop(
        t,
        b3(0),
        chip(`Pays $${r.pays}`, (r.kind === "lost" ? RX : LX) + CW / 2 - 110, 478, 40, "#34d399", "#06130d"),
        {
          x: 960,
          y: 500,
        },
      );
    const [lab, col] = r.stamp ?? STAMP[r.kind];
    // A stolen player: the steal replaces the stamp when the line lands.
    const [sx, sy] = STAMP_AT(r);
    if (!(r.stolenBy && t >= b3(0))) h += stamp(t, tb, lab, col, sx, sy, 90, 7);
    if (r.stolenBy) h += stealStamp(t, r, b3(0), sx, sy, 90, 7);
    h += hit(t, b3(0), 0.6);
    h += topTags(t, r, b3(0), t >= b3(0));
    const line = V.cold.line ?? r.line;
    h += pop(t, b3(0), centerText(line, 600, line.length > 30 ? 86 : 110), { y: 660, from: 1.4, dur: 0.16 });
    if (V.cold.tease && COLD >= 3)
      h += pop(t, bn(COLD - 1), centerText(V.cold.tease, 800, 80, "color:#fbbf24"), { y: 840, from: 1.4, dur: 0.16 });
    return h;
  },
});
// 2. The title card, swelling into the drop.
bars(firstDrop - TITLE, firstDrop, (t, bn) => {
  const k = TITLE - 4; // a bar to spare: the label gets it
  const h = modeTitleCard(t, V.no, V.name, V.tiles, {
    label: bn(0),
    name: bn(k + 1 > 0 ? k + 1 : 1),
    tiles: (i) => bn(Math.min(TITLE - 1, k + 2 + (i >> 1))) + (i & 1) * 2 * P,
  });
  const swell = 1 + 0.06 * easeOut((t - bn(TITLE - 1)) / BAR) * (t > bn(TITLE - 1) ? 1 : 0);
  return `<div class="abs" style="inset:0;transform:scale(${swell})">${h}</div>`;
});
// 3. The hook, on the drop.
bars(firstDrop, draftFrom, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(V.hook.big, 230, V.hook.size ?? 260), { y: 380, from: 1.6, dur: 0.16 });
  h += slide(t, b3(0), centerText(V.hook.line, 600, 90), 0, 30);
  if (V.hook.small) h += slide(t, bn(HOOK - 1) + (HOOK > 1 ? 0 : 3 * P), centerText(V.hook.small, 760, 46, sub), 0, 20);
  return h;
});

// Both courts, side by side; every pick lands on one side or the other.
const LX = 400,
  RX = 1000,
  CY = NS === 3 ? 470 : 480,
  CW = 520;
function sides(t, you, them, youPulse, themPulse, { youBudget, themBudget, youDrop = null, themDrop = null }) {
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

// What a round shows between the card and the courts, by the mode's way of bidding.
//   sealed: both bids slam in at once.  second: and the winner pays the other's bid.
//   rising: the price climbs $1 a step, the sides taking turns, until one drops out.
//   falling: the price ticks down until someone grabs him.
function bidsFor(t, r, tb, tl, span) {
  const show = r.show ?? V.show ?? "sealed";
  const lx = LX + CW / 2,
    rx = RX + CW / 2;
  if (show === "sealed" || show === "second") {
    let h = sideBids(t, tb, money(r.you), money(r.them), r.kind, lx, rx, 340, 84);
    if (show === "second" && r.pays !== undefined && t >= tl) {
      const x = r.kind === "lost" ? rx : lx;
      h += pop(t, tl, chip(`Pays $${r.pays}`, x - 110, 478, 40, "#34d399", "#06130d"), {
        x,
        y: 500,
        from: 1.6,
        dur: 0.16,
      });
    }
    return h;
  }
  if (show === "rising" || show === "falling") {
    // The ticker: one step per tick across [tb, tl).
    const steps = r.steps; // [{side, price}] in order; the last step is the price he goes for
    const n = steps.length;
    const dt = Math.min(P / 2, (tl - tb) / Math.max(1, n));
    const i = t < tb ? -1 : Math.min(n - 1, Math.floor((t - tb) / dt));
    const cur = i < 0 ? null : steps[i];
    const done = t >= tl;
    const price = cur ? cur.price : show === "falling" ? r.open : 0;
    const tick = i >= 0 ? pulseAt(t, tb + i * dt) : 0;
    let h = `<div class="abs barlow" style="left:0;width:1920px;top:346px;text-align:center;line-height:1">
      <div style="font-size:30px;color:#a3a3a3;letter-spacing:.2em">${show === "rising" ? "Price" : "Price falling"}</div>
      <div style="font-size:${124 * (1 + 0.1 * tick)}px;color:${done ? WIN_COL[r.kind] : "#fafafa"};${done ? `text-shadow:0 0 40px ${WIN_COL[r.kind]}` : ""}">$${price}</div></div>`;
    if (show === "rising" && cur && !done) {
      const x = cur.side === "you" ? lx : rx;
      h += `<div class="abs barlow" style="left:${x - 160}px;width:320px;top:360px;text-align:center;font-size:60px;color:${cur.side === "you" ? "#fbbf24" : "#fafafa"};opacity:${0.5 + 0.5 * tick}">+$1</div>`;
    }
    if (done) {
      const loser = r.kind === "lost" ? lx : rx;
      const win = r.kind === "lost" ? rx : lx;
      if (show === "rising" && r.kind !== "tie") h += stamp(t, tl, "Drops out", "#737373", loser, 410, 46, -6);
      if (show === "falling" && r.kind !== "tie") h += stamp(t, tl, "Grab!", WIN_COL[r.kind], win, 410, 70, -6);
    }
    return h;
  }
  return "";
}
// Extras on a round: X-Factor's trait, Nomination's "put up by".
// Chips across the top once a round lands: who took the pick (Pick Auction), what a player adds to the winner's
// locker room (Locker Room: green for a bonus, red for too many stars).
function topTags(t, r, tl, landed) {
  if (!landed) return "";
  const tags = [
    ...(r.pickedBy
      ? [{ text: r.pickedBy === "you" ? "Your pick" : "Their pick", bg: r.pickedBy === "you" ? "#f59e0b" : "#404040" }]
      : []),
    ...(r.tags ?? []).map((g) => ({
      text: r.kind === "lost" ? `Them · ${g.text}` : g.text,
      bg: g.good ? "#34d399" : "#f87171",
    })),
  ];
  if (!tags.length) return "";
  const chips = tags
    .map((g) =>
      chip(g.text, 0, 0, 32, g.bg, g.bg === "#404040" ? "#fafafa" : "#0a0a0a")
        .replace("chip abs", "chip")
        .replace("left:0px;top:0px;", "position:relative;white-space:nowrap;"),
    )
    .join("");
  return slide(
    t,
    tl,
    `<div class="abs" style="left:0;width:1920px;top:28px;display:flex;justify-content:center;gap:16px">${chips}</div>`,
    0,
    -16,
  );
}
function extrasFor(t, r, tc) {
  let h = "";
  if (r.trait) {
    // The trait, centred over the card.
    const buff = r.trait.kind === "buff";
    const c = chip(
      `${r.trait.emoji} ${r.trait.name} · ${r.trait.chance}%`,
      0,
      0,
      34,
      buff ? "#34d399" : "#f87171",
      "#0a0a0a",
    );
    h += slide(
      t,
      tc + P,
      `<div class="abs" style="left:0;width:1920px;top:26px;display:flex;justify-content:center">${c.replace("chip abs", "chip").replace("left:0px;top:0px;", "position:relative;")}</div>`,
      0,
      -16,
    );
  }
  if (r.nominatedBy) {
    const you = r.nominatedBy === "you";
    const c = chip(`Put up by ${r.nominatedBy}`, 0, 0, 32, you ? "#f59e0b" : "#404040", you ? "#111" : "#fafafa");
    h += slide(
      t,
      tc,
      `<div class="abs" style="left:0;width:1920px;top:28px;display:flex;justify-content:center">${c.replace("chip abs", "chip").replace("left:0px;top:0px;", "position:relative;")}</div>`,
      0,
      -16,
    );
  }
  return h;
}
function card(t, r, tc, dur, scale = 1, lit = -1) {
  if (r.pair) {
    // Package Deal: two cards, one bid.
    const w = 760 * scale;
    let h = whip(t, tc, playerCard(r.pair[0], 170, 118, w, { by: false }), 1400, dur);
    h += whip(t, tc + 0.08, playerCard(r.pair[1], 990, 118, w, { by: false }), 1400, dur);
    h += slide(t, tc + P, chip(V.pairChip ?? "One bid buys both", 960 - (V.pairChip ? 220 : 150), 40, 32), 0, -16);
    return h;
  }
  return whip(t, tc, playerCard(r.name, 960 - 450 * scale, 90, 900 * scale, { lit, litKick: BEAT.kick }), 1400, dur);
}

// 4. The draft. Blacktop first shows its whole pool: six players, three each.
if (POOLBARS)
  bars(draftFrom, draftFrom + POOLBARS, (t, bn, b3) => {
    let h = slide(t, bn(0), centerText(V.poolTitle ?? "The pool", 70, 110), 0, -20);
    V.pool.forEach((name, i) => {
      const col = i % 2,
        row = Math.floor(i / 2);
      const x = 120 + col * 860,
        y = 230 + row * 270;
      h += whip(
        t,
        bn(0) + ((i + 1) * P * (POOLBARS * 4 - 2)) / V.pool.length,
        playerCard(name, x, y, 820, { by: false }),
        1200,
        0.18,
      );
    });
    if (V.poolLine) h += slide(t, b3(POOLBARS - 1) + P, centerText(V.poolLine, 1030, 40, sub), 0, 14);
    return h;
  });
const slotOf = (final, name) => Object.keys(final).find((k) => final[k] && final[k].name === name);
let youNow = {},
  themNow = {},
  youCash = V.budgets[0],
  themCash = V.budgets[1],
  bar = draftFrom + POOLBARS,
  roundNo = 0;
const lastRound = ROUNDS.length - 1;
let halfQueue = [];
// Who each player goes to: the winner's (the pair, for Package Deal), or as the round says (Give and Take: the
// better one to the winner, the other to the loser; Steal: whoever stole him).
function landsOf(r, youWin, themWin) {
  const won = r.lands ?? [r.name];
  const you = r.youGets ?? (r.stolenBy === "you" ? [r.name] : r.stolenBy === "them" ? [] : youWin ? won : []);
  const them = r.themGets ?? (r.stolenBy === "them" ? [r.name] : r.stolenBy === "you" ? [] : themWin ? won : []);
  return { you, them };
}
function roundState(r) {
  roundNo++;
  const youBefore = { ...youNow },
    themBefore = { ...themNow },
    youCash0 = youCash,
    themCash0 = themCash;
  const youWin = r.kind === "won" || r.kind === "steal",
    themWin = r.kind === "lost";
  const paid =
    r.paid ?? (youWin ? Number(String(r.you).replace("$", "")) : themWin ? Number(String(r.them).replace("$", "")) : 0);
  const L = landsOf(r, youWin, themWin);
  const ySlots = L.you.map((n) => slotOf(V.user, n)).filter(Boolean);
  const tSlots = L.them.map((n) => slotOf(V.cpu, n)).filter(Boolean);
  for (const s of ySlots) youNow = { ...youNow, [s]: V.user[s] };
  for (const s of tSlots) themNow = { ...themNow, [s]: V.cpu[s] };
  if (youWin) youCash -= paid;
  if (themWin) themCash -= paid;
  if (r === ROUNDS[lastRound]) {
    // The last round fills both rosters: anyone left goes free to whoever has an open spot.
    youNow = { ...V.user };
    themNow = { ...V.cpu };
  }
  return {
    no: roundNo,
    youBefore,
    themBefore,
    youAfter: { ...youNow },
    themAfter: { ...themNow },
    youCash0,
    themCash0,
    youCash1: youCash,
    themCash1: themCash,
    ySlots,
    tSlots,
    paid: youWin || themWin ? paid : 0,
    youWin,
    themWin,
    last: r === ROUNDS[lastRound],
  };
}
function drawRound(t, r, st, tc, tb, tl, len) {
  const landed = t >= tl;
  const p = pulseAt(t, tl);
  const pul = (slots) => Object.fromEntries(slots.map((s) => [s, p]));
  const freeY = st.last ? Object.keys(V.user).filter((k) => !st.youBefore[k] && !st.ySlots.includes(k)) : [];
  const freeT = st.last ? Object.keys(V.cpu).filter((k) => !st.themBefore[k] && !st.tSlots.includes(k)) : [];
  let h = roundTag(t, tc, `Round ${st.no}`);
  h += sides(
    t,
    landed ? st.youAfter : st.youBefore,
    landed ? st.themAfter : st.themBefore,
    pul([...st.ySlots, ...freeY]),
    pul([...st.tSlots, ...freeT]),
    {
      youBudget: landed ? st.youCash1 : st.youCash0,
      themBudget: landed ? st.themCash1 : st.themCash0,
      youDrop: st.youWin && st.paid ? { amt: st.paid, at: tl } : null,
      themDrop: st.themWin && st.paid ? { amt: st.paid, at: tl } : null,
    },
  );
  // A round with time to spare lights the player's honours one a beat, from beat 2.
  const lit = len >= 2 ? Math.floor((t - tc) / P) - 1 : -1;
  // Pick Auction: the pick is up for bid; the player only appears once the winner takes him.
  if (r.pickedBy && !landed) h += whip(t, tc, pickCard(st.no, 960 - 450, 90, 900), 1400, len >= 1 ? 0.22 : 0.16);
  else h += card(t, r, r.pickedBy ? tl : tc, len >= 1 ? 0.22 : 0.16, 1, Math.min(lit, 9));
  h += topTags(t, r, tl, landed);
  h += extrasFor(t, r, tc);
  h += bidsFor(t, r, tb, tl, len);
  const [lab, col] = r.stamp ?? STAMP[r.kind];
  const show = r.show ?? V.show ?? "sealed";
  const st$ = show === "rising" || show === "falling" ? tl : tb;
  // Steal: once he's taken, the stamp in the card's corner turns into the steal (never over the bids).
  const [sx, sy] = STAMP_AT(r);
  if (!(r.stolenBy && landed)) h += stamp(t, st$, lab, col, sx, sy, 90, st.no % 2 ? 7 : -7);
  if (r.key) h += hit(t, st$, r.kind === "lost" ? 0.6 : 1);
  if (r.stolenBy && landed) {
    // He goes to the other side for nothing, and the winner's money is gone.
    h += stealStamp(t, r, tl, sx, sy, 90, st.no % 2 ? 7 : -7);
    h += hit(t, tl, 0.8);
  }
  if (r.line && landed && len >= 1)
    h += slide(t, tl, centerText(r.line, r.ticks ? 972 : 990, 50, "color:#fafafa"), 0, 20);
  if (r.ticks && landed) {
    // Stock Market: the market moves after the sale.
    const chips = r.ticks
      .map((k) => {
        const up = k.delta >= 0;
        const last = PL[k.name] ? k.name.split(" ").slice(-1)[0] : k.name;
        return chip(
          `${up ? "▲" : "▼"} ${last} ${up ? "+" : "−"}${Math.abs(k.delta)} → ${k.rating}`,
          0,
          0,
          30,
          up ? "#34d399" : "#f87171",
          "#0a0a0a",
        )
          .replace("chip abs", "chip")
          .replace(
            "left:0px;top:0px;",
            "position:relative;width:380px;box-sizing:border-box;text-align:center;white-space:nowrap;",
          );
      })
      .join("");
    h += slide(
      t,
      tl + P,
      `<div class="abs" style="left:0;width:1920px;top:1028px;display:flex;justify-content:center;gap:24px">${chips}</div>`,
      0,
      14,
    );
  }
  if (st.last) {
    // Under the line when there's one would cover it: then beside the courts, under their budget.
    h += r.line
      ? stamp(t, tl, "Rosters full", "#fbbf24", 1745, 860, 52, -6)
      : stamp(t, tl, "Rosters full", "#fbbf24", 960, 1030, 60, -4);
    freeY.forEach((k) => {
      const [x, y] = SLOT_XY[k];
      h += stamp(t, tl, "Free", "#34d399", LX + (x + 30) * (CW / 500), CY + (y - 60) * (CW / 500), 30, 8);
    });
    freeT.forEach((k) => {
      const [x, y] = SLOT_XY[k];
      h += stamp(t, tl, "Free", "#34d399", RX + (x + 30) * (CW / 500), CY + (y - 60) * (CW / 500), 30, 8);
    });
  }
  return h;
}
for (const it of plan) {
  if (it.hold) {
    const y = { ...youNow },
      th = { ...themNow },
      a = youCash,
      b = themCash;
    bars(bar, bar + it.len, (t, bn, b3) => {
      let h = sides(t, y, th, {}, {}, { youBudget: a, themBudget: b });
      h += pop(t, bn(0), centerText(V.holdLine ?? "Rosters set.", 180, 120), { y: 240 });
      return h;
    });
    bar += it.len;
    continue;
  }
  if (it.inter) {
    const y = { ...youNow },
      th = { ...themNow },
      a = youCash,
      b = themCash,
      L = it.inter;
    bars(bar, bar + 1, (t, bn, b3) => {
      let h = sides(t, y, th, {}, {}, { youBudget: a, themBudget: b });
      h += pop(t, bn(0), centerText(L.a, 150, 110, L.aStyle ?? ""), { y: 200 });
      if (L.b) h += pop(t, b3(0), centerText(L.b, 290, 110, L.bStyle ?? ""), { y: 340 });
      return h;
    });
    bar += 1;
    continue;
  }
  const r = it.r;
  if (it.len === 0.5) {
    halfQueue.push(r);
    if (halfQueue.length === 2) {
      const [a, b] = halfQueue;
      const sa = roundState(a),
        sb = roundState(b);
      bars(bar, bar + 1, (t, bn, b3) =>
        t < b3(0)
          ? drawRound(t, a, sa, bn(0), bn(0), bn(0) + P, 0.5)
          : drawRound(t, b, sb, b3(0), b3(0), b3(0) + P, 0.5),
      );
      bar += 1;
      halfQueue = [];
    }
    continue;
  }
  const st = roundState(r),
    len = it.len;
  bars(bar, bar + len, (t, bn, b3) => {
    const show = r.show ?? V.show ?? "sealed";
    const ticker = show === "rising" || show === "falling";
    // Sealed bids: on beat 1 of the round's last bar, landing on beat 3. A ticker runs from beat 3 of the first
    // bar (beat 1 if the round has one bar) to beat 1 of the last (beat 3 if one bar), landing there.
    // With bars to spare, the bids come U bars before the end, leaving time for the line after.
    const bidBar = len >= 3 && U === 2 ? len - 2 : len - 1;
    const tb = ticker ? (bidBar >= 1 ? b3(bidBar - 1) : bn(0) + P) : bn(bidBar);
    const tl = ticker ? (bidBar >= 1 ? bn(bidBar) + P : b3(0)) : b3(bidBar);
    return drawRound(t, r, st, bn(0), tb, tl, len);
  });
  bar += len;
}

// 5. The lineups, both courts at full size, the power counting up; then the verdict.
const BIG = { L: 70, R: 990, Y: 190, W: 860 };
function bigCourts(t, pul, { power = null, header = "", headerTb = null } = {}) {
  const gl = glowAt(t);
  const W = NS === 3 ? 760 : BIG.W;
  const Lx = NS === 3 ? 120 : BIG.L,
    Rx = NS === 3 ? 1040 : BIG.R,
    Y = NS === 3 ? 250 : BIG.Y;
  let h = court(V.user, Lx, Y, W, { glow: gl, pulses: pul });
  h += court(V.cpu, Rx, Y, W, { glow: gl, pulses: pul, side: "them" });
  const pw = (v, amber) => (v === null ? "" : ` <span class="${amber ? "amber" : ""}">${v}</span>`);
  h += text(`<span style="color:#a3a3a3">You</span>${pw(power && power[0], true)}`, Lx, 44, 120);
  h += `<div class="abs barlow" style="right:${1920 - Rx - W}px;top:44px;font-size:120px;line-height:.92;text-align:right"><span style="color:#a3a3a3">Them</span>${pw(power && power[1], false)}</div>`;
  if (header) h += pop(t, headerTb, centerText(header, 78, 50, "letter-spacing:.2em;color:#fbbf24"), { y: 100 });
  return h;
}
bars(LINEUP_AT, LINEUP_AT + LINEUP, (t, bn, b3) => {
  const order = Object.keys(SLOT_XY);
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + (i * 3 * P) / order.length)));
  const u = clamp((t - bn(0)) / BAR);
  const fmt = (v) => v.toFixed(1);
  const half = LINEUP / 2;
  const power =
    t < bn(half) ? [fmt(V.power[0] * easeOut(u)), fmt(V.power[1] * easeOut(u))] : V.power.map((v) => fmt(v));
  let h = pop(
    t,
    bn(0),
    bigCourts(t, pul, { power, header: t >= bn(half) ? V.lineup.header : "", headerTb: bn(half) }),
    { from: 0.55, dur: 0.22 },
  );
  if (V.lineup.line) h += slide(t, b3(LINEUP - 1), centerText(V.lineup.line, 1010, 40, sub), 0, 16);
  return h;
});

// Blacktop: the three matchups, a bar each.
const POSNAME = V.posNames ?? {};
Object.keys(SLOT_XY)
  .slice(0, MATCHUPS)
  .forEach((k, i) => {
    bars(LINEUP_AT + LINEUP + i, LINEUP_AT + LINEUP + i + 1, (t, bn, b3) => {
      let h = pop(t, bn(0), centerText(POSNAME[k] ?? k, 80, 120, "color:#fbbf24;letter-spacing:.12em"), { y: 140 });
      h += whip(t, bn(0), playerCard(V.user[k].name, 60, 330, 860, { by: false }), -1400, 0.2);
      h += whip(t, bn(0) + P, playerCard(V.cpu[k].name, 1000, 330, 860, { by: false }), 1400, 0.2);
      h += pop(t, b3(0), centerText("vs", 610, 90, "color:#737373"), { y: 650 });
      h += text("You", 80, 270, 48, "color:#fbbf24;letter-spacing:.14em");
      h += `<div class="abs barlow" style="right:80px;top:270px;font-size:48px;color:#a3a3a3;letter-spacing:.14em">Them</div>`;
      return h;
    });
  });

// 6. The series, timed back from the climax: the deciding game lands on it.
const score = (w, l) =>
  `<div class="abs barlow" style="left:0;width:1920px;top:720px;text-align:center;font-size:170px"><span class="amber">${w}</span> – ${l}</div>` +
  centerText("You · Them", 900, 40, "color:#a3a3a3;letter-spacing:.2em");
function seriesTiles(t, upTo, at) {
  let h = "",
    w = 0,
    l = 0;
  const n = GAMES.length;
  const TW = 215,
    GAP = 30,
    X0 = (1920 - (n * TW + (n - 1) * GAP)) / 2;
  GAMES.slice(0, upTo).forEach(([a, b2], i) => {
    const tb = at(i);
    if (t < tb) return;
    const win = a > b2;
    win ? w++ : l++;
    const x = X0 + i * (TW + GAP);
    const p = popAt(t, tb, 0.16);
    const s = 1.6 - 0.6 * p;
    const fx = V.series.notes?.[i];
    h += `<div class="abs" style="left:${x}px;top:300px;width:${TW}px;height:340px;border-radius:20px;background:${win ? "#2a1d05" : "#1a0b0b"};border:3px solid ${win ? "#f59e0b" : "#7f1d1d"};transform:scale(${s});opacity:${clamp(p * 2)};text-align:center">
      <div class="barlow" style="font-size:34px;color:#a3a3a3;margin-top:18px;letter-spacing:.1em">Game ${i + 1}</div>
      <div class="barlow" style="font-size:96px;color:${win ? "#fbbf24" : "#737373"};margin-top:6px">${a}</div>
      <div class="barlow" style="font-size:96px;color:${win ? "#737373" : "#fca5a5"}">${b2}</div>
      <div class="barlow" style="font-size:44px;margin-top:4px;color:${win ? "#fbbf24" : "#f87171"}">${win ? "W" : "L"}</div>
      ${fx ? `<div style="font-family:Geist;font-weight:700;font-size:19px;line-height:1.2;color:${fx.good ? "#34d399" : "#f87171"};margin:6px 10px 0">${fx.text}</div>` : ""}</div>`;
  });
  return { h, w, l };
}
if (TO21) {
  // One game to 21: the score climbs a bar at a time to 20-20 ... and the winner lands on the climax.
  const [fy, ft] = GAMES[0];
  const N = CLIMAX - SERIES_AT; // bars of play before the last bucket
  const path = V.series.path ?? null;
  // The score at each bar of play: both climbing, the lead changing hands, to one bucket from the end.
  const PATH = (() => {
    if (path) return path;
    const out = [[0, 0]];
    for (let i = 1; i < N; i++) {
      const f = i / (N - 1);
      const wob = Math.sin(i * 1.7) * 2.4;
      const [py, pt] = out[i - 1];
      out.push([Math.max(py, Math.round((fy - 1) * f + wob)), Math.max(pt, Math.round(ft * f - wob))]);
    }
    out[N - 1] = [fy - 1, Math.max(ft, fy - 1) === ft ? ft : ft];
    for (let i = N - 2; i >= 0; i--) out[i] = [Math.min(out[i][0], out[i + 1][0]), Math.min(out[i][1], out[i + 1][1])];
    return out;
  })();
  const at = (i) => PATH[Math.min(PATH.length - 1, i)];
  const board = (t, ys, ts, tb, big = 330) => {
    const pu = pulseAt(t, tb);
    return `<div class="abs barlow" style="left:0;width:1920px;top:300px;text-align:center;line-height:1">
      <span style="display:inline-block;width:640px;font-size:${big * (1 + 0.05 * pu)}px;color:#fbbf24">${ys}</span><span style="display:inline-block;width:120px;font-size:120px;color:#525252">–</span><span style="display:inline-block;width:640px;font-size:${big * (1 + 0.05 * pu)}px">${ts}</span></div>
      <div class="abs barlow" style="left:320px;width:640px;top:${320 + big}px;text-align:center;font-size:48px;color:#a3a3a3;letter-spacing:.16em">You</div>
      <div class="abs barlow" style="left:960px;width:640px;top:${320 + big}px;text-align:center;font-size:48px;color:#a3a3a3;letter-spacing:.16em">Them</div>`;
  };
  const roster3 = (t, y) => {
    let h = "";
    Object.keys(SLOT_XY).forEach((k, i) => {
      const a = V.user[k],
        b = V.cpu[k];
      h += `<div class="abs" style="left:${180 + i * 170}px;top:${y}px;transform:translateY(${-hopOf("you", k)}px)">${jersey(a.name, 120)}</div>`;
      h += `<div class="abs" style="left:${1260 + i * 170}px;top:${y}px;transform:translateY(${-hopOf("them", k)}px)">${jersey(b.name, 120)}</div>`;
    });
    return h;
  };
  bars(SERIES_AT, CLIMAX, (t, bn, b3) => {
    const i = Math.max(0, Math.min(N - 1, Math.floor((t - bn(0)) / BAR + 1e-6)));
    const [ys, ts] = at(i);
    let h = pop(
      t,
      bn(0),
      centerText(V.series.title ?? "One game to 21", 90, 110, "color:#fbbf24;letter-spacing:.08em"),
      { y: 140 },
    );
    h += board(t, ys, ts, bn(i));
    h += roster3(t, 790);
    if (i === N - 1) {
      h += pop(
        t,
        b3(N - 1),
        centerText(V.series.point ?? "Next bucket wins", 220, 64, "color:#fafafa;letter-spacing:.14em"),
        { y: 250 },
      );
      h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.05 * clamp((t - bn(N - 1)) / BAR)})">${h}</div>`;
    }
    return h;
  });
  bars(CLIMAX, CLIMAX + DEC, (t, bn, b3) => {
    let h = hit(t, bn(0));
    h += centerText(V.series.title ?? "One game to 21", 90, 110, "color:#fbbf24;letter-spacing:.08em");
    h += pop(t, bn(0), board(t, fy, ft, bn(0), 380), { y: 470, from: 1.7, dur: 0.16 });
    h += roster3(t, 790);
    return h;
  });
} else {
  const n = GAMES.length;
  bars(SERIES_AT, CLIMAX, (t, bn, b3) => {
    let h = pop(t, bn(0), centerText("The series", 80, 150), { y: 150 });
    const r = seriesTiles(t, n - 1, (i) => bn(i * U));
    h += r.h + score(r.w, r.l);
    const LB = (n - 1) * U;
    if (t >= bn(LB)) {
      const build = clamp((t - bn(LB)) / (BAR * U));
      h = `<div class="abs" style="inset:0;opacity:${0.25 - 0.1 * build}">${h}</div>`;
      h += pop(t, bn(LB), centerText(`Game ${n}`, 260, 280, "color:#fbbf24"), { y: 400, from: 1.5, dur: 0.18 });
      h += slide(
        t,
        b3(LB + U - 1),
        centerText(V.series.lead ?? `${r.w}–${r.l}. Win this and it's over.`, 600, 60, "color:#d4d4d4"),
        0,
        20,
      );
      h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.06 * build})">${h}</div>`;
    }
    return h;
  });
  bars(CLIMAX, CLIMAX + DEC, (t, bn, b3) => {
    let h = hit(t, bn(0));
    h += pop(t, bn(0), centerText(`Game ${n}`, 140, 110, "color:#fbbf24;letter-spacing:.2em"), { y: 200 });
    const [a, b] = GAMES[n - 1];
    h += pop(t, bn(0), centerText(`<span class="amber">${a}</span> – ${b}`, 300, 330), {
      y: 450,
      from: 1.6,
      dur: 0.16,
    });
    const fx = V.series.notes?.[n - 1];
    if (fx) h += slide(t, b3(0), centerText(fx.text, 700, 54, `color:${fx.good ? "#34d399" : "#f87171"}`), 0, 20);
    return h;
  });
}
// 7. The win.
bars(CLIMAX + DEC, CLIMAX + DEC + WIN, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(V.win.title, 140, 250), { y: 380, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), V.win.stamp, "#fbbf24", 960, 720, 200, -6) + hit(t, b3(0), 0.6);
  if (V.win.line) h += slide(t, bn(1), centerText(V.win.line, 900, 64), 0, 20);
  let c = "";
  for (let i = 0; i < 90; i++) {
    const r = (n) => (((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1) + 1) % 1;
    const dt = t - bn(0);
    const x = r(1) * 1920 + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -400 + dt * (380 + r(3) * 260);
    const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c + h;
});
// 8. The recap: the title, then the tiles, spread over its bars.
const RC = CLIMAX + DEC + WIN;
bars(RC, OUT, (t, bn, b3) => {
  let h = slide(t, bn(0), centerText("The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"), 0, -20);
  h += pop(t, b3(0), centerText(V.recap.title, 240, V.recap.title.length > 20 ? 140 : 170), { y: 330 });
  const tiles = V.recap.tiles;
  const n = tiles.length;
  const step = Math.max(P, ((OUT - RC - 1) * BAR) / n);
  const TW = n > 3 ? 380 : 400,
    GAP = n > 3 ? 30 : 30,
    X0 = (1920 - (n * TW + (n - 1) * GAP)) / 2;
  tiles.forEach(([k, v, d, a], i) => {
    const x = X0 + i * (TW + GAP);
    const tb = bn(1) + Math.round((i * step) / P) * P;
    h += pop(
      t,
      tb,
      `<div class="tile abs" style="left:${x}px;top:520px;height:230px;display:flex;flex-direction:column;justify-content:center;width:${TW}px;text-align:center"><div class="h barlow">${k}</div><div class="n barlow ${a ? "amber" : ""}" style="${String(v).length > 7 ? "font-size:64px" : ""}">${v}</div><div class="d">${d}</div></div>`,
      { x: x + TW / 2, y: 640 },
    );
  });
  return h;
});
// 9. The end card.
bars(OUT, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:860px;top:170px"><img src="../../shared/assets/icon.svg" style="width:200px;height:200px;border-radius:44px"></div>`,
    { y: 270 },
  );
  h += pop(t, b3(0), centerText(`Courtside <span class="amber">GM</span>`, 420, 160), { y: 500 });
  h += slide(t, bn(1), centerText("Play free · courtsidegm.com", 620, 70, "color:#fbbf24"), 0, 20);
  h += slide(
    t,
    bn(Math.min(2, OUTRO - 1)) + (OUTRO < 3 ? 2 * P : 0),
    centerText(`${V.name} · 30+ game modes · every era`, 730, 40, sub),
    0,
    20,
  );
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
  drawPulse(g, 2000, 1160, 1000, 580, 102, (a) => drawCourt(a));
}

// ── Seek ───────────────────────────────────────────────────────────
const stage = document.getElementById("stage");
const fade = document.getElementById("fade");
window.seek = function (time) {
  setBeat(time, kicks, energy);
  drawBg(time);
  const sc = scenes.find((s) => time >= s.t0 && time < s.t1) ?? scenes[scenes.length - 1];
  stage.innerHTML = sc.draw(time);
  stage.style.transform = frameHit();
  fade.style.opacity = time < 0.35 ? 1 - time / 0.35 : time > END - 1.4 ? clamp((time - (END - 1.4)) / 1.3) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
// Render in about six pieces, split on scene lines.
window.SECTIONS = (() => {
  const cuts = [0, barAt(firstDrop), barAt(LINEUP_AT), barAt(CLIMAX), barAt(RC), END];
  const mid = barAt(Math.round((firstDrop + LINEUP_AT) / 2));
  return [...cuts.slice(0, 2), mid, ...cuts.slice(2)].filter((v, i, a) => i === 0 || v > a[i - 1] + 1);
})();
window.PLAN = { NB, firstDrop, draftFrom, LINEUP_AT, SERIES_AT, CLIMAX, RC, OUT, plan: plan.map((x) => x.len) };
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
