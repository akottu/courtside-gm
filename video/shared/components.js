// Courtside GM trailer v3: the game's pieces drawn from scratch, modelled on the site (no screenshots).
const PL = window.PLAYERS;
const posLine = (p) => `${p.pos.join("/")} · ${p.year} · ${p.team}`;
const jersey = (name, size) => `<div class="jz" style="width:${size}px;height:${size}px">${PL[name].svg}</div>`;
const ratingNum = (p, size) =>
  `<span class="tiernum" style="font-size:${size}px;background-image:${p.grad}">${p.rating}</span>`;

// The draft card: tier-metal border, jersey, name, line, honours, rating. `lit` = index of the chip lit up.
function playerCard(name, x, y, w, { lit = -1, litKick = 0, glow = 1, dw = 1000, by = true } = {}) {
  const p = PL[name];
  const s = w / dw; // laid out dw px wide, then scaled
  const chips = p.chips
    .map((c, i) => {
      const on = i <= lit;
      const sc = i === lit ? 1 + 0.12 * litKick : 1;
      return `<span class="pchip${on ? " on" : ""}" style="transform:scale(${sc})">${c}</span>`;
    })
    .join("");
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${dw}px;transform-origin:0 0;transform:scale(${s})">
    <div class="pcard" style="transform:scale(${1 + 0.014 * BEAT.E * BEAT.kick});background-image:linear-gradient(to bottom,#171717,#0a0a0a),${p.grad};box-shadow:0 0 ${46 * glow * (1 + 0.5 * BEAT.E * BEAT.kick)}px -6px ${p.color}aa,0 30px 80px rgba(0,0,0,.7)">
      ${jersey(name, 170)}
      <div class="pmid">
        <div class="pname">${p.name}</div>
        <div class="pline">${posLine(p)}</div>
        ${p.chips.length ? `<div class="pchips">${chips}</div>` : ""}
        ${by && p.by ? `<div class="pby">${p.by}</div>` : ""}
      </div>
      <div class="prate">${ratingNum(p, 120)}</div>
    </div></div>`;
}

// A small player card for the explainer trailers (puzzles, group modes): jersey, name, rating, and a tag on its
// bottom edge (a price, a bid, a power). Every one the same size: 300 x 380 at w = 300. c = {name, tag, tagColor,
// hide (a "?" in his place), color (the border; his tier's by default)}.
function miniCard(c, x, y, w = 300) {
  const p = PL[c.name];
  const s = w / 300;
  const hide = c.hide;
  const col = c.color ?? (hide ? "#52525b" : p.color);
  const nm = hide ? "?" : p.name;
  const nsize = nm.length > 18 ? 30 : nm.length > 13 ? 34 : 40;
  const tag = c.tag
    ? `<div style="position:absolute;left:0;right:0;bottom:-24px;display:flex;justify-content:center"><span class="chip" style="position:relative;font-size:32px;padding:6px 18px 2px;background:${c.tagColor ?? "#f59e0b"};color:${c.tagFg ?? "#0a0a0a"};white-space:nowrap">${c.tag}</span></div>`
    : "";
  const shirt = hide
    ? `<div style="width:150px;height:150px;border-radius:28px;background:#1f1f23;border:3px dashed #52525b;display:flex;align-items:center;justify-content:center;font-family:Barlow;font-weight:700;font-size:110px;color:#a1a1aa">?</div>`
    : jersey(c.name, 150);
  const rate = hide
    ? `<span class="tiernum" style="font-size:64px;background-image:linear-gradient(110deg,#a1a1aa,#fafafa,#a1a1aa)">?</span>`
    : ratingNum(p, 64);
  return `<div class="abs" style="left:${x}px;top:${y}px;width:300px;height:380px;transform-origin:0 0;transform:scale(${s})">
    <div style="position:absolute;inset:0;border-radius:26px;border:3px solid ${col};background:linear-gradient(to bottom,#171717,#0a0a0a);box-shadow:0 0 ${c.glow ? 60 : 30}px -8px ${c.glow ? "#fbbf24" : col}${c.glow ? "" : "88"},0 24px 60px rgba(0,0,0,.6);opacity:${c.dim ? 0.35 : 1}">
      <div style="position:absolute;left:0;right:0;top:22px;display:flex;justify-content:center">${shirt}</div>
      <div class="barlow" style="position:absolute;left:12px;right:12px;top:184px;height:76px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:${nsize}px;line-height:1.05;color:#fafafa">${nm}</div>
      <div style="position:absolute;left:0;right:0;top:266px;text-align:center;font-family:Geist;font-weight:900">${rate}</div>
      ${tag}
    </div>
    ${c.mark ? `<div class="stamp" style="left:150px;top:150px;font-size:60px;color:${c.markColor ?? "#fbbf24"};transform:translate(-50%,-50%) rotate(-8deg)">${c.mark}</div>` : ""}
  </div>`;
}

// Pick Auction: the card before anyone's taken: the pick itself is up for bid. Same frame and size as a player's.
function pickCard(no, x, y, w) {
  const s = w / 1000;
  return `<div class="abs" style="left:${x}px;top:${y}px;width:1000px;transform-origin:0 0;transform:scale(${s})">
    <div class="pcard" style="transform:scale(${1 + 0.014 * BEAT.E * BEAT.kick});background-image:linear-gradient(to bottom,#171717,#0a0a0a),linear-gradient(110deg,#78716c,#fbbf24,#fafafa,#fbbf24,#78716c);box-shadow:0 0 46px -6px #fbbf24aa,0 30px 80px rgba(0,0,0,.7)">
      <div class="jz" style="width:170px;height:170px;display:flex;align-items:center;justify-content:center;font-family:Barlow;font-weight:700;font-size:118px;color:#fbbf24">#${no}</div>
      <div class="pmid">
        <div class="pname">Pick ${no}</div>
        <div class="pline">The winner takes anyone left</div>
        <div class="pchips"><span class="pchip on">Any player</span><span class="pchip">Any position</span></div>
      </div>
      <div class="prate"><span class="tiernum" style="font-size:120px;background-image:linear-gradient(110deg,#a3a3a3,#fafafa,#a3a3a3)">?</span></div>
    </div></div>`;
}

// The bid result: who bid what and who gets him.
const VERDICT = {
  won: ["You win the bid!", "#fbbf24"],
  lost: ["They win the bid.", "#f87171"],
  tie: ["Tied: back in the pool.", "#a3a3a3"],
  steal: ["You win the bid!", "#fbbf24"],
};
function bidResult(name, you, cpu, kind, x, y, w) {
  const s = w / 1000;
  const [msg, col] = VERDICT[kind];
  const youWin = kind === "won" || kind === "steal";
  const cpuWin = kind === "lost";
  // The winning number in the winner's colour, glowing; the other grey.
  const big = (v, win) =>
    `<div class="rnum" style="color:${win ? WIN_COL[kind] : "#737373"};${win ? `text-shadow:0 0 34px ${WIN_COL[kind]}` : ""}">${v}</div>`;
  return `<div class="abs" style="left:${x}px;top:${y}px;width:1000px;transform-origin:0 0;transform:scale(${s})">
    <div class="rcard">
      <div class="rhead">${jersey(name, 64)}<span>${PL[name].name}</span></div>
      <div class="rrow">
        <div class="rcol"><div class="rlab">You</div>${big(you, youWin)}</div>
        <div class="rvs">vs</div>
        <div class="rcol"><div class="rlab">Them</div>${big(cpu, cpuWin)}</div>
      </div>
      <div class="rmsg" style="color:${col}">${msg}</div>
    </div></div>`;
}

// ── Motion on the beat, piece by piece ───────────────────────────
// The frame stays still (it only punches on a hit); the pieces move instead: players hop together on every
// beat, the card breathes, the draft log ripples on each bar, sparks rise and burst on each bar.
// seek calls setBeat before drawing.
let BEAT = { k: 0, kick: 0, barKick: 0, E: 0, sinceBar: 9, beats: [] };
function setBeat(t, kicksFn, energyFn) {
  const kk = kicksFn(t);
  const E = Math.min(1.2, Math.max(0, energyFn(t)));
  const since = -0.09 * Math.log(Math.max(kk.kick, 1e-12)); // time since this beat
  // The last few beats, for the pulse rings: how long ago, and whether each was a bar's downbeat.
  const beats = [0, 1, 2, 3].map((j) => {
    const age = since + j * P;
    return { age, bar: kicksFn(t - age + 0.001).barKick > 0.5, E: Math.min(1.2, energyFn(t - age + 0.001)) };
  });
  BEAT = {
    ...kk,
    t,
    E,
    sinceBar: kk.barKick > 1e-4 ? -0.14 * Math.log(kk.barKick) : 9,
    beats,
  };
}
// Players hop together on the beat, but only two a side each beat, picked at random (seeded by the beat, so
// every render of a frame is the same).
// A template can set window.SLOT_XY first for another set of spots (Blacktop: G, W, B).
const HOP_POS = Object.keys(window.SLOT_XY ?? { PG: 0, SG: 0, SF: 0, PF: 0, C: 0 });
function hoppers(k, side) {
  const r = (n) => (((Math.sin(k * 12.9898 + (side === "them" ? 4.1 : 0) + n * 78.233) * 43758.5453) % 1) + 1) % 1;
  const n = HOP_POS.length;
  const a = Math.floor(r(1) * n);
  const b = (a + 1 + Math.floor(r(2) * (n - 1))) % n;
  return [HOP_POS[a], HOP_POS[b]];
}
const hopOf = (side = "you", pos = "") => (hoppers(BEAT.k, side).includes(pos) ? 10 * BEAT.E * BEAT.kick : 0);
// The i-th piece of a row, a wave that runs left to right just after each downbeat.
function ripple(i, gap = 0.035) {
  const d = BEAT.sinceBar - i * gap;
  return d < 0 || d > 0.6 ? 0 : BEAT.E * Math.exp(-d / 0.09);
}
// A piece flying in from the right at tb (a new card each round), landing with a small overshoot.
function whip(t, tb, html, dist = 900, dur = 0.2) {
  if (t < tb) return "";
  const u = clamp((t - tb) / dur);
  const x = dist * (1 - back(u));
  return `<div class="abs" style="inset:0;transform:translateX(${x}px) skewX(${-10 * (1 - u)}deg);opacity:${clamp(u * 3)}">${html}</div>`;
}
// The heartbeat: rings of light leave the court's centre circle on the drums and roll out across the floor,
// lighting the court lines as they pass. It follows the music, not a metronome: each ring is as big, bright and
// far-reaching as its drum hit is hard, the circle glows with how loud the music is, and quiet parts barely
// move. The template loads its soundtrack's music/env/<track>.js (tools/audio_env.py); window.AUDIO_OFFSET is
// how far the template's clock runs behind the audio (a Short that opens before its t = 0).
// (cx, cy, r0): the centre circle on the background canvas; drawLit(alpha) draws the court's lines.
const AENV = typeof window !== "undefined" ? window.AUDIO_ENV : null;
const audioT = () => BEAT.t + ((typeof window !== "undefined" && window.AUDIO_OFFSET) || 0);
function loudAt(at) {
  if (!AENV) return BEAT.E * 0.6;
  return (AENV.loud[Math.max(0, Math.floor(at * AENV.fps))] ?? 0) / 255;
}
// The drum hits in (at - span, at], newest first, as {age, s}.
function hitsBefore(at, span) {
  if (!AENV) return BEAT.beats.filter((b) => b.age <= span).map((b) => ({ age: b.age, s: (b.bar ? 1 : 0.45) * b.E }));
  const H = AENV.hits;
  let lo = 0,
    hi = H.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (H[m][0] <= at) lo = m + 1;
    else hi = m;
  }
  const out = [];
  for (let k = lo - 1; k >= 0 && at - H[k][0] <= span; k--) out.push({ age: at - H[k][0], s: H[k][1] });
  return out;
}
function drawPulse(ctx, w, h, cx, cy, r0, drawLit) {
  const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const at = audioT();
  const hits = hitsBefore(at, 1.3);
  // The circle glows with the music's loudness, and flashes on each hit.
  const flash = Math.max(0.35 * Math.pow(loudAt(at), 1.5), ...hits.map(({ age, s }) => s * Math.exp(-age / 0.16)));
  if (flash > 0.02) {
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, r0 * (1.2 + 0.5 * flash));
    grd.addColorStop(0, `rgba(251,191,36,${0.55 * flash})`);
    grd.addColorStop(0.7, `rgba(251,160,30,${0.2 * flash})`);
    grd.addColorStop(1, "rgba(251,160,30,0)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, r0 * (1.2 + 0.5 * flash), 0, 6.283);
    ctx.fill();
  }
  for (const { age, s } of hits) {
    const life = 0.45 + 0.8 * s;
    if (age > life || s < 0.05) continue;
    const u = age / life;
    const r = r0 + (reach - r0) * (0.2 + 0.8 * s) * (1 - Math.pow(1 - u, 2));
    const a = (0.2 + 0.8 * s) * Math.pow(1 - u, 1.6);
    const band = 25 + 60 * s;
    // The court lines light up inside the ring's band.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, 6.283);
    ctx.arc(cx, cy, Math.max(0, r - band), 0, 6.283, true);
    ctx.clip();
    drawLit(Math.min(1, 0.95 * a));
    ctx.restore();
    // The ring itself, glowing.
    ctx.save();
    ctx.shadowColor = "rgba(251,191,36,.9)";
    ctx.shadowBlur = 10 + 28 * s;
    ctx.strokeStyle = `rgba(253,224,140,${Math.min(0.95, 0.75 * a)})`;
    ctx.lineWidth = (3 + 8 * s) * (1 - 0.6 * u);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 6.283);
    ctx.stroke();
    ctx.restore();
  }
}

// ── Big-moment hits ────────────────────────────────────────────────
// The whole frame punches once on the moments that matter (the drop, "Sold", a steal, Game 7, the win), and
// stays still the rest of the time. Scenes call hit(t, tb) as they draw (it returns "", so h += hit(...)
// works); seek reads frameHit() after drawing and scales the stage by it.
let HIT = 0;
function hit(t, tb, strength = 1) {
  if (t >= tb) HIT = Math.max(HIT, strength * Math.exp(-(t - tb) / 0.22));
  return "";
}
function frameHit() {
  const k = HIT;
  HIT = 0;
  return k < 0.01 ? "none" : `scale(${1 + 0.06 * k}) rotate(${-0.9 * k}deg)`;
}

// ── Bids revealed (both templates) ─────────────────────────────────
// Who won a round, and in what colour: you in gold (green for a steal), them in red, a tie in grey.
const WIN_COL = { won: "#fbbf24", steal: "#34d399", lost: "#f87171", tie: "#a3a3a3" };
const winner = (kind) => (kind === "won" || kind === "steal" ? "you" : kind === "lost" ? "them" : null);
// One side's bid. Sealed ("?") until tb, when both slam in at once; a beat later the winner's number lights up
// in its colour, pulses and throws a ring (like a player landing on the court), and the loser's goes grey.
// Needs the page's clamp, easeOut, popAt and pulseAt.
function bidNum(t, tb, value, side, kind) {
  if (t < tb) return `<span style="color:#525252">?</span>`;
  const p = popAt(t, tb, 0.14) ?? 0;
  const won = winner(kind) === side;
  const settle = tb + 0.14;
  const pu = won ? pulseAt(t, settle) : 0;
  const s = (2.1 - 1.1 * p) * (1 + 0.22 * pu);
  const fade = clamp((t - settle) / 0.2);
  const col = won ? WIN_COL[kind] : t < settle ? "#fafafa" : `rgba(115,115,115,${1 - 0.2 * fade})`;
  const glow = won && t >= settle ? `text-shadow:0 0 ${18 + 40 * pu}px ${WIN_COL[kind]}` : "";
  let ring = "";
  if (won && t >= settle && t < settle + 0.5) {
    const u = (t - settle) / 0.5;
    const d = 0.6 + 1.4 * easeOut(u);
    ring = `<span style="position:absolute;left:50%;top:50%;width:1.3em;height:1.3em;border-radius:50%;border:.05em solid ${WIN_COL[kind]};transform:translate(-50%,-50%) scale(${d});opacity:${1 - u}"></span>`;
  }
  const small = value === "Pass" ? "font-size:.55em;letter-spacing:.06em;" : "";
  return `<span style="position:relative;display:inline-block;transform:scale(${s});opacity:${clamp(p * 2)};color:${col};${glow};${small}">${value}${ring}</span>`;
}
// Money leaving a budget: "−$9" floats up from it and fades.
function spendFloat(t, drop) {
  if (!drop || !drop.amt || t < drop.at || t > drop.at + 0.9) return "";
  const u = (t - drop.at) / 0.9;
  return `<span style="position:absolute;left:100%;top:${-8 - 24 * u}px;margin-left:18px;font-size:.62em;color:#f87171;opacity:${clamp(2.5 - 2.5 * u)};white-space:nowrap">−$${drop.amt}</span>`;
}
// Sunk Cost: money a side loses on a bid it didn't win, "−$9" in orange, floating up the same way.
function burnFloat(t, drop) {
  if (!drop || !drop.amt || t < drop.at || t > drop.at + 1.1) return "";
  const u = (t - drop.at) / 1.1;
  return `<span style="position:absolute;left:100%;top:${-8 - 28 * u}px;margin-left:18px;font-size:.62em;color:#fb923c;opacity:${clamp(2.5 - 2.5 * u)};white-space:nowrap;text-shadow:0 0 18px rgba(251,146,60,.6)">−$${drop.amt}</span>`;
}
// A Short's bid row: one side's name, money left and bid. Them on top, you underneath, nearest your court.
// bid: null for an empty slot; tb: when the bids show; drop: {amt, at} when this side pays.
function bidRow(
  t,
  { who, y, budget, bid = null, tb = Infinity, kind = null, drop = null, burn = null, x = 70, w = 940 },
) {
  const you = who === "you";
  const lit = bid !== null && t >= tb + 0.14 && winner(kind) === who;
  const pu = lit ? pulseAt(t, tb + 0.14) : 0;
  const ring = lit ? WIN_COL[kind] : "rgba(251,191,36,.18)";
  const glow = lit ? `,0 0 ${24 + 60 * pu}px -6px ${WIN_COL[kind]}` : "";
  return `<div class="abs barlow" style="left:${x}px;top:${y}px;width:${w}px;height:124px;box-sizing:border-box;border-radius:24px;background:rgba(7,7,7,.92);box-shadow:0 0 0 3px ${ring}${glow};display:flex;align-items:center;padding:8px 34px 0;line-height:1">
    <span style="font-size:66px;color:#a3a3a3;width:180px">${you ? "You" : "Them"}</span>
    <span style="position:relative;font-size:74px;color:${you ? "#fbbf24" : "#fafafa"}">$${budget}<span style="font-size:38px;color:#8a8a8a;margin-left:12px;letter-spacing:.08em">left</span>${spendFloat(t, drop)}${burnFloat(t, burn)}</span>
    <span style="flex:1"></span>
    ${bid === null ? "" : `<span style="font-size:34px;color:#737373;letter-spacing:.14em;margin-right:18px">Bid</span><span style="width:210px;text-align:center;font-size:104px">${bidNum(t, tb, bid, who, kind)}</span>`}
  </div>`;
}
// The trailer's version: each side's bid over its own court (you on the left, them on the right), the label and
// the amount on one line.
function sideBids(t, tb, you, them, kind, lx, rx, y, size = 96) {
  const one = (x, label, v, side) =>
    `<div class="abs barlow" style="left:${x - 260}px;top:${y + size * 0.75}px;width:520px;height:${size * 0.86}px;display:flex;align-items:center;justify-content:center;gap:${size * 0.22}px;line-height:1;white-space:nowrap"><span style="font-size:${size * 0.42}px;color:#a3a3a3;letter-spacing:.14em;padding-top:${size * 0.06}px">${label}</span><span style="font-size:${size * 0.86}px;min-width:${size * 1.4}px;text-align:center">${bidNum(t, tb, v, side, kind)}</span></div>`;
  return one(lx, "You bid", you, "you") + one(rx, "They bid", them, "them");
}

// The court: our own, dark floor with gold lines that glow with the beat. Natural size 500 x 480.
const SLOT_XY = window.SLOT_XY ?? { PF: [150, 128], C: [350, 128], SF: [76, 262], SG: [424, 262], PG: [250, 372] };
function courtSvg(glow) {
  const a = 0.55 + 0.45 * glow;
  const line = `stroke="rgba(251,191,36,${a})" stroke-width="3" fill="none"`;
  return `<svg viewBox="0 0 500 480" width="500" height="480" style="position:absolute;left:0;top:0;overflow:visible">
    <defs>
      <radialGradient id="fl" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#1d1408"/><stop offset="1" stop-color="#0a0806"/></radialGradient>
      <filter id="gl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${3 + 4 * glow}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <clipPath id="cc"><rect x="0" y="0" width="500" height="480" rx="22"/></clipPath>
    </defs>
    <rect x="0" y="0" width="500" height="480" rx="22" fill="url(#fl)"/>
    <g clip-path="url(#cc)">
      ${Array.from({ length: 21 }, (_, i) => `<line x1="${i * 25}" y1="0" x2="${i * 25}" y2="480" stroke="rgba(255,255,255,.025)" stroke-width="1"/>`).join("")}
      <rect x="172" y="0" width="156" height="190" fill="rgba(245,158,11,${0.07 + 0.05 * glow})"/>
      <circle cx="250" cy="470" r="60" fill="rgba(245,158,11,${0.07 + 0.05 * glow})"/>
      <g filter="url(#gl)">
        <rect x="14" y="10" width="472" height="460" rx="4" ${line}/>
        <rect x="172" y="10" width="156" height="180" ${line}/>
        <circle cx="250" cy="190" r="58" ${line}/>
        <path d="M30 10 L30 139.4 A237.5 237.5 0 0 0 470 139.4 L470 10" ${line}/>
        <path d="M210 50 A40 40 0 0 0 290 50" ${line}/>
        <line x1="222" y1="38" x2="278" y2="38" ${line}/>
        <circle cx="250" cy="50" r="8" stroke="#fb923c" stroke-width="3.5" fill="none"/>
        <line x1="14" y1="470" x2="486" y2="470" ${line}/>
        <circle cx="250" cy="470" r="60" ${line}/>
      </g>
    </g>
    <rect x="1" y="1" width="498" height="478" rx="22" fill="none" stroke="rgba(251,191,36,.35)" stroke-width="2"/>
  </svg>`;
}
// A player on the court: jersey, name on two lines, rating (and his penalty), the price paid.
function token(pos, entry, pulse = 0, side = "you") {
  const [cx, cy] = SLOT_XY[pos];
  if (!entry)
    return `<div class="tok empty" style="left:${cx - 56}px;top:${cy - 64}px"><div class="tempty">${pos}</div></div>`;
  const { name, bid, adj } = entry;
  const p = PL[name];
  const [first, ...rest] = p.name.split(" ");
  const s = 1 + 0.12 * pulse;
  return `<div class="tok" style="left:${cx - 56}px;top:${cy - 64}px;transform:translateY(${-hopOf(side, pos)}px) scale(${s});border-color:${p.color}88;box-shadow:0 0 ${10 + 30 * pulse}px -2px ${p.color}88">
    <span class="tpos">${pos}</span>${bid !== undefined ? `<span class="tbid">$${bid}</span>` : ""}
    ${jersey(name, 52)}
    <div class="tname">${first}<br><span style="white-space:nowrap;${rest.join(" ").length > 10 ? "font-size:.84em" : ""}">${rest.join(" ")}</span></div>
    <div class="trate">${ratingNum(entry.rating ? { ...p, rating: entry.rating } : p, 17)}${adj ? `<span class="tadj">${adj}</span>` : ""}${entry.star ? `<span class="barlow" style="margin-left:5px;padding:2px 5px 0;border-radius:6px;font-size:15px;line-height:1;background:${entry.star === "×2" ? "#fbbf24" : "#2a1d05"};color:${entry.star === "×2" ? "#0a0a0a" : "#fbbf24"};border:1px solid #fbbf24">${entry.star === "×2" ? "★" : ""}${entry.star}</span>` : ""}</div></div>`;
}
// slots: { PF: {name,bid,adj} | null, ... }; pulseSlot: the slot that just filled; glow 0..1 with the beat.
function court(slots, x, y, w, { pulseSlot = null, pulse = 0, glow = 0, pulses = {}, side = "you" } = {}) {
  const s = w / 500;
  const toks = Object.keys(SLOT_XY)
    .map((k) => token(k, slots[k], Math.max(k === pulseSlot ? pulse : 0, pulses[k] ?? 0), side))
    .join("");
  return `<div class="abs" style="left:${x}px;top:${y}px;width:500px;height:480px;transform-origin:0 0;transform:scale(${s});filter:drop-shadow(0 30px 60px rgba(0,0,0,.6))">${courtSvg(glow)}${toks}</div>`;
}

// The bid pad: keys, your bid, Pass / Bid.
function bidPad(n, x, y, w, kick = 0) {
  const s = w / 500;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "Max"];
  const pressed = n === 1 ? "1" : n === 11 ? "1" : null;
  const kk = keys
    .map(
      (k) =>
        `<div class="key${k === "Max" ? " max" : ""}${k === pressed ? " hit" : ""}" style="${k === pressed ? `transform:scale(${1 - 0.06 * kick})` : ""}">${k}</div>`,
    )
    .join("");
  return `<div class="abs" style="left:${x}px;top:${y}px;width:500px;transform-origin:0 0;transform:scale(${s})">
    <div class="pad"><div class="padtop"><span>Your bid</span><b>$${n}</b></div>
      <div class="keys">${kk}</div>
      <div class="padbtm"><div class="pass">Pass</div><div class="bid">Bid $${n}</div></div></div></div>`;
}

// ── Full GM's bench ───────────────────────────────────────────────
const BENCH = ["6th", "7th", "8th", "9th", "10th", "11th", "12th", "13th"];
// One bench spot: its label, jersey, last name, rating and price; dashed and empty until he lands.
// tall: height over width (1.12; 129/112 matches a court card).
function benchChip(label, entry, x, y, size = 100, pulse = 0, tall = 1.12) {
  const r = size * 0.14,
    h = size * tall;
  if (!entry)
    return `<div class="abs" style="left:${x}px;top:${y}px;width:${size}px;height:${h}px;box-sizing:border-box;border-radius:${r}px;border:3px dashed #3f3f3f;background:rgba(255,255,255,.03);display:flex;align-items:center;justify-content:center"><span class="barlow" style="font-size:${size * 0.24}px;color:#525252">${label}</span></div>`;
  const p = PL[entry.name];
  const last = p.name.split(" ").slice(-1)[0];
  const s = 1 + 0.15 * pulse;
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${size}px;height:${h}px;box-sizing:border-box;border-radius:${r}px;background:#111;border:3px solid ${p.color}88;box-shadow:0 0 ${8 + 28 * pulse}px -2px ${p.color}aa;transform:scale(${s});text-align:center;overflow:hidden">
    <span class="barlow" style="position:absolute;left:${size * 0.07}px;top:${size * 0.05}px;font-size:${size * 0.15}px;color:#a3a3a3">${label}</span>
    ${entry.bid !== undefined ? `<span class="barlow" style="position:absolute;right:${size * 0.07}px;top:${size * 0.05}px;font-size:${size * 0.15}px;color:${entry.bid ? "#fbbf24" : "#34d399"}">$${entry.bid}</span>` : ""}
    <div style="display:flex;justify-content:center;margin-top:${size * 0.22}px">${jersey(entry.name, size * 0.4)}</div>
    <div style="font-family:Geist;font-weight:700;font-size:${size * 0.13}px;line-height:1.15;color:#e5e5e5;white-space:nowrap;margin-top:${size * 0.03}px">${last}</div>
    <div style="line-height:1">${ratingNum(p, size * 0.17)}</div></div>`;
}
// The head coach's spot, the same size as a bench chip: dashed "HC" until he's hired, then his name.
function coachChip(name, x, y, size = 100, pulse = 0, tall = 1.12) {
  const r = size * 0.14,
    h = size * tall;
  if (!name)
    return `<div class="abs" style="left:${x}px;top:${y}px;width:${size}px;height:${h}px;box-sizing:border-box;border-radius:${r}px;border:3px dashed #3f3f3f;background:rgba(255,255,255,.03);display:flex;align-items:center;justify-content:center"><span class="barlow" style="font-size:${size * 0.24}px;color:#525252">HC</span></div>`;
  const [first, ...rest] = name.split(" ");
  return `<div class="abs" style="left:${x}px;top:${y}px;width:${size}px;height:${h}px;box-sizing:border-box;border-radius:${r}px;background:#111;border:3px solid #fbbf2488;box-shadow:0 0 ${8 + 28 * pulse}px -2px #fbbf24aa;transform:scale(${1 + 0.15 * pulse});text-align:center;overflow:hidden">
    <span class="barlow" style="position:absolute;left:${size * 0.07}px;top:${size * 0.05}px;font-size:${size * 0.15}px;color:#a3a3a3">HC</span>
    <div style="font-size:${size * 0.3}px;line-height:1;margin-top:${size * 0.24}px">📋</div>
    <div style="font-family:Geist;font-weight:700;font-size:${size * 0.13}px;line-height:1.15;color:#e5e5e5;margin-top:${size * 0.06}px">${first}<br>${rest.join(" ")}</div></div>`;
}
// The bench as a grid: slots { "6th": {name,bid} | null, ... }, cols across, w wide.
function benchGrid(slots, x, y, w, { cols = 4, pulses = {}, gap = 0.14 } = {}) {
  const cell = w / cols;
  const size = cell * (1 - gap);
  return BENCH.map((k, i) =>
    benchChip(
      k,
      slots[k],
      x + (i % cols) * cell + (cell - size) / 2,
      y + Math.floor(i / cols) * (size * 1.12 + cell * gap),
      size,
      pulses[k] ?? 0,
    ),
  ).join("");
}

// ── The mode's title card (every trailer) ─────────────────────────
// "Game mode 03" on top, the mode's name huge, four tiles of its numbers, as in the Mystery trailer. at.label,
// at.name and at.tiles(i) say when each piece comes in. tiles: [label, value, colour?]. Needs the page's pop,
// slide and centerText.
// A tile value's size: 64px, smaller when a long value would spill past the tile's 340px of room
// (Barlow Condensed is about half an em a character; the arrow a full one).
function tileSize(v) {
  const s = String(v);
  const ems = [...s].reduce((w, c) => w + (c === "→" ? 1 : c === " " ? 0.25 : 0.5), 0);
  return Math.min(64, Math.floor(330 / ems));
}

function modeTitleCard(t, no, name, tiles, at) {
  let h = slide(
    t,
    at.label,
    centerText(`Game mode ${String(no).padStart(2, "0")}`, 140, 48, "letter-spacing:.32em;color:#fbbf24"),
    0,
    -20,
  );
  h += pop(
    t,
    at.name,
    centerText(name, name.length > 16 ? 290 : 230, name.length > 16 ? 170 : name.length > 9 ? 250 : 300),
    { y: 400 },
  );
  const TW = 380,
    GAP = 30,
    X0 = (1920 - (4 * TW + 3 * GAP)) / 2;
  tiles.forEach(([k, v, col], i) => {
    const x = X0 + i * (TW + GAP);
    h += pop(
      t,
      at.tiles(i),
      `<div class="tile abs" style="left:${x}px;top:760px;width:${TW}px;height:170px;text-align:center;padding:24px 20px"><div class="h barlow">${k}</div><div class="n barlow" style="font-size:${tileSize(v)}px;margin-top:${14 + (64 - tileSize(v)) / 2}px;white-space:nowrap;color:${col ?? "#fafafa"}">${v}</div></div>`,
      { x: x + TW / 2, y: 845 },
    );
  });
  return h;
}
