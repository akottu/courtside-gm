// The Mystery pieces both Mystery templates use: the hidden-player card, its flip to the real card, a hint being bought.
// Needs components.js (PL, playerCard) and the page helpers clamp, popAt and pulseAt.
// ── The mystery card: a hidden player, his revealed facts filled in as hints are bought ──
const SIL = `<svg viewBox="8 6 84 92"><path d="M31 12 L41 12 Q50 27 59 12 L69 12 Q69 29 80 33 L80 88 Q50 92 20 88 L20 33 Q31 29 31 12 Z" fill="#161616" stroke="#3a3a3a" stroke-width="2.5"/></svg>`;
const FACTS = [
  ["position", "Pos"],
  ["era", "Era"],
  ["team", "Team"],
  ["tier", "Tier"],
  ["rating", "Ovr"],
];
function mysteryCard(name, known, x, y, w, glow = 0) {
  const p = PL[name];
  const tierOn = known.tier || known.rating;
  const border = tierOn ? p.grad : "linear-gradient(110deg,#3a3a3a,#5a5a5a,#3a3a3a)";
  const facts = FACTS.map(([k, label]) => {
    const v =
      k === "position"
        ? known.position
        : k === "tier"
          ? tierOn && p.tier
          : k === "rating"
            ? known.rating && p.rating
            : null;
    return v
      ? `<span class="mfact on" style="background:${p.color};border-color:${p.color}">${v}</span>`
      : `<span class="mfact">${label} ?</span>`;
  }).join("");
  const rate = known.rating
    ? `<span class="tiernum" style="font-size:120px;background-image:${p.grad}">${p.rating}</span>`
    : `<span class="mrate">?</span>`;
  const shadow = tierOn ? `0 0 ${46 + 60 * glow}px -6px ${p.color}` : "0 30px 80px rgba(0,0,0,.7)";
  return `<div class="abs" style="left:${x}px;top:${y}px;width:1000px;transform-origin:0 0;transform:scale(${w / 1000})">
    <div class="mcard" style="transform:scale(${1 + 0.014 * BEAT.E * BEAT.kick});background-image:linear-gradient(to bottom,#151515,#090909),${border};box-shadow:${shadow}">
      <div class="msil">${SIL}<span class="q" style="display:inline-block;transform:translateY(${-8 * BEAT.E * BEAT.kick}px)">?</span></div>
      <div style="flex:1"><div class="mname">Mystery player</div><div class="mfacts">${facts}</div></div>
      <div>${rate}</div>
    </div></div>`;
}
// The card flips over to show who he is.
function flipCard(t, tFlip, name, known, x, y, w, glow = 0) {
  const u = clamp((t - tFlip) / 0.26);
  const sx = u < 0.5 ? 1 - 2 * u : 2 * u - 1;
  const face =
    t < tFlip || u < 0.5
      ? mysteryCard(name, known, x, y, w, glow)
      : playerCard(name, x, y, w, { glow: 1 + 2 * pulseAt(t, tFlip + 0.13) });
  const cx = x + w / 2;
  return `<div class="abs" style="inset:0;transform-origin:${cx}px ${y + 120}px;transform:scaleX(${Math.max(0.02, sx)})">${face}</div>`;
}
// A hint being bought: a price tag pops beside the card and floats off.
function hintBuy(t, tb, label, x = 1470, y = 150) {
  if (t < tb || t > tb + 1.2) return "";
  const u = (t - tb) / 1.2;
  const p = popAt(t, tb, 0.16);
  return `<div class="hintbuy" style="left:${x}px;top:${y - 60 * u}px;transform:rotate(-6deg) scale(${0.6 + 0.4 * p});opacity:${clamp(3 - 3 * u)}">${label}</div>`;
}
