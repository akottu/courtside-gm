// Courtside GM trailer v3: the game's pieces drawn from scratch, modelled on the site (no screenshots).
const PL = window.PLAYERS;
const posLine = (p) => `${p.pos.join("/")} · ${p.year} · ${p.team}`;
const jersey = (name, size) => `<div class="jz" style="width:${size}px;height:${size}px">${PL[name].svg}</div>`;
const ratingNum = (p, size) =>
  `<span class="tiernum" style="font-size:${size}px;background-image:${p.grad}">${p.rating}</span>`;

// The draft card: tier-metal border, jersey, name, line, honours, rating. `lit` = index of the chip lit up.
function playerCard(name, x, y, w, { lit = -1, litKick = 0, glow = 1, dw = 1000 } = {}) {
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
    <div class="pcard" style="background-image:linear-gradient(to bottom,#171717,#0a0a0a),${p.grad};box-shadow:0 0 ${46 * glow}px -6px ${p.color}aa,0 30px 80px rgba(0,0,0,.7)">
      ${jersey(name, 170)}
      <div class="pmid">
        <div class="pname">${p.name}</div>
        <div class="pline">${posLine(p)}</div>
        ${p.chips.length ? `<div class="pchips">${chips}</div>` : ""}
        ${p.by ? `<div class="pby">${p.by}</div>` : ""}
      </div>
      <div class="prate">${ratingNum(p, 120)}</div>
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
  const big = (v, win) => `<div class="rnum" style="color:${win ? "#fafafa" : "#737373"}">${v}</div>`;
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

// The court: our own, dark floor with gold lines that glow with the beat. Natural size 500 x 480.
const SLOT_XY = { PF: [150, 128], C: [350, 128], SF: [76, 262], SG: [424, 262], PG: [250, 372] };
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
function token(pos, entry, pulse = 0) {
  const [cx, cy] = SLOT_XY[pos];
  if (!entry)
    return `<div class="tok empty" style="left:${cx - 48}px;top:${cy - 52}px"><div class="tempty">${pos}</div></div>`;
  const { name, bid, adj } = entry;
  const p = PL[name];
  const [first, ...rest] = p.name.split(" ");
  const s = 1 + 0.12 * pulse;
  return `<div class="tok" style="left:${cx - 56}px;top:${cy - 64}px;transform:scale(${s});border-color:${p.color}88;box-shadow:0 0 ${10 + 30 * pulse}px -2px ${p.color}88">
    <span class="tpos">${pos}</span>${bid !== undefined ? `<span class="tbid">$${bid}</span>` : ""}
    ${jersey(name, 52)}
    <div class="tname">${first}<br>${rest.join(" ")}</div>
    <div class="trate">${ratingNum(p, 17)}${adj ? `<span class="tadj">${adj}</span>` : ""}</div></div>`;
}
// slots: { PF: {name,bid,adj} | null, ... }; pulseSlot: the slot that just filled; glow 0..1 with the beat.
function court(slots, x, y, w, { pulseSlot = null, pulse = 0, glow = 0, pulses = {} } = {}) {
  const s = w / 500;
  const toks = Object.keys(SLOT_XY)
    .map((k) => token(k, slots[k], Math.max(k === pulseSlot ? pulse : 0, pulses[k] ?? 0)))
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
