// Face-off thumbnail: the screen splits on a diagonal (you on one side, them on the other, each mode in its own two
// colors), the star's card sits on the seam under a ribbon, and the two bids face each other.
// window.THUMBS[id]: mode, hero, top (the ribbon), you / cpu (the two paddles; cpu "?" by default), youLabel /
// cpuLabel, sides ([your palette, their palette] from PALETTES), slots (false hides the roster rows).
const PALETTES = {
  amber: ["#fde047", "#f59e0b", "#92400e"],
  blue: ["#60a5fa", "#1d4ed8", "#0c1a4a"],
  red: ["#f87171", "#dc2626", "#450a0a"],
  green: ["#4ade80", "#16a34a", "#052e16"],
  purple: ["#c084fc", "#7e22ce", "#2e1065"],
  teal: ["#5eead4", "#0d9488", "#042f2e"],
  pink: ["#f9a8d4", "#db2777", "#500724"],
  orange: ["#fdba74", "#ea580c", "#431407"],
  cyan: ["#67e8f9", "#0891b2", "#083344"],
  lime: ["#d9f99d", "#65a30d", "#1a2e05"],
  indigo: ["#a5b4fc", "#4f46e5", "#1e1b4b"],
};
const T = window.THUMBS[window.THUMB_ID];
const p = PL[T.hero];
const [L, R] = (T.sides ?? ["amber", "blue"]).map((k) => PALETTES[k]);
const kit = (p.svg.match(/fill="#([0-9A-Fa-f]{6})"/) || [0, "CE1141"])[1];
const INK = "#0a0a0a";
const F = "font-family:Barlow,sans-serif;font-weight:700;line-height:1";

const side = (pal, poly, at) =>
  `<div class="abs" style="inset:0;clip-path:polygon(${poly});background:radial-gradient(ellipse 75% 95% at ${at}, ${pal[0]} 0%, ${pal[1]} 42%, ${pal[2]} 100%)"></div>`;

const amtSize = (amt, base) => Math.min(base, Math.floor(1200 / Math.max(3, String(amt).length)));
const paddle = (label, amt, mine, cx, y, rot) => `
  <div class="abs" style="left:${cx - 300}px;top:${y}px;width:600px;text-align:center;transform:rotate(${rot}deg)">
    <div style="display:inline-block;${F};font-size:64px;letter-spacing:.1em;white-space:nowrap;padding:14px 30px 6px;border-radius:16px;background:${INK};color:${mine ? L[0] : R[0]}">${label}</div>
    <div style="height:16px"></div>
    ${
      mine
        ? `<div style="${F};font-size:${amtSize(amt, 320)}px;line-height:.86;color:#fff;-webkit-text-stroke:10px ${INK};paint-order:stroke;text-shadow:0 16px 0 ${INK}">${amt}</div>`
        : `<div style="display:inline-block;${F};font-size:${T.cpuSize ?? amtSize(amt, 300)}px;line-height:.86;color:${INK};background:#fff;border-radius:40px;padding:34px 64px 8px;box-shadow:0 16px 0 ${INK}">${amt}</div>`
    }
  </div>`;

// Five roster slots under a paddle: the empty team each side is building.
const slots = (cx, y, pal, filled) =>
  `<div class="abs" style="left:${cx - 250}px;top:${y}px;width:500px;display:flex;gap:16px;justify-content:center">${[
    "PG",
    "SG",
    "SF",
    "PF",
    "C",
  ]
    .map(
      (pos, i) =>
        `<div style="width:84px;height:84px;border-radius:16px;display:flex;align-items:center;justify-content:center;${F};font-size:34px;letter-spacing:.04em;${
          i === filled
            ? `background:${INK};color:${pal[0]};box-shadow:0 6px 0 rgba(0,0,0,.35)`
            : `border:4px dashed rgba(10,10,10,.55);color:rgba(10,10,10,.6);background:rgba(255,255,255,.14)`
        }">${pos}</div>`,
    )
    .join("")}</div>`;

const pill = (cx, y, text, pal) =>
  `<div class="abs" style="left:${cx - 300}px;top:${y}px;width:600px;text-align:center"><span style="display:inline-block;${F};font-size:58px;letter-spacing:.06em;padding:14px 30px 6px;border-radius:16px;background:${INK};color:${pal[0]};box-shadow:0 8px 0 rgba(0,0,0,.3)">${text}</span></div>`;
const coin = (x, y, d, rot) =>
  `<div class="abs" style="left:${x}px;top:${y}px;width:${d}px;height:${d}px;border-radius:50%;transform:rotate(${rot}deg);background:radial-gradient(circle at 35% 30%, #fff7cc 0%, #fcd34d 30%, #d97706 100%);border:${Math.round(d / 14)}px solid ${INK};display:flex;align-items:center;justify-content:center;${F};font-size:${Math.round(d * 0.62)}px;color:#92400e;box-shadow:0 ${Math.round(d / 10)}px 0 ${INK}">$</div>`;

// The card: tier-metal frame, the kit's color glowing behind the jersey, name and season under it.
const CW = 600,
  CH = 800,
  CX = 960 - CW / 2,
  CY = 165;
const pair = T.pair?.map((n) => PL[n]);
const cardName = T.name ?? (pair ? pair.map((q) => q.name.split(" ").slice(-1)[0]).join(" + ") : p.name);
const cardSub = T.sub ?? (pair ? pair.map((q) => `${q.year} ${q.team}`).join(" · ") : `${p.year} ${p.team}`);
const nameSize = Math.min(92, Math.floor(540 / (cardName.length * 0.47)));
const subSize = Math.min(46, Math.floor(540 / (cardSub.length * 0.5)));
const hiddenKit = () =>
  `<div class="jz" style="width:470px;height:470px">${p.svg
    .replace(/fill="#[0-9A-Fa-f]{6}"/, 'fill="#2a2a2a"')
    .replace(/>[^<>]*<\/text>/, ">?</text>")
    .replace(/aria-label="[^"]*"/, 'aria-label="A hidden player"')}</div>`;
const art = T.hidden
  ? `<div class="abs" style="left:50%;top:104px;transform:translateX(-50%)">${hiddenKit()}</div>`
  : pair
    ? `<div class="abs" style="left:-14px;top:160px;transform:rotate(-7deg)">${jersey(T.pair[0], 330)}</div><div class="abs" style="right:-14px;top:136px;transform:rotate(7deg)">${jersey(T.pair[1], 330)}</div>`
    : `<div class="abs" style="left:50%;top:104px;transform:translateX(-50%)">${jersey(T.hero, 470)}</div>`;
const badge = T.hidden ? `<span style="font-size:110px;color:#fff">?</span>` : ratingNum(p, 104);
const hideBadge = !!pair;
const card = `
  <div class="abs" style="left:${CX}px;top:${CY}px;width:${CW}px;height:${CH}px;border-radius:46px;padding:11px;background:${p.grad};box-shadow:0 0 70px ${p.color}aa, 0 30px 60px rgba(0,0,0,.6)">
    <div style="position:relative;width:100%;height:100%;border-radius:36px;overflow:hidden;background:radial-gradient(ellipse 80% 60% at 50% 38%, #${kit}66 0%, #141414 70%)">
      ${art}
      <div class="abs" style="left:0;right:0;top:604px;text-align:center;${F};font-size:${nameSize}px;color:#fff;text-transform:uppercase;white-space:nowrap">${cardName}</div>
      <div class="abs" style="left:0;right:0;top:${616 + nameSize}px;text-align:center;${F};font-weight:600;font-size:${subSize}px;letter-spacing:.12em;color:#a3a3a3;text-transform:uppercase;white-space:nowrap">${cardSub}</div>
    </div>
  </div>
  <div class="abs" style="${hideBadge ? "display:none;" : ""}left:${CX + CW - 128}px;top:${CY + 64}px;width:190px;height:190px;border-radius:50%;padding:9px;background:${p.grad};box-shadow:0 10px 0 ${INK}, 0 0 40px ${p.color}88">
    <div style="width:100%;height:100%;border-radius:50%;background:${INK};display:flex;align-items:center;justify-content:center;font-family:Geist,sans-serif;font-weight:900">${badge}</div>
  </div>`;

document.getElementById("thumb").outerHTML = `
<div id="thumb" style="position:absolute;inset:0;overflow:hidden;background:${INK}">
  ${side(L, "0 0, 58% 0, 42% 100%, 0 100%", "18% 45%")}
  ${side(R, "58% 0, 100% 0, 100% 100%, 42% 100%", "82% 45%")}
  <div class="abs" style="inset:0;background:repeating-linear-gradient(115deg, rgba(255,255,255,.06) 0 2px, transparent 2px 46px)"></div>
  <div class="abs" style="left:960px;top:575px;width:2600px;height:2600px;transform:translate(-50%,-50%);background:repeating-conic-gradient(from 0deg, rgba(255,255,255,.16) 0deg 5deg, transparent 5deg 15deg);-webkit-mask-image:radial-gradient(circle, #000 12%, transparent 42%)"></div>
  <div class="abs" style="left:50%;top:-40px;bottom:-40px;width:26px;background:${INK};transform:translateX(-50%) rotate(8.5deg)"></div>
  ${coin(430, 96, 88, -14)}${coin(64, 600, 74, 12)}${coin(570, 640, 58, 20)}
  ${coin(1410, 104, 80, 10)}${coin(1800, 560, 70, -16)}${coin(1330, 640, 56, -8)}
  ${card}
  <div class="abs" style="left:50%;top:40px;transform:translateX(-50%) rotate(-2deg);white-space:nowrap;${F};font-size:${Math.min(96, Math.floor(720 / (T.top.length * 0.45)))}px;color:${INK};background:#fff;padding:16px 40px 6px;border-radius:22px;box-shadow:0 12px 0 ${INK}">${T.top}</div>
  ${paddle(T.youLabel ?? "YOU", T.you, true, 330, 200, -5)}
  ${paddle(T.cpuLabel ?? "CPU", T.cpu ?? "?", false, 1590, 200, 5)}
  ${T.under ? pill(330, 790, T.under[0], L) + pill(1590, 790, T.under[1], R) : T.slots === false ? "" : slots(330, 770, L, p.pos ? ["PG", "SG", "SF", "PF", "C"].indexOf(p.pos[0]) : -1) + slots(1590, 770, R, -1)}
  <div class="abs" style="left:44px;top:40px;${F};font-size:40px;letter-spacing:.14em;padding:10px 22px 4px;border-radius:12px;background:${INK};color:${L[0]};text-transform:uppercase">${T.badge ?? T.mode}</div>
  <div class="abs" style="left:44px;bottom:40px;${F};font-size:38px;letter-spacing:.06em;padding:10px 20px 4px;border-radius:12px;background:${INK};color:#fff">COURTSIDE <span style="color:#fbbf24">GM</span></div>
</div>`;
window.ready = document.fonts.ready;
