// An explainer trailer (2:00), for modes shown step by step rather than as one played game: the daily puzzles,
// the group modes, Story Mode's teaser. From the teaser's parts. games/<g>/video.js (window.V) gives the cold open's
// lines, the title tiles, the hook, the steps (each a label along the top, a headline, a line under it, and either
// an icon or a row of player cards: miniCard in shared/components.js), the climax (V.climax: a big word and a
// stamp), the win, the recap and the Short's words.
// (2:00) (Gauntlet, Cinderella, Survivor), from the auction trailer's parts, laid out on its song. games/<g>/video.js says what to show (window.V: the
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
// 1. A cold open (V.cold.lines): the idea in a few words, a line a bar, from the first frame.
const COLD = firstDrop - TITLE;
scenes.push({
  t0: 0,
  t1: barAt(COLD),
  n0: 0,
  draw: (t) => {
    let h = wordmark();
    V.cold.lines.forEach((ln, k) => {
      const at = k === 0 ? 0.02 : barAt(Math.min(COLD - 1, k));
      h += pop(
        t,
        at,
        centerText(ln, 260 + k * 190, k === 0 ? 150 : 120, k === V.cold.lines.length - 1 ? "color:#fbbf24" : ""),
        {
          y: 330 + k * 190,
          from: 1.4,
          dur: 0.16,
        },
      );
    });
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
bars(firstDrop, firstDrop + HOOK, (t, bn, b3) => {
  let h = hit(t, bn(0));
  h += pop(t, bn(0), centerText(V.hook.big, 230, V.hook.size ?? 260), { y: 380, from: 1.6, dur: 0.16 });
  h += slide(t, b3(0), centerText(V.hook.line, 600, 90), 0, 30);
  if (V.hook.small) h += slide(t, bn(HOOK - 1) + (HOOK > 1 ? 0 : 3 * P), centerText(V.hook.small, 760, 46, sub), 0, 20);
  return h;
});

// ── The seasons ─────────────────────────────────────────────────────
// V.seasons: what a franchise goes through, a season at a time ({no, a, b, icon}). They share the bars from
// the hook to the climax; on the climax, the mode's name and "coming soon".
const draftFrom = firstDrop + HOOK;
const SEAS = V.steps ?? V.seasons;
const per = Math.floor((CLIMAX - draftFrom) / SEAS.length);
const plan = SEAS.map((s, i) => ({
  i,
  bar: draftFrom + i * per,
  len: i === SEAS.length - 1 ? CLIMAX - draftFrom - i * per : per,
}));
console.log(
  `bars ${NB}: drop ${firstDrop}, seasons ${draftFrom}-${CLIMAX} (${per} each), climax ${CLIMAX}, outro ${OUT}`,
);
// The years along the top, the current one lit.
function years(t, cur, at) {
  const n = SEAS.length,
    W0 = 1200,
    x0 = (1920 - W0) / 2,
    step = W0 / n;
  let h = "";
  for (let i = 0; i < n; i++) {
    const now = i === cur,
      done = i < cur;
    const pu = now ? pulseAt(t, at) : 0;
    h += `<div class="abs barlow" style="left:${x0 + i * step}px;width:${step}px;top:40px;text-align:center;font-size:${now ? 40 : 30}px;letter-spacing:.12em;color:${now ? "#fbbf24" : done ? "#a3a3a3" : "#3f3f46"};transform:scale(${1 + 0.25 * pu})">${SEAS[i].label ?? `Season ${i + 1}`}</div>`;
  }
  return h;
}
for (const x of plan)
  bars(x.bar, x.bar + x.len, (t, bn, b3) => {
    const s = SEAS[x.i];
    let h = wordmark() + years(t, x.i, bn(0));
    h += hit(t, bn(0), 0.5);
    if (s.cards) return h + stepCards(t, s, x, bn, b3);
    h += pop(t, bn(0), centerText(`<span style="font-size:.5em">${s.icon}</span>`, s.points ? 110 : 170, 220), {
      y: s.points ? 220 : 280,
      from: 1.5,
      dur: 0.16,
    });
    const pts = s.points ?? [];
    // With points the icon and headline sit higher, and the points stack under the line, one every other bar.
    const up = pts.length ? 90 : 0;
    h += pop(t, x.len > 1 ? b3(0) : bn(0) + P, centerText(s.a, 470 - up, 130), { y: 540 - up, from: 1.4, dur: 0.16 });
    if (s.b) h += slide(t, x.len > 1 ? bn(1) : b3(0), centerText(s.b, 660 - up, 60, "color:#d4d4d4"), 0, 20);
    const every = Math.max(1, Math.floor((x.len - 2) / Math.max(1, pts.length)));
    pts.forEach((pt, k) => {
      const chipH = chip(pt, 0, 0, 52, "#1f1f1f", "#fafafa")
        .replace("chip abs", "chip")
        .replace("left:0px;top:0px;", "position:relative;border:2px solid #3f3f46;");
      const row = `<div class="abs" style="left:0;width:1920px;top:${700 + k * 88}px;display:flex;justify-content:center">${chipH}</div>`;
      h += slide(t, bn(Math.min(x.len - 1, 2 + k * every)), row, 0, 16);
    });
    return h;
  });
// A step with player cards: the headline on beat 1, the cards in one or two rows of up to five (all the same
// size) a half-beat apart, then on the step's turn (bar 2, or beat 3 of a one-bar step) the turn: hidden cards
// shown, the picked ones lit, the rest dimmed, the stamps and the big line; the line under it last.
function stepCards(t, s, x, bn, b3) {
  // The turn at the step's middle bar: the cards get time to land and be read before anything changes.
  const turn = x.len > 1 ? bn(Math.max(1, Math.floor(x.len / 2))) : b3(0);
  const turned = t >= turn;
  const n = s.cards.length,
    per = Math.min(5, n),
    rows = Math.ceil(n / per),
    GAP = 34,
    w = Math.min(300, Math.floor((1760 - (per - 1) * GAP) / per), rows > 1 ? 196 : 300),
    hgt = (w * 380) / 300;
  const top = rows > 1 ? 210 : 270;
  let h = pop(t, bn(0), centerText(s.a, 120, s.a.length > 26 ? 80 : 96), { y: 170, from: 1.3, dur: 0.16 });
  s.cards.forEach((c0, i) => {
    const row = Math.floor(i / per),
      inRow = Math.min(per, n - row * per),
      col = i - row * per;
    const x0 = (1920 - (inRow * w + (inRow - 1) * GAP)) / 2;
    const cx = x0 + col * (w + GAP),
      cy = top + row * (hgt + 50);
    const c = turned
      ? { ...c0, ...(c0.after ?? {}), hide: c0.after?.hide ?? (c0.reveal ? false : c0.hide) }
      : { ...c0, hide: c0.hide || c0.reveal };
    const at = bn(0) + P * Math.min(3, 0.5 + i * (n > 6 ? 0.25 : 0.5));
    const lift = turned && c0.after?.glow ? 1.06 : 1;
    h += pop(
      t,
      at,
      `<div class="abs" style="left:0;top:0;width:1920px;height:1080px;transform-origin:${cx + w / 2}px ${cy + hgt / 2}px;transform:scale(${lift})">${miniCard(c, cx, cy, w)}</div>`,
      {
        x: cx + w / 2,
        y: cy + hgt / 2,
        from: 0.7,
        dur: 0.16,
      },
    );
  });
  const below = top + rows * (hgt + 50) + 6; // under the last row's price tags
  if (s.big)
    h += pop(t, turn, centerText(s.big, below, rows > 1 ? 70 : 84, `color:${s.bigColor ?? "#fbbf24"}`), {
      y: below + 40,
      from: 1.4,
      dur: 0.16,
    });
  if (s.big) h += hit(t, turn, 0.5);
  if (s.b)
    h += slide(
      t,
      x.len > 2 ? turn + BAR : x.len > 1 ? turn + 2 * P : turn + P,
      centerText(s.b, s.big ? below + 104 : below + 10, 48, "color:#d4d4d4"),
      0,
      16,
    );
  return h;
}
// The climax: the name, and "coming soon" (or V.climax: a big word and a stamp).
bars(CLIMAX, CLIMAX + DEC, (t, bn, b3) => {
  let h = hit(t, bn(0));
  const C = V.climax ?? { big: V.name, stamp: "Coming soon" };
  h += pop(t, bn(0), centerText(C.big, 260, C.size ?? 280), { y: 400, from: 1.7, dur: 0.16 });
  h += stamp(t, b3(0), C.stamp, C.stampColor ?? "#fbbf24", 960, 720, 140, -6) + hit(t, b3(0), 0.6);
  return h;
});

// 7. After the climax: the promise.
bars(CLIMAX + DEC, CLIMAX + DEC + WIN, (t, bn, b3) => {
  let h = pop(t, bn(0), centerText(V.win.title, 200, 170), { y: 300 });
  if (V.win.line) h += slide(t, b3(0), centerText(V.win.line, 480, 64, "color:#d4d4d4"), 0, 20);
  if (V.win.stamp !== null) h += stamp(t, bn(1), V.win.stamp ?? "Coming soon", "#fbbf24", 960, 760, 110, -6);
  return h;
});
// 8. The recap: the title, then the tiles, spread over its bars.
const RC = CLIMAX + DEC + WIN;
bars(RC, OUT, (t, bn, b3) => {
  let h = slide(
    t,
    bn(0),
    centerText(V.recap.label ?? "The recap", 170, 48, "letter-spacing:.3em;color:#fbbf24"),
    0,
    -20,
  );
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
  const mid = barAt(Math.round((draftFrom + CLIMAX) / 2));
  return [0, barAt(firstDrop), mid, barAt(CLIMAX), barAt(RC), END].filter((v, i, a) => i === 0 || v > a[i - 1] + 1);
})();
window.PLAN = { NB, firstDrop, draftFrom, CLIMAX, RC, OUT, plan };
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
