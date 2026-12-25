// A 1v1 auction mode's Short (1080x1920, 60 s), laid out on its song's Short edit (music/fits/<song>.js,
// "short"): the same game as the trailer (games/<g>/video.js), cut down. The plan:
//   - bar 0 (two if the bars are short): the mode and its hook, as the music rises in;
//   - a round a bar (two to a bar if there are many), the card and bids on beat 1, the player landing on beat 3;
//   - the lineups, then the series, timed back so the deciding game lands on the Short's last big drop;
//   - the win, then the end card.
const W = 1080,
  H = 1920;
const FIT = window.FITS[V.song];
const FS = FIT.short;
const P = FS.P;
const BAR = 4 * P;
const barAt = (k) => FS.t0 + k * BAR;
const bt = (k) => FS.t0 + k * P;
const on3 = (k) => barAt(k) + 2 * P;
const END = 60.0;
const NB = Math.floor((END - 0.3 - FS.t0) / BAR + 1e-6);
const SECS = FS.sections.filter((s) => s.bar < NB);
const NS = Object.keys(SLOT_XY).length;

// ── Beat clock ─────────────────────────────────────────────────────
const LEVEL = { quiet: 0.35, mid: 0.85, loud: 1.2 };
const beatIndex = (t) => Math.floor((t - FS.t0) / P + 1e-6);
function energy(t) {
  const b = (t - FS.t0) / BAR;
  let e = LEVEL[SECS[0].level];
  for (const s of SECS) if (b >= s.bar) e = LEVEL[s.level];
  if (t < BAR) e *= 0.5 + 0.5 * clamp(t / BAR);
  return e;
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
const centerText = (s, y, size, extra = "") =>
  `<div class="abs barlow" style="left:0;width:${W}px;top:${y}px;text-align:center;font-size:${size}px;line-height:.92;${extra}">${s}</div>`;
const sub = "color:#a3a3a3;text-transform:none;font-family:Geist;font-weight:600";
const stamp = (t, tb, label, color, x, y, size = 120, rot = -8) => {
  const p = popAt(t, tb, 0.16);
  if (p === null) return "";
  const s = 1.9 - 0.9 * p;
  return `<div class="stamp" style="left:${x}px;top:${y}px;font-size:${size}px;color:${color};transform:translate(-50%,-50%) rotate(${rot}deg) scale(${s});opacity:${clamp(p * 2)}">${label}</div>`;
};
const chip = (s, x, y, size = 34, bg = "#f59e0b", fg = "#111") =>
  `<div class="chip abs" style="left:${x}px;top:${y}px;font-size:${size}px;padding:${size * 0.18}px ${size * 0.5}px ${size * 0.08}px;background:${bg};color:${fg};white-space:nowrap">${s}</div>`;
const cchip = (s, y, size = 34, bg, fg) =>
  `<div class="abs" style="left:0;width:${W}px;top:${y}px;display:flex;justify-content:center">${chip(s, 0, 0, size, bg, fg).replace("chip abs", "chip").replace("left:0px;top:0px;", "position:relative;")}</div>`;
const STAMP = {
  won: ["Won", "#fbbf24"],
  lost: ["Lost", "#f87171"],
  tie: ["Tie", "#d4d4d4"],
  steal: ["Steal", "#34d399"],
};
// A mode can rename a stamp (Steal: a pass is just "Won", so "Steal" means a real steal).
Object.assign(STAMP, V.stamps ?? {});
const money = (v) => (typeof v === "number" ? `$${v}` : v);

// ── The plan ───────────────────────────────────────────────────────
const HOOK = BAR < 2 ? 2 : 1;
const ENDCARD = Math.max(2, Math.ceil(5.5 / BAR));
let WIN = Math.max(1, Math.ceil(3.5 / BAR));
const GAMES = V.series.games;
const TO21 = V.series.type === "to21";
const LINEUP = BAR < 2 ? 2 : 1;
// Blacktop: the climb takes the bars a short draft leaves (4-8); a series, a bar a game (two if bars are short).
let SERIESB = TO21
  ? Math.max(4, Math.min(8, Math.floor(60 / BAR) - 2 - 1 - 3 - 1 - V.rounds.length * 2 - (V.pool ? 1 : 0)))
  : Math.ceil((GAMES.length - 1) / (BAR < 2 ? 1 : 2)) + 1;
const CLIMAX = (() => {
  const ok = SECS.filter(
    (s) => s.level === "loud" && s.bar + 1 + WIN + ENDCARD <= NB && s.bar >= HOOK + 5 + LINEUP + SERIESB,
  );
  const c = ok.length ? ok[ok.length - 1].bar : 0;
  const lo = NB - ENDCARD - WIN - 1 - Math.ceil(4 / BAR);
  return c >= lo ? c : NB - ENDCARD - WIN - 1;
})();
WIN = Math.max(WIN, Math.min(3, NB - CLIMAX - 1 - ENDCARD - 1)); // a long tail: more of the win, less end card
const WIN_AT = CLIMAX + 1;
const END_AT = WIN_AT + WIN;
const SERIES_AT = CLIMAX - SERIESB;
const LINEUP_AT = SERIES_AT - LINEUP;
const POOLB = V.pool ? 1 : 0;
const DRAFT = LINEUP_AT - HOOK - POOLB; // bars for the rounds
// The rounds shown: all if they fit a bar each, else two to a bar, else the key ones and the last.
const ROUNDS = V.rounds;
const shown = (() => {
  let idx = ROUNDS.map((_, i) => i);
  const fits = (n, half) => (half ? Math.ceil(n / 2) : n) <= DRAFT;
  if (fits(idx.length, false)) {
    // Spare bars: a second bar for the key rounds, then the rest.
    const lens = idx.map(() => 1);
    let spare = DRAFT - idx.length;
    for (const pref of [(i) => ROUNDS[i].key, () => true])
      idx.forEach((i, n) => {
        if (spare > 0 && lens[n] === 1 && pref(i)) {
          lens[n] = 2;
          spare--;
        }
      });
    return { idx, half: false, lens };
  }
  if (fits(idx.length, true)) return { idx, half: true };
  const keep = new Set(idx.filter((i) => ROUNDS[i].key || i === idx.length - 1));
  for (const i of idx) if (keep.size < DRAFT * 2 && !keep.has(i) && ROUNDS[i].kind !== "tie") keep.add(i);
  idx = idx.filter((i) => keep.has(i)).slice(-(DRAFT * 2));
  return { idx, half: true };
})();
console.log(
  `short bars ${NB}: draft ${HOOK}-${LINEUP_AT} (${DRAFT} bars, ${shown.idx.length} rounds${shown.half ? ", two a bar" : ""}), series ${SERIES_AT}, climax ${CLIMAX}, end ${END_AT}`,
);

// ── Scenes ─────────────────────────────────────────────────────────
const scenes = [];
const bars = (k0, k1, draw) =>
  scenes.push({
    t0: k0 === 0 ? 0 : barAt(k0),
    t1: k1 === null ? END : barAt(k1),
    draw: (t) =>
      draw(
        t,
        (k) => barAt(k0 + k),
        (k) => on3(k0 + k),
      ),
  });

// Your team stands on the bottom half of the background court; theirs on the top for the lineups.
const FT = 19,
  CX0 = 65,
  TOP = 67,
  BOT = 1853;
const LIFT = 70; // clear of YouTube's caption
const SPOT = Object.fromEntries(Object.entries(SLOT_XY).map(([k, [x, y]]) => [k, [x / 10, (y * 47) / 480 + 0.1]]));
const spotXY = (pos, top = true) => [
  CX0 + SPOT[pos][0] * FT,
  top ? TOP + SPOT[pos][1] * FT : BOT - SPOT[pos][1] * FT - LIFT,
];
function team(slots, top = true, pulses = {}, k = NS === 3 ? 2 : 1.75) {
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
const LOG_Y = 128,
  THEM_Y = 262,
  CARD_Y = 418,
  TXT_Y = 730,
  YOU_Y = 808;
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
// The draft log along the top: a jersey per round shown, in the winner's colour.
const LOGC = { won: "#fbbf24", steal: "#34d399", lost: "#f87171", tie: "#737373" };
function draftLog(t, n, tb = -1) {
  const list = shown.idx.map((i) => ROUNDS[i]);
  let h = centerText(V.name + " · draft", LOG_Y - 40, 28, "color:#737373;letter-spacing:.24em");
  const step = Math.min(108, 1000 / list.length),
    sz = step * 0.82,
    x0 = (W - list.length * step) / 2 + (step - sz) / 2;
  list.forEach((r, i) => {
    const x = x0 + i * step;
    if (i >= n) {
      h += `<div class="abs" style="left:${x}px;top:${LOG_Y}px;width:${sz}px;height:${sz * 1.05}px;border-radius:14px;border:3px dashed #4a4a4a;background:rgba(255,255,255,.03)"></div>`;
      return;
    }
    const p = i === n - 1 && tb >= 0 ? (popAt(t, tb, 0.16) ?? 0) : 1;
    const s = 1.6 - 0.6 * p;
    h += `<div class="abs" style="left:${x}px;top:${LOG_Y}px;width:${sz}px;height:${sz * 1.05}px;border-radius:14px;background:#111;border:3px solid ${LOGC[r.kind]};display:flex;align-items:center;justify-content:center;transform:translateY(${-14 * ripple(i)}px) scale(${s});opacity:${clamp(p * 2)};box-shadow:0 0 18px -4px ${LOGC[r.kind]}">${jersey(r.pair ? r.pair[0] : r.name, sz * 0.68)}</div>`;
  });
  return h;
}

// Bar 0: the mode and its hook (the music rises in).
bars(0, HOOK, (t, bn, b3) => {
  let h =
    hit(t, bn(0)) +
    centerText(`Game mode ${String(V.no).padStart(2, "0")}`, LOG_Y, 40, "color:#fbbf24;letter-spacing:.3em");
  h += board(t, {}, {}, { youBudget: V.budgets[0], themBudget: V.budgets[1] });
  h += pop(t, bn(0), centerText(V.name, CARD_Y - 20, V.name.length > 16 ? 104 : V.name.length > 9 ? 150 : 190), {
    y: CARD_Y + 80,
  });
  h += pop(
    t,
    b3(0),
    centerText(
      V.short?.hook ?? V.hook.big,
      CARD_Y + 170,
      (V.short?.hook ?? V.hook.big).length > 14 ? 70 : 96,
      "color:#fbbf24",
    ),
    { y: CARD_Y + 220 },
  );
  if (HOOK > 1)
    h += slide(t, bn(1), centerText(V.short?.line ?? V.hook.line, 1020, 52, sub + ";padding:0 80px"), 0, 16);
  return h;
});

// The rounds.
const slotOf = (final, name) => Object.keys(final).find((k) => final[k] && final[k].name === name);
let youNow = {},
  youCash = V.budgets[0],
  themCash = V.budgets[1];
// Who each player goes to: the winner's (the pair, for Package Deal), or as the round says (Give and Take: the
// better one to the winner, the other to the loser; Steal: whoever stole him).
function landsOf(r, youWin, themWin) {
  const won = r.lands ?? [r.name];
  const you = r.youGets ?? (r.stolenBy === "you" ? [r.name] : r.stolenBy === "them" ? [] : youWin ? won : []);
  const them = r.themGets ?? (r.stolenBy === "them" ? [r.name] : r.stolenBy === "you" ? [] : themWin ? won : []);
  return { you, them };
}
const states = ROUNDS.map((r, i) => {
  const before = { you: { ...youNow }, y$: youCash, t$: themCash };
  const youWin = r.kind === "won" || r.kind === "steal",
    themWin = r.kind === "lost";
  const paid = r.paid ?? 0;
  const ySlots = landsOf(r, youWin, themWin)
    .you.map((n) => slotOf(V.user, n))
    .filter(Boolean);
  for (const s of ySlots) youNow = { ...youNow, [s]: V.user[s] };
  if (youWin) youCash -= paid;
  if (themWin) themCash -= paid;
  if (i === ROUNDS.length - 1) youNow = { ...V.user };
  return {
    before,
    after: { you: { ...youNow }, y$: youCash, t$: themCash },
    ySlots,
    paid,
    youWin,
    themWin,
    last: i === ROUNDS.length - 1,
  };
});
// A round between its card time tc and its landing tl; shown rounds before it are already on the court.
function drawRound(t, i, n, tc, tl, quick, tbids = null) {
  const r = ROUNDS[i],
    st = states[i];
  const show = r.show ?? V.show ?? "sealed";
  const ticker = show === "rising" || show === "falling";
  const landed = t >= tl;
  const S = landed ? st.after : st.before;
  const tb = ticker ? tl : (tbids ?? tc);
  // A ticker round shows each side's final bid only once it lands.
  let h = board(t, S.you, Object.fromEntries(st.ySlots.map((s) => [s, pulseAt(t, tl)])), {
    youBudget: S.y$,
    themBudget: S.t$,
    bids: [money(r.you), money(r.them)],
    tb,
    kind: r.kind,
    youDrop: st.youWin && st.paid ? { amt: st.paid, at: tl } : null,
    themDrop: st.themWin && st.paid ? { amt: st.paid, at: tl } : null,
  });
  if (r.pair) {
    // The pair, stacked between the bid rows (Them ends at THEM_Y + 124, You starts at YOU_Y), each card the same
    // size and clear of both rows and of each other.
    const top = THEM_Y + 124 + 16,
      room = YOU_Y - 16 - top,
      ch = (room - 16) / 2,
      cw = (ch / 333) * 1000,
      cx = (W - cw) / 2;
    h += whip(t, tc, playerCard(r.pair[0], cx, top, cw, { by: false }), 1100, 0.16);
    h += whip(t, tc + 0.1, playerCard(r.pair[1], cx, top + ch + 16, cw, { by: false }), 1100, 0.16);
  } else {
    const lit = tbids ? Math.min(9, Math.floor((t - tc) / P) - 1) : -1;
    // Pick Auction: the pick is up for bid; the player only appears once the winner takes him.
    if (r.pickedBy && t < tl) h += whip(t, tc, pickCard(n + 1, 40, CARD_Y, 1000), 1100, quick ? 0.16 : 0.22);
    else
      h += whip(
        t,
        r.pickedBy ? tl : tc,
        playerCard(r.name, 40, CARD_Y, 1000, { by: false, lit, litKick: BEAT.kick }),
        1100,
        quick ? 0.16 : 0.22,
      );
  }
  // Once it lands: who took the pick, or what he adds to the winner's locker room (one chip, the first).
  if (t >= tl && (r.pickedBy || r.tags?.length)) {
    const g = r.pickedBy
      ? { text: r.pickedBy === "you" ? "Your pick" : "Their pick", bg: r.pickedBy === "you" ? "#f59e0b" : "#404040" }
      : { text: r.tags.map((x) => x.text).join(" · "), bg: r.tags.every((x) => x.good) ? "#34d399" : "#f87171" };
    // On the card's top edge, clear of the row above.
    h += slide(t, tl, cchip(g.text, CARD_Y - 22, 28, g.bg, g.bg === "#404040" ? "#fafafa" : "#0a0a0a"), 0, -12);
  }
  h += draftLog(t, n + 1, tb);
  if (r.trait)
    h += slide(
      t,
      tc + P / 2,
      cchip(
        `${r.trait.emoji} ${r.trait.name} · ${r.trait.chance}%`,
        CARD_Y - 58,
        30,
        r.trait.kind === "buff" ? "#34d399" : "#f87171",
        "#0a0a0a",
      ),
      0,
      12,
    );
  if (r.nominatedBy)
    h += slide(
      t,
      tc,
      cchip(
        `Put up by ${r.nominatedBy}`,
        CARD_Y - 58,
        30,
        r.nominatedBy === "you" ? "#f59e0b" : "#404040",
        r.nominatedBy === "you" ? "#111" : "#fafafa",
      ),
      0,
      -12,
    );
  if (ticker && !landed) {
    const steps = r.steps;
    const t1 = tbids ?? tc + P / 2;
    const dt = Math.min(P / 3, (tl - t1) / Math.max(1, steps.length));
    const k = Math.floor((t - t1) / dt);
    const cur = k < 0 ? null : steps[Math.min(steps.length - 1, k)];
    const price = cur ? cur.price : show === "falling" ? r.open : 0;
    h += centerText(
      `<span style="font-size:.4em;color:#a3a3a3;letter-spacing:.14em">${show === "falling" ? "Price falling" : "Price"}</span> $${price}`,
      TXT_Y - 34,
      92,
      cur && cur.side === "you" ? "color:#fbbf24" : "",
    );
  } else {
    const [lab, col] = STAMP[r.kind];
    const word =
      show === "falling" && r.kind !== "tie"
        ? r.kind === "lost"
          ? "They grab"
          : "Grab!"
        : show === "rising" && r.kind !== "tie"
          ? r.kind === "lost"
            ? "You drop out"
            : "They drop out"
          : lab;
    // A stolen player: the steal takes the stamp's place when he's taken.
    if (!(r.stolenBy && t >= tl))
      h += r.pair
        ? // A pair fills the space between the rows: the stamp goes beside the two cards, on the right.
          stamp(t, tb, word, col, 950, (THEM_Y + 140 + YOU_Y - 16) / 2, word.length > 6 ? 50 : 72, 8)
        : stamp(t, tb, word, col, W / 2, TXT_Y + 34, word.length > 6 ? 64 : 84, r.kind === "lost" ? 3 : -3);
    if (show === "second" && r.pays !== undefined && r.kind !== "tie")
      h += pop(
        t,
        tl,
        cchip(`Pays $${r.pays}`, r.kind === "lost" ? THEM_Y + 120 : YOU_Y - 40, 34, "#34d399", "#06130d"),
        { y: TXT_Y },
      );
  }
  if (r.key) h += hit(t, tb, r.kind === "lost" ? 0.6 : 1);
  if (r.stolenBy && t >= tl)
    h += stamp(
      t,
      tl,
      r.stolenBy === "you" ? "You steal him" : "Stolen",
      r.stolenBy === "you" ? "#34d399" : "#f87171",
      W / 2,
      TXT_Y + 34,
      64,
      r.stolenBy === "you" ? -3 : 3,
    );
  // No "Rosters full" stamp here: it can only sit on the card, the bids or the court's players, and the next scene
  // says "Rosters set." anyway.
  return h;
}
{
  let k = HOOK;
  const list = shown.idx;
  if (POOLB) {
    // Blacktop: the whole pool, a card a beat, stacked from under the title to the bottom without overlapping.
    const POOL_STEP = Math.min(225, 1560 / V.pool.length),
      POOL_W = Math.min(900, ((POOL_STEP - 18) / 333) * 1000);
    bars(k, k + 1, (t, bn, b3) => {
      let h = centerText(V.poolTitle ?? "The pool", 150, 90);
      V.pool.forEach((name, i) => {
        h += whip(
          t,
          bn(0) + (i * 3 * P) / V.pool.length,
          // a card per row, the same size, none covering another
          playerCard(name, (W - POOL_W) / 2, 290 + i * POOL_STEP, POOL_W, { by: false }),
          1100,
          0.16,
        );
      });
      return h;
    });
    k++;
  }
  if (!shown.half)
    list.forEach((i, n) => {
      const len = shown.lens[n];
      const tick = (ROUNDS[i].show ?? V.show) === "rising" || (ROUNDS[i].show ?? V.show) === "falling";
      // Two bars: the card on the first, its honours lighting; the bids on the second.
      bars(k, k + len, (t, bn, b3) =>
        drawRound(t, i, n, bn(0), tick ? b3(len - 1) + P : b3(len - 1), false, len === 2 ? bn(1) : null),
      );
      k += len;
    });
  else
    for (let n = 0; n < list.length; n += 2) {
      const a = list[n],
        b = list[n + 1];
      bars(k, k + 1, (t, bn, b3) =>
        b === undefined || t < b3(0)
          ? drawRound(t, a, n, bn(0), bn(0) + P, true)
          : drawRound(t, b, n + 1, b3(0), b3(0) + P, true),
      );
      k++;
    }
  // Spare bars before the lineups: hold the court.
  if (k < LINEUP_AT) {
    const last = states[ROUNDS.length - 1].after;
    bars(k, LINEUP_AT, (t, bn) => {
      let h = board(t, last.you, {}, { youBudget: last.y$, themBudget: last.t$ });
      h += draftLog(t, shown.idx.length);
      h += pop(t, bn(0), centerText(V.short?.draftLine ?? "Rosters set.", CARD_Y + 60, 120), { y: CARD_Y + 120 });
      return h;
    });
  }
}

// The lineups: theirs on top, yours underneath, the power counting up.
bars(LINEUP_AT, SERIES_AT, (t, bn, b3) => {
  const order = Object.keys(SLOT_XY);
  const pul = {};
  order.forEach((k, i) => (pul[k] = pulseAt(t, bn(0) + (i * 3 * P) / order.length)));
  const u = clamp((t - bn(0)) / (BAR * 0.75));
  const f = (v) => v.toFixed(1);
  const pw = [f(V.power[0] * easeOut(u)), f(V.power[1] * easeOut(u))];
  let h = `<div class="abs" style="left:0;width:${W}px;top:36px;display:flex;justify-content:center">${tab(t < b3(LINEUP - 1) ? "Lineups locked" : V.lineup.header, "position:relative;letter-spacing:.2em;color:#fbbf24", 44)}</div>`;
  h += pop(t, bn(0), team(V.user, false, pul), { y: 1400, from: 0.85 });
  h += pop(t, bn(0), team(V.cpu, true, pul), { y: 480, from: 0.85 });
  const tx = NS === 3 ? "left:50%;transform:translateX(-50%)" : "left:90px";
  h += tab(
    `<span style="color:#a3a3a3">Them</span> ${pw[1]}`,
    `${tx};top:${NS === 3 ? 820 : 840}px;width:340px;box-sizing:border-box`,
    74,
  );
  h += tab(
    `<span style="color:#a3a3a3">You</span> <span class="amber">${pw[0]}</span>`,
    `${tx};top:${NS === 3 ? 950 : 985}px;width:340px;box-sizing:border-box`,
    74,
  );
  return h;
});

// The series, timed back from the climax.
if (TO21) {
  const [fy, ft] = GAMES[0];
  const N = SERIESB;
  const PATH = (() => {
    const out = [[0, 0]];
    for (let i = 1; i < N; i++) {
      const f = i / (N - 1);
      const wob = Math.sin(i * 1.7) * 2.4;
      const [py, pt] = out[i - 1];
      out.push([Math.max(py, Math.round((fy - 1) * f + wob)), Math.max(pt, Math.round(ft * f - wob))]);
    }
    out[N - 1] = [fy - 1, ft];
    for (let i = N - 2; i >= 0; i--) out[i] = [Math.min(out[i][0], out[i + 1][0]), Math.min(out[i][1], out[i + 1][1])];
    return out;
  })();
  const boardS = (t, ys, ts, tb, big = 300) => {
    const pu = pulseAt(t, tb);
    return `<div class="abs barlow" style="left:0;width:${W}px;top:560px;text-align:center;line-height:1;font-size:${big * (1 + 0.05 * pu)}px"><span style="color:#fbbf24">${ys}</span><br><span>${ts}</span></div>
      <div class="abs barlow" style="left:80px;top:${560 + big * 0.35}px;font-size:56px;color:#a3a3a3;letter-spacing:.14em">You</div>
      <div class="abs barlow" style="left:80px;top:${560 + big * 1.35}px;font-size:56px;color:#a3a3a3;letter-spacing:.14em">Them</div>`;
  };
  bars(SERIES_AT, CLIMAX, (t, bn, b3) => {
    const i = Math.max(0, Math.min(N - 1, Math.floor((t - bn(0)) / BAR + 1e-6)));
    let h = pop(t, bn(0), centerText(V.series.title ?? "One game to 21", 300, 110, "color:#fbbf24"), { y: 350 });
    h += boardS(t, ...PATH[i], bn(i));
    if (i === N - 1) h += pop(t, b3(N - 1), centerText("Next bucket wins", 1360, 80), { y: 1400 });
    return h;
  });
  bars(CLIMAX, WIN_AT, (t, bn) => {
    let h = hit(t, bn(0)) + centerText(V.series.title ?? "One game to 21", 300, 110, "color:#fbbf24");
    h += pop(t, bn(0), boardS(t, fy, ft, bn(0), 340), { y: 900, from: 1.6, dur: 0.16 });
    return h;
  });
} else {
  const n = GAMES.length;
  const perBar = BAR < 2 ? 1 : 2;
  const rows = (t, upTo, at) => {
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
    return { h, w, l };
  };
  const gameAt = (bn, i) => bn(Math.floor(i / perBar)) + (i % perBar) * 2 * P;
  bars(SERIES_AT, CLIMAX, (t, bn, b3) => {
    let h = pop(t, bn(0), centerText("The series", 200, 170), { y: 280 });
    const r = rows(t, n - 1, (i) => gameAt(bn, i));
    h += r.h;
    const leadBar = SERIESB - 1;
    if (t >= bn(leadBar)) {
      const build = clamp((t - bn(leadBar)) / BAR);
      h = `<div class="abs" style="inset:0;opacity:${0.22 - 0.08 * build}">${h}</div>`;
      h += pop(t, bn(leadBar), centerText(`Game ${n}`, 620, 240, "color:#fbbf24"), { y: 760, from: 1.5, dur: 0.18 });
      h = `<div class="abs" style="inset:0;transform:scale(${1 + 0.06 * build})">${h}</div>`;
    }
    return h;
  });
  bars(CLIMAX, WIN_AT, (t, bn, b3) => {
    let h = hit(t, bn(0));
    h += pop(t, bn(0), centerText(`Game ${n}`, 470, 150, "color:#fbbf24;letter-spacing:.2em"), { y: 540 });
    const [a, b] = GAMES[n - 1];
    h += pop(t, bn(0), centerText(`<span class="amber">${a}</span><br>${b}`, 680, 340), {
      y: 1000,
      from: 1.6,
      dur: 0.16,
    });
    const fx = V.series.notes?.[n - 1];
    if (fx) h += slide(t, b3(0), centerText(fx.text, 1420, 50, `color:${fx.good ? "#34d399" : "#f87171"}`), 0, 16);
    return h;
  });
}
// The win.
bars(WIN_AT, END_AT, (t, bn, b3) => {
  let h = hit(t, bn(0));
  // As big as fits the width: 200 px, less for a long line.
  const wsz = Math.min(200, Math.floor(2100 / Math.max(...V.win.title.split("<br>").map((x) => x.length))));
  h += pop(t, bn(0), centerText(V.win.title, 460, wsz), { y: 660, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), V.win.stamp, "#fbbf24", W / 2, 1060, 220, -6) + hit(t, b3(0), 0.6);
  if (V.short?.winLine ?? V.win.line)
    h += slide(
      t,
      WIN > 1 ? bn(1) : b3(0) + P,
      centerText(V.short?.winLine ?? V.win.line, 1260, 66, "padding:0 60px"),
      0,
      20,
    );
  let c = "";
  const dt = t - bn(0);
  for (let i = 0; i < 70 && dt >= 0; i++) {
    const r = (q) => (((Math.sin(i * 127.1 + q * 311.7) * 43758.5453) % 1) + 1) % 1;
    const x = r(1) * W + Math.sin(dt * 3 + i) * 30;
    const y = -60 + r(2) * -500 + dt * (480 + r(3) * 300);
    const col = ["#fbbf24", "#f59e0b", "#ffffff", "#fde68a"][i % 4];
    c += `<div class="abs" style="left:${x}px;top:${y}px;width:${10 + r(4) * 10}px;height:${18 + r(5) * 12}px;background:${col};transform:rotate(${dt * 300 * (r(6) - 0.5) + r(7) * 180}deg)"></div>`;
  }
  return c + h;
});
// The end card.
bars(END_AT, null, (t, bn, b3) => {
  let h = pop(
    t,
    bn(0),
    `<div class="abs" style="left:400px;top:330px"><img src="../../shared/assets/icon.svg" style="width:280px;height:280px;border-radius:60px;box-shadow:0 30px 120px rgba(245,158,11,.4)"></div>`,
    { y: 470 },
  );
  h += pop(t, b3(0), centerText(`Courtside<br><span class="amber">GM</span>`, 680, 240), { y: 900 });
  h += slide(t, bn(1), centerText("Play free", 1150, 100, "color:#fbbf24"), 0, 20);
  h += slide(t, bn(1), centerText("courtsidegm.com", 1265, 100), 0, 20);
  h += slide(t, b3(1), centerText(`${V.name} · 30+ game modes`, 1410, 52, sub), 0, 20);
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
  if (t < barAt(LINEUP_AT)) {
    drawCourt(base, 0, 1000);
    drawCourt(lit, 1000, 2000);
  } else if (t < barAt(SERIES_AT)) drawCourt(0.5 + 0.3 * kick * E);
  else drawCourt(base);
  drawPulse(g, 1160, 2000, 580, 1000, 114, (a) => drawCourt(a));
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
  bg.style.transform = stage.style.transform;
  fade.style.opacity = time > END - 1.3 ? clamp((time - (END - 1.3)) / 1.2) : 0;
  return Promise.all([...document.images].map((i) => (i.complete ? Promise.resolve() : i.decode().catch(() => {}))));
};
window.SECTIONS = [0, barAt(Math.round(LINEUP_AT / 2)), barAt(LINEUP_AT), barAt(CLIMAX), END];
window.PLAN = { NB, LINEUP_AT, SERIES_AT, CLIMAX, WIN_AT, END_AT, BAR, t0: FS.t0 };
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
