'use strict';
/* ==========================================================
   BOSS ART: every boss drawn in SVG, with battle damage.

   Each boss has three looks, picked from its remaining HP:
     stage 0  (over 50% HP) : healthy and smug
     stage 1  (50% or less) : cracked, smoking, bits broken off
     stage 2  (25% or less) : sparking, wobbling, panicking
   (When defeated, the arena's CSS also tips the boss over and greys it out.)

   Two kinds of damage are layered on:
     1. SHARED damage: cracks, smoke puffs, sparks, and a wobble.
        Each boss lists WHERE those go in its `dmg` object.
     2. BOSS-SPECIFIC damage, inside each art(stage) function:
        e.g. the Hydra's heads get knocked out one by one.

   Every boss is drawn in a 160 x 160 box with the ground at y=150.
   ========================================================== */

// ---------- shared damage pieces ----------
const crackPath = (d) =>
  `<path d="${d}" fill="none" stroke="#1a0d0d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
const smokePuff = (x, y, delay) =>
  `<circle class="smoke" cx="${x}" cy="${y}" r="6" fill="#8a8a8a" style="animation-delay:${delay}s"/>`;
const sparkStar = (x, y, delay) =>
  `<path class="spark" d="M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6}Z" fill="#ffe27a" style="animation-delay:${delay}s"/>`;
const sweatDrop = (x, y) =>
  `<path class="sweat" d="M${x} ${y} Q${x + 4} ${y + 7} ${x} ${y + 9} Q${x - 4} ${y + 7} ${x} ${y}Z" fill="#81d4fa"/>`;

function damageOverlay(dmg, stage) {
  if (!stage) return '';
  const cracks = stage >= 2 ? dmg.cracks : dmg.cracks.slice(0, Math.ceil(dmg.cracks.length / 2));
  return cracks.map(crackPath).join('')
    + dmg.smoke.slice(0, stage >= 2 ? 4 : 2).map(([x, y], i) => smokePuff(x, y, i * 0.55)).join('')
    + (stage >= 2 ? dmg.sparks.map(([x, y], i) => sparkStar(x, y, i * 0.23)).join('') : '');
}

// ---------- little reusable props ----------
const calendar = (x, y, rot) => `
  <g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="-12" y="-14" width="24" height="26" rx="3" fill="#fafafa" stroke="#333" stroke-width="1.5"/>
    <rect x="-12" y="-14" width="24" height="7" rx="2" fill="#e53935"/>
    <text x="0" y="7" font-size="7" font-weight="bold" text-anchor="middle" font-family="monospace" fill="#333">LATER</text>
  </g>`;
const envelope = (x, y, rot = 0) => `
  <g transform="translate(${x} ${y}) rotate(${rot})">
    <rect x="-8" y="-5.5" width="16" height="11" rx="1.5" fill="#e0f2f1" stroke="#00695c" stroke-width="1.2"/>
    <path d="M-8 -5.5 L0 1 L8 -5.5" fill="none" stroke="#00695c" stroke-width="1.2"/>
  </g>`;
const tshirt = (x, y, c, rot = 0) =>
  `<path transform="translate(${x} ${y}) rotate(${rot})" d="M-12 -8 L-5 -11 Q0 -7 5 -11 L12 -8 L10 -2 L7 -3 L7 10 L-7 10 L-7 -3 L-10 -2Z" fill="${c}" stroke="#0005" stroke-width="1.5"/>`;
const sock = (x, y, c, rot = 0) =>
  `<path transform="translate(${x} ${y}) rotate(${rot})" d="M-3 -10 L3 -10 L3 4 Q3 9 -4 9 L-9 9 Q-11 4 -6 3 L-3 3Z" fill="${c}" stroke="#0005" stroke-width="1.5"/>`;
const heart = (x, y, delay) =>
  `<path class="heart-up" style="animation-delay:${delay}s" d="M${x} ${y} c-3 -4 -8 -1 -4 4 l4 4 4 -4 c4 -5 -1 -8 -4 -4Z" fill="#ff4081"/>`;

// ---------- Hydra helpers (heads get knocked out one at a time) ----------
function hydraHead(x, y, ko) {
  const eyes = ko
    ? `<path d="M${x - 8} ${y - 6} l5 5 m0 -5 l-5 5 M${x + 3} ${y - 6} l5 5 m0 -5 l-5 5" stroke="#111" stroke-width="2"/>`
    : `<circle cx="${x - 5}" cy="${y - 3}" r="3.2" fill="#fff"/><circle cx="${x + 5}" cy="${y - 3}" r="3.2" fill="#fff"/>
       <circle cx="${x - 5}" cy="${y - 2.5}" r="1.6" fill="#111"/><circle cx="${x + 5}" cy="${y - 2.5}" r="1.6" fill="#111"/>`;
  const mouth = ko
    ? `<path d="M${x - 6} ${y + 5} Q${x} ${y + 3} ${x + 6} ${y + 5}" stroke="#004d40" stroke-width="2" fill="none"/><path d="M${x + 1} ${y + 5} q2 6 5 3" fill="#e57373"/>`
    : `<path d="M${x - 7} ${y + 4} Q${x} ${y + 10} ${x + 7} ${y + 4}Z" fill="#004d40"/>
       <path d="M${x - 4} ${y + 5} l1.5 3.5 1.5 -3.5Z M${x + 1} ${y + 5} l1.5 3.5 1.5 -3.5Z" fill="#fff"/>`;
  return `<path d="M${x - 10} ${y - 8} L${x - 14} ${y - 19} L${x - 4} ${y - 11}Z M${x + 10} ${y - 8} L${x + 14} ${y - 19} L${x + 4} ${y - 11}Z" fill="#00897b"/>
    <ellipse cx="${x}" cy="${y}" rx="15" ry="11" fill="#4db6ac" stroke="#00695c" stroke-width="2.5"/>${eyes}${mouth}`;
}
function hydraNeck(baseX, x, y, delay, droop, ko, extra = '') {
  const ty = y + droop;
  const d = `M${baseX} 114 Q${(baseX + x) / 2} ${ty + 42} ${x} ${ty + 8}`;
  return `<g class="head-sway" style="transform-origin:${baseX}px 114px;animation-delay:${delay}s">
    <path d="${d}" stroke="#00695c" stroke-width="15" fill="none" stroke-linecap="round"/>
    <path d="${d}" stroke="#26a69a" stroke-width="10" fill="none" stroke-linecap="round"/>
    ${hydraHead(x, ty, ko)}${extra}</g>`;
}

// =============================================================
//  THE BOSSES
// =============================================================
const BOSS_ART = {

  // ---- The Procrastination Wyrm: a lazy coiled dragon clutching a "LATER" calendar
  wyrm: {
    dmg: { cracks: ['M50 120 l6 6 -3 6 5 5', 'M104 110 l-5 5 4 5 -4 6', 'M96 50 l4 4 -2 5'],
           smoke: [[60, 104], [102, 100], [88, 36], [124, 124]], sparks: [[40, 100], [120, 90], [68, 36]] },
    art: (s) => `
      <path d="M118 136 Q152 132 150 110 Q148 96 136 102" stroke="#33691e" stroke-width="13" fill="none" stroke-linecap="round"/>
      <path d="M118 136 Q152 132 150 110 Q148 96 136 102" stroke="#7cb342" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M134 100 l9 -7 l-2 10Z" fill="#33691e"/>
      <path d="M58 98 Q28 56 14 84 Q32 82 30 96 Q42 90 50 106Z" fill="#558b2f" stroke="#33691e" stroke-width="2"/>
      <path d="M102 98 Q132 56 146 84 Q128 82 130 96 Q118 90 110 106Z" fill="#558b2f" stroke="#33691e" stroke-width="2"/>
      ${s >= 2 ? '<circle cx="128" cy="86" r="5" fill="#140b0b"/><path d="M133 80 l7 5" stroke="#140b0b" stroke-width="2.5"/>' : ''}
      <ellipse cx="80" cy="134" rx="56" ry="16" fill="#7cb342" stroke="#33691e" stroke-width="3"/>
      <path d="M40 136 Q80 150 120 136" stroke="#dce775" stroke-width="5" fill="none"/>
      <ellipse cx="80" cy="114" rx="42" ry="14" fill="#8bc34a" stroke="#33691e" stroke-width="3"/>
      <path d="M48 116 Q80 128 112 116" stroke="#dce775" stroke-width="4" fill="none"/>
      <path d="M78 108 Q72 84 84 64" stroke="#33691e" stroke-width="26" fill="none" stroke-linecap="round"/>
      <path d="M78 108 Q72 84 84 64" stroke="#7cb342" stroke-width="20" fill="none" stroke-linecap="round"/>
      <path d="M72 104 Q67 90 73 76" stroke="#dce775" stroke-width="4" fill="none" stroke-dasharray="4 4"/>
      <path d="M70 38 Q60 14 74 20 Q74 30 79 36Z" fill="#fff8e1" stroke="#8d6e63" stroke-width="2"/>
      ${s >= 1
        ? '<path d="M90 35 L92 27 L96 30 L96 36Z" fill="#fff8e1" stroke="#8d6e63" stroke-width="2"/>'
        : '<path d="M89 35 Q92 10 101 20 Q96 28 96 36Z" fill="#fff8e1" stroke="#8d6e63" stroke-width="2"/>'}
      <ellipse cx="86" cy="52" rx="26" ry="20" fill="#8bc34a" stroke="#33691e" stroke-width="3"/>
      <ellipse cx="102" cy="60" rx="16" ry="11" fill="#9ccc65" stroke="#33691e" stroke-width="2"/>
      <circle cx="108" cy="56" r="1.8" fill="#33691e"/><circle cx="112" cy="60" r="1.8" fill="#33691e"/>
      ${s >= 2
        ? `<ellipse cx="80" cy="47" rx="7.5" ry="7.5" fill="#ffeb3b" stroke="#33691e" stroke-width="1.5"/><circle cx="81" cy="47" r="2" fill="#111"/>${sweatDrop(68, 34)}
           <path d="M94 68 Q103 64 112 68" stroke="#33691e" stroke-width="2" fill="none"/>`
        : `<ellipse cx="80" cy="48" rx="7" ry="5" fill="#ffeb3b" stroke="#33691e" stroke-width="1.5"/><circle cx="80" cy="50" r="2" fill="#111"/>
           <path d="M72 47 Q80 41 88 47 L88 43 Q80 37 72 43Z" fill="#8bc34a"/><path d="M72 47 Q80 43 88 47" stroke="#33691e" stroke-width="2" fill="none"/>
           <path d="M92 66 Q102 71 114 64" stroke="#33691e" stroke-width="2" fill="none"/>`}
      ${s >= 2 ? calendar(136, 142, 75) : calendar(120, 102, 10) + '<ellipse cx="110" cy="110" rx="7" ry="5" fill="#7cb342" stroke="#33691e" stroke-width="2"/>'}
      ${s === 0 ? `<text class="zzz" x="116" y="34" font-size="15" font-family="monospace" fill="#cdefff">z</text>
                   <text class="zzz" x="124" y="24" font-size="11" font-family="monospace" fill="#cdefff" style="animation-delay:1.4s">z</text>` : ''}`,
  },

  // ---- The Inbox Hydra: three heads swaying out of sync, envelope scales, unread badge
  hydra: {
    dmg: { cracks: ['M46 128 l6 5 -4 6 6 6', 'M112 122 l-6 6 5 4 -5 7', 'M80 106 l-3 7 4 5'],
           smoke: [[50, 112], [110, 114], [80, 102], [30, 132]], sparks: [[40, 40], [124, 64], [86, 18]] },
    art: (s) => {
      const unread = ['999+', '42', '3'][s];
      const badge = `<circle cx="98" cy="${10 + (s >= 2 ? 6 : 0)}" r="9.5" fill="#e53935" stroke="#fff" stroke-width="1.5"/>
        <text x="98" y="${13 + (s >= 2 ? 6 : 0)}" font-size="${unread.length > 2 ? 6 : 8}" text-anchor="middle" fill="#fff" font-family="sans-serif" font-weight="bold">${unread}</text>`;
      return `
        ${hydraNeck(62, 34, 48, 0, s >= 2 ? 20 : 0, false)}
        ${hydraNeck(98, 126, 48, -1.6, s >= 2 ? 50 : s >= 1 ? 30 : 0, s >= 2)}
        ${hydraNeck(80, 80, 26, -0.8, s >= 2 ? 6 : 0, false, badge)}
        <path d="M28 150 Q22 106 80 100 Q138 106 132 150Z" fill="#26a69a" stroke="#00695c" stroke-width="3"/>
        ${envelope(58, 124)}${envelope(80, 116)}${envelope(102, 124)}${envelope(68, 140)}${envelope(92, 140)}
        ${s >= 1 ? '<path d="M96 120 l12 8 M108 120 l-12 8" stroke="#e53935" stroke-width="2"/>' : ''}
        ${s >= 2 ? envelope(18, 146, -20) + envelope(140, 146, 25) : ''}`;
    },
  },

  // ---- The Couch Golem: stone body slumped in a cracked armchair, glowing eyes, TV remote
  golem: {
    dmg: { cracks: ['M58 88 l6 6 -4 6 5 6', 'M98 102 l-5 6 5 5', 'M74 46 l3 6 -3 5'],
           smoke: [[60, 82], [100, 74], [82, 36], [132, 96]], sparks: [[46, 92], [112, 110], [68, 34]] },
    art: (s) => `
      <rect x="20" y="46" width="120" height="84" rx="20" fill="#8d4e2a" stroke="#4e2a14" stroke-width="3"/>
      <circle cx="50" cy="66" r="2.5" fill="#4e2a14"/><circle cx="80" cy="60" r="2.5" fill="#4e2a14"/><circle cx="110" cy="66" r="2.5" fill="#4e2a14"/>
      <path d="M122 54 L114 68 L120 76" stroke="#4e2a14" stroke-width="2" fill="none"/><ellipse cx="117" cy="66" rx="4" ry="3" fill="#fff8e1"/>
      <rect x="10" y="88" width="30" height="52" rx="12" fill="#a0522d" stroke="#4e2a14" stroke-width="3"/>
      <rect x="120" y="88" width="30" height="52" rx="12" fill="#a0522d" stroke="#4e2a14" stroke-width="3"/>
      <rect x="28" y="110" width="104" height="28" rx="8" fill="#a0522d" stroke="#4e2a14" stroke-width="3"/>
      <rect x="22" y="138" width="8" height="12" fill="#4e2a14"/><rect x="130" y="138" width="8" height="12" fill="#4e2a14"/>
      ${s >= 1 ? '<path d="M34 116 l10 4 -4 6" stroke="#4e2a14" stroke-width="2" fill="none"/><circle cx="40" cy="120" r="4.5" fill="#fff8e1"/><circle cx="46" cy="123" r="3" fill="#fff8e1"/>' : ''}
      <rect x="56" y="114" width="18" height="30" rx="7" fill="#9e9e9e" stroke="#424242" stroke-width="3"/>
      <rect x="86" y="114" width="18" height="30" rx="7" fill="#9e9e9e" stroke="#424242" stroke-width="3"/>
      <ellipse cx="64" cy="146" rx="12" ry="5" fill="#8a8a8a" stroke="#424242" stroke-width="2"/>
      <ellipse cx="96" cy="146" rx="12" ry="5" fill="#8a8a8a" stroke="#424242" stroke-width="2"/>
      <path d="M48 122 Q42 74 80 68 Q118 74 112 122Z" fill="#9e9e9e" stroke="#424242" stroke-width="3"/>
      <path d="M60 90 l8 4 M96 84 l-6 6 M70 108 l10 -2" stroke="#757575" stroke-width="2"/>
      <ellipse cx="94" cy="100" rx="9" ry="4" fill="#7cb342" opacity=".85"/><ellipse cx="62" cy="78" rx="6" ry="3" fill="#7cb342" opacity=".85"/>
      ${s >= 1 ? '<path d="M100 74 L114 82 L108 92 L98 84Z" fill="#2a1a10"/><path d="M142 148 l6 -5 6 3 -2 4Z M8 148 l5 -4 4 4Z" fill="#9e9e9e" stroke="#424242" stroke-width="1.5"/>' : ''}
      <ellipse cx="34" cy="98" rx="15" ry="11" fill="#9e9e9e" stroke="#424242" stroke-width="3"/>
      <ellipse cx="126" cy="98" rx="15" ry="11" fill="#9e9e9e" stroke="#424242" stroke-width="3"/>
      ${s >= 2
        ? '<g transform="translate(140 144) rotate(80)"><rect x="-4.5" y="-10" width="9" height="20" rx="2" fill="#212121"/><circle cx="0" cy="-6" r="1.6" fill="#e53935"/></g>'
        : '<g transform="translate(132 90) rotate(15)"><rect x="-4.5" y="-10" width="9" height="20" rx="2" fill="#212121"/><circle cx="0" cy="-6" r="1.6" fill="#e53935"/><circle cx="0" cy="0" r="1.2" fill="#9e9e9e"/><circle cx="0" cy="4" r="1.2" fill="#9e9e9e"/></g>'}
      <g transform="rotate(${s >= 2 ? 0 : -10} 80 70)">
        <path d="M62 72 Q58 40 80 38 Q102 40 98 72Z" fill="#bdbdbd" stroke="#424242" stroke-width="3"/>
        ${s >= 2 ? '<path d="M88 39 L100 46 L96 55 L86 47Z" fill="#2a1a10"/>' : ''}
        <path d="M64 52 L96 52" stroke="#616161" stroke-width="5" stroke-linecap="round"/>
        ${s >= 2
          ? '<circle class="eye-flicker" cx="72" cy="59" r="4.5" fill="#ff7043"/><circle class="eye-flicker" cx="88" cy="59" r="4.5" fill="#ff7043"/><ellipse cx="80" cy="67" rx="4" ry="3" fill="#424242"/>'
          : '<ellipse class="glow-eye" cx="72" cy="58" rx="5" ry="2.5" fill="#ffca28"/><ellipse class="glow-eye" cx="88" cy="58" rx="5" ry="2.5" fill="#ffca28"/><path d="M72 66 L88 66" stroke="#424242" stroke-width="2"/>'}
      </g>
      ${s >= 2 ? sweatDrop(60, 44) : ''}`,
  },

  // ---- The Doomscroll Lich: robed skeleton lit by a glowing phone
  lich: {
    dmg: { cracks: ['M58 112 l6 6 -4 6', 'M104 106 l-5 6 4 5', 'M84 38 l-3 6 4 4 -3 6'],
           smoke: [[56, 100], [104, 96], [80, 18], [118, 130]], sparks: [[80, 108], [58, 60], [102, 60]] },
    art: (s) => `
      <path d="M40 140 Q42 84 80 74 Q118 84 120 140 L114 150 L108 140 L100 150 L92 140 L84 150 L76 140 L68 150 L60 140 L52 150 L46 140Z" fill="#311b92" stroke="#1a0f52" stroke-width="3"/>
      ${s >= 1 ? '<path d="M100 150 L104 128 L112 150Z" fill="#140b0b"/>' : ''}
      <path d="M80 78 L80 140" stroke="#c9a227" stroke-width="3"/>
      <path d="M52 78 Q48 24 80 20 Q112 24 108 78 Q80 90 52 78Z" fill="#4527a0" stroke="#1a0f52" stroke-width="3"/>
      <path d="M58 74 Q56 32 80 28 Q104 32 102 74Z" fill="#120a2e"/>
      <ellipse cx="80" cy="54" rx="16" ry="18" fill="#eceff1"/>
      <rect x="71" y="64" width="18" height="10" rx="3" fill="#eceff1"/>
      <path d="M75 66 V73 M80 66 V73 M85 66 V73" stroke="#9e9e9e" stroke-width="1.2"/>
      <path d="M80 58 l-2 4 h4Z" fill="#111"/>
      <ellipse cx="73" cy="52" rx="5" ry="6" fill="#111"/><ellipse cx="87" cy="52" rx="5" ry="6" fill="#111"/>
      ${s >= 2
        ? '<circle class="eye-flicker" cx="73" cy="55" r="2" fill="#ff5252"/><circle class="eye-flicker" cx="87" cy="55" r="2" fill="#ff5252"/>'
        : '<circle class="glow-eye" cx="73" cy="55" r="2" fill="#5ec8ff"/><circle class="glow-eye" cx="87" cy="55" r="2" fill="#5ec8ff"/>'}
      <path d="M68 98 L58 50 L102 50 L92 98Z" fill="${s >= 2 ? '#ff5252' : 'url(#g-screen)'}" opacity="${s >= 2 ? 0.18 : 0.4}"/>
      <path d="M52 92 Q58 106 70 104" stroke="#311b92" stroke-width="12" fill="none" stroke-linecap="round"/>
      <path d="M108 92 Q102 106 90 104" stroke="#311b92" stroke-width="12" fill="none" stroke-linecap="round"/>
      <rect x="70" y="92" width="20" height="32" rx="3" fill="#212121" stroke="#000" stroke-width="1.5"/>
      ${s >= 2
        ? `<rect class="eye-flicker" x="72" y="95" width="16" height="25" rx="1" fill="#b71c1c"/>
           <rect x="75" y="104" width="9" height="6" fill="none" stroke="#fff" stroke-width="1.2"/><rect x="84" y="106" width="1.5" height="2" fill="#fff"/><rect x="76" y="105" width="2" height="4" fill="#fff"/>`
        : `<rect x="72" y="95" width="16" height="25" rx="1" fill="#5ec8ff"/>
           <g class="scroll"><rect x="74" y="98" width="12" height="2" fill="#e1f5fe"/><rect x="74" y="102" width="9" height="2" fill="#e1f5fe"/>
           <rect x="74" y="106" width="12" height="6" fill="#b3e5fc"/><rect x="74" y="114" width="10" height="2" fill="#e1f5fe"/></g>`}
      ${s >= 1 ? '<path d="M74 97 l6 8 -3 4 6 8 M80 105 l6 -4" stroke="#fff" stroke-width="1" fill="none"/>' : ''}
      <path d="M67 100 h5 M67 106 h5 M67 112 h5 M93 100 h-5 M93 106 h-5" stroke="#eceff1" stroke-width="3" stroke-linecap="round"/>
      ${s < 2 ? heart(112, 66, 0) + heart(46, 74, 1.2) : ''}`,
  },

  // ---- Lord Clutterbeast: a laundry-pile monster with a basket crown.
  //      As you hit it, a neat FOLDED stack grows beside it: that's your progress!
  clutter: {
    dmg: { cracks: ['M44 102 l8 4 -6 4 8 4', 'M112 118 l-8 3 6 4'],
           smoke: [[40, 128], [118, 128], [80, 54], [60, 100]], sparks: [[30, 80], [130, 72], [82, 26]] },
    art: (s) => {
      const folded = Array.from({ length: [0, 2, 5][s] }, (_, i) =>
        `<rect x="132" y="${143 - i * 7}" width="24" height="6" rx="1.5" fill="${['#42a5f5', '#ef5350', '#ffb74d', '#81c784', '#ce93d8'][i]}" stroke="#0005" stroke-width="1"/>`).join('');
      return `
        <path class="stink" d="M30 74 q-4 -6 0 -12 q4 -6 0 -12" stroke="#9ccc65" stroke-width="2" fill="none"/>
        <path class="stink" style="animation-delay:1s" d="M128 70 q-4 -6 0 -12 q4 -6 0 -12" stroke="#9ccc65" stroke-width="2" fill="none"/>
        <path d="M24 112 Q2 98 8 72" stroke="#3f51b5" stroke-width="15" fill="none" stroke-linecap="round"/>
        <path d="M24 112 Q2 98 8 72" stroke="#5c6bc0" stroke-width="10" fill="none" stroke-linecap="round"/>
        ${sock(10, 64, '#fff176', 170)}
        <path d="M136 112 Q156 98 150 74" stroke="#00897b" stroke-width="15" fill="none" stroke-linecap="round"/>
        <path d="M136 112 Q156 98 150 74" stroke="#26a69a" stroke-width="10" fill="none" stroke-linecap="round"/>
        <path d="M18 150 Q14 98 48 88 Q56 56 88 58 Q124 60 128 94 Q146 108 140 150Z" fill="#8e5a8e" stroke="#4a2a4a" stroke-width="3"/>
        ${tshirt(40, 122, '#42a5f5', -15)}${tshirt(116, 126, '#ef5350', 10)}${sock(30, 106, '#fff176', -30)}
        ${sock(124, 104, '#81c784', 40)}${tshirt(84, 140, '#ffb74d')}${sock(58, 142, '#ce93d8', 80)}
        <ellipse cx="68" cy="88" rx="9" ry="10" fill="#fff"/><ellipse cx="94" cy="88" rx="9" ry="10" fill="#fff"/>
        ${s >= 2
          ? `<circle cx="68" cy="92" r="3" fill="#111"/><circle cx="94" cy="92" r="3" fill="#111"/>
             <path d="M58 80 L76 75 M104 80 L86 75" stroke="#2a0f2a" stroke-width="4" stroke-linecap="round"/>${sweatDrop(108, 76)}`
          : `<circle cx="70" cy="90" r="4" fill="#111"/><circle cx="92" cy="90" r="4" fill="#111"/>
             <path d="M58 75 L76 81 M104 75 L86 81" stroke="#2a0f2a" stroke-width="4" stroke-linecap="round"/>`}
        <path d="M62 104 Q80 122 100 104Z" fill="#2a0f2a"/>
        <path d="M68 106 l3 5 3 -5Z M86 106 l3 5 3 -5Z" fill="#fff"/>
        <g transform="${s >= 2 ? 'translate(16 6) rotate(28 82 50)' : s >= 1 ? 'rotate(-8 82 50)' : ''}">
          <path d="M62 62 L66 38 L98 38 L102 62Z" fill="#d7a86e" stroke="#8d6e63" stroke-width="2.5"/>
          <path d="M64 50 H100 M75 38 L73 62 M84 38 V62 M93 38 L95 62" stroke="#8d6e63" stroke-width="1.5"/>
          <path d="M70 38 L70 28 L76 34 L82 23 L88 34 L94 28 L94 38Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width="1.5"/>
        </g>
        ${s >= 1 ? tshirt(20, 146, '#42a5f5', 80) + sock(112, 148, '#81c784', -70) : ''}
        ${folded}`;
    },
  },

  // ---- Baron Von Deadline: vampire with a ticking clock for a chest
  baron: {
    dmg: { cracks: ['M68 92 l8 6 -2 6 8 6', 'M60 124 l6 4 -3 6', 'M100 120 l-6 5 4 6'],
           smoke: [[56, 80], [104, 84], [80, 18], [40, 122]], sparks: [[80, 102], [60, 36], [100, 36]] },
    art: (s) => {
      const ticks = Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        const x1 = 80 + Math.sin(a) * 15, y1 = 102 - Math.cos(a) * 15;
        const x2 = 80 + Math.sin(a) * 18, y2 = 102 - Math.cos(a) * 18;
        return `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }).join(' ');
      return `
        ${s < 2 ? `<g class="bat"><path d="M18 34 q4 -6 8 0 q4 -6 8 0 q-4 2 -8 6 q-4 -4 -8 -6Z" fill="#111"/></g>
                   <g class="bat" style="animation-delay:-1.5s"><path d="M126 22 q4 -6 8 0 q4 -6 8 0 q-4 2 -8 6 q-4 -4 -8 -6Z" fill="#111"/></g>` : ''}
        <path d="M28 150 L42 62 Q80 50 118 62 L132 150 Q80 142 28 150Z" fill="#7f0000" stroke="#3e0000" stroke-width="3"/>
        <path d="M46 150 L54 70 Q80 62 106 70 L114 150 Q80 144 46 150Z" fill="#b71c1c"/>
        ${s >= 1 ? '<path d="M36 150 L44 136 L52 150Z M106 150 L114 132 L122 148Z" fill="#140b0b"/>' : ''}
        <path d="M50 66 L38 28 L68 54Z" fill="#7f0000" stroke="#3e0000" stroke-width="2"/>
        <path d="M110 66 L122 28 L92 54Z" fill="#7f0000" stroke="#3e0000" stroke-width="2"/>
        <rect x="66" y="132" width="11" height="16" fill="#111"/><rect x="83" y="132" width="11" height="16" fill="#111"/>
        <path d="M58 64 L102 64 L98 136 L62 136Z" fill="#212121"/>
        <path d="M70 64 L80 78 L90 64Z" fill="#fafafa"/>
        <path d="M74 68 L80 71 L86 68 L86 74 L80 71 L74 74Z" fill="#b71c1c"/>
        <circle cx="80" cy="102" r="19" fill="#fff8e1" stroke="#c9a227" stroke-width="4"/>
        <path d="${ticks}" stroke="#3e2723" stroke-width="1.5"/>
        <path d="M80 102 L72 96" stroke="#3e2723" stroke-width="3" stroke-linecap="round"/>
        <g class="clock-hand ${s >= 2 ? 'frantic' : ''}"><path d="M80 106 L80 87" stroke="#c62828" stroke-width="1.6" stroke-linecap="round"/></g>
        <circle cx="80" cy="102" r="2" fill="#3e2723"/>
        <circle cx="54" cy="112" r="6" fill="#fafafa"/><circle cx="106" cy="112" r="6" fill="#fafafa"/>
        <path d="M65 42 L57 33 L66 48Z M95 42 L103 33 L94 48Z" fill="#cfd8dc"/>
        <ellipse cx="80" cy="42" rx="15" ry="17" fill="#cfd8dc" stroke="#90a4ae" stroke-width="1.5"/>
        ${s >= 2
          ? '<path d="M63 40 L60 25 L68 30 L70 17 L77 26 L82 13 L86 26 L94 17 L94 30 L101 27 L97 40 L90 31 L80 38 L70 31Z" fill="#111"/>'
          : '<path d="M64 40 Q64 20 80 20 Q96 20 96 40 L90 30 L80 38 L70 30Z" fill="#111"/>'}
        ${s >= 2
          ? `<ellipse cx="74" cy="42" rx="3.4" ry="3.8" fill="#e53935"/><ellipse cx="86" cy="42" rx="3.4" ry="3.8" fill="#e53935"/>
             <ellipse cx="80" cy="53" rx="3.5" ry="3" fill="#37474f"/>${sweatDrop(96, 30)}`
          : `<ellipse cx="74" cy="42" rx="3.2" ry="2.4" fill="#e53935"/><ellipse cx="86" cy="42" rx="3.2" ry="2.4" fill="#e53935"/>
             <path d="M74 50 Q80 53 86 49" stroke="#37474f" stroke-width="1.5" fill="none"/>`}
        <path d="M76 51 l1.5 4 1.5 -4Z M82 51 l1.5 4 1.5 -4Z" fill="#fff"/>
        ${s >= 1
          ? '<path d="M92 62 Q98 70 96 76" stroke="#c9a227" stroke-width="1" fill="none"/><circle cx="96" cy="80" r="4.5" fill="#ffffff22" stroke="#c9a227" stroke-width="1.5"/>'
          : '<circle cx="86" cy="42" r="5.5" fill="#ffffff22" stroke="#c9a227" stroke-width="1.5"/><path d="M91 44 Q96 56 92 64" stroke="#c9a227" stroke-width="1" fill="none"/>'}`;
    },
  },

  // ---- The Gelatinous Backlog: a jelly blob full of absorbed chores. It SHRINKS as you win.
  blob: {
    dmg: { cracks: ['M60 120 l6 5 -4 5', 'M100 114 l-5 6 4 5', 'M80 132 l-4 5 5 4'],
           smoke: [[60, 106], [100, 106], [80, 98], [40, 140]], sparks: [[64, 100], [98, 100], [80, 122]] },
    art: (s) => {
      const k = [1, 0.86, 0.72][s];
      return `
        ${s >= 1 ? `<ellipse cx="80" cy="150" rx="${44 + s * 16}" ry="5" fill="#66bb6a" opacity=".5"/>` : ''}
        <g transform="translate(80 150) scale(${k}) translate(-80 -150)">
          <rect x="46" y="96" width="16" height="16" fill="#fff176" transform="rotate(-15 54 104)"/>
          <g transform="translate(102 100) rotate(12)"><rect x="-10" y="-7" width="20" height="14" fill="#fafafa" stroke="#90a4ae" stroke-width="1.2"/><path d="M-10 -7 L0 1 L10 -7" fill="none" stroke="#90a4ae" stroke-width="1.2"/></g>
          <g transform="translate(62 130)"><rect x="-7" y="-8" width="14" height="16" rx="2" fill="#ef5350"/><path d="M7 -4 q6 0 6 4 q0 4 -6 4" fill="none" stroke="#ef5350" stroke-width="2.5"/></g>
          <g transform="translate(100 132) rotate(-20)"><rect x="-10" y="-1.5" width="20" height="3" fill="#616161"/><rect x="-14" y="-5" width="5" height="10" fill="#424242"/><rect x="9" y="-5" width="5" height="10" fill="#424242"/></g>
          <g transform="translate(80 120) rotate(5)"><rect x="-9" y="-11" width="18" height="22" fill="#fff8e1"/><path d="M-6 -6 h12 M-6 -1 h12 M-6 4 h8" stroke="#8d6e63" stroke-width="1.2"/></g>
          <path class="jiggle" d="M22 150 Q16 70 80 64 Q144 70 138 150Z" fill="#66bb6a" fill-opacity=".72" stroke="#2e7d32" stroke-width="3"/>
          <ellipse cx="48" cy="88" rx="12" ry="6" fill="#fff" opacity=".45" transform="rotate(-25 48 88)"/>
          <circle class="bubble" cx="56" cy="134" r="3" fill="#c8e6c9"/>
          <circle class="bubble" cx="110" cy="128" r="2.5" fill="#c8e6c9" style="animation-delay:1.3s"/>
          <circle cx="66" cy="92" r="9" fill="#fff"/><circle cx="96" cy="${s >= 2 ? 95 : 92}" r="9" fill="#fff"/>
          <circle cx="68" cy="94" r="4" fill="#111"/><circle cx="98" cy="${s >= 2 ? 98 : 94}" r="4" fill="#111"/>
          ${s >= 2 ? '<path d="M86 92 Q96 82 106 92Z" fill="#43a047"/>' : ''}
          ${s >= 2
            ? '<path d="M70 110 q4 -4 8 0 t8 0 t8 0" stroke="#1b5e20" stroke-width="2.5" fill="none"/>'
            : '<path d="M70 108 Q81 116 92 108" stroke="#1b5e20" stroke-width="2.5" fill="none"/>'}
        </g>
        ${s >= 1 ? '<path class="drip" d="M42 128 q3 6 0 8 q-3 -2 0 -8Z" fill="#66bb6a"/><path class="drip" style="animation-delay:.8s" d="M118 124 q3 6 0 8 q-3 -2 0 -8Z" fill="#66bb6a"/>' : ''}
        ${s >= 2 ? '<rect x="128" y="138" width="12" height="12" fill="#fff176" transform="rotate(20 134 144)"/>' + envelope(22, 145, -15) : ''}`;
    },
  },

  // ---- The All-Seeing To-Do: a giant eye trailing checklist scrolls.
  //      Its checklists fill with checkmarks as you hit it.
  eye: {
    dmg: { cracks: ['M50 86 l6 4 -2 6', 'M110 84 l-6 4 3 6'],
           smoke: [[56, 36], [104, 36], [80, 18], [126, 72]], sparks: [[40, 28], [120, 28], [80, 8]] },
    art: (s) => {
      const checks = [0, 3, 8][s];
      let n = 0;
      const strip = (x, rot, delay) => `
        <g class="dangle" style="transform-origin:${x}px 96px;animation-delay:${delay}s"><g transform="translate(${x} 96) rotate(${rot})">
          <rect x="-8" y="0" width="16" height="52" rx="2" fill="#fff8e1" stroke="#8d6e63" stroke-width="1.5"/>
          ${[8, 20, 32, 44].map((y) => {
            const done = n++ < checks;
            return `<rect x="-5" y="${y - 3}" width="6" height="6" fill="none" stroke="#8d6e63" stroke-width="1"/><path d="M3 ${y} h3" stroke="#8d6e63"/>
                    ${done ? `<path d="M-5 ${y - 1} l2.5 3 4.5 -6" stroke="#43a047" stroke-width="1.8" fill="none"/>` : ''}`;
          }).join('')}
        </g></g>`;
      return `
        ${strip(56, 12, 0)}${strip(80, 0, -0.9)}${strip(104, -12, -1.8)}
        <circle class="spin-slow" cx="80" cy="64" r="49" fill="none" stroke="#f9a825" stroke-width="2" stroke-dasharray="4 7" opacity=".6"/>
        <circle cx="80" cy="64" r="40" fill="#fafafa" stroke="#5d4037" stroke-width="3"/>
        <path d="M43 56 q8 2 12 8 M45 80 q8 -2 12 -8" stroke="#e57373" stroke-width="1.5" fill="none"/>
        ${s >= 1 ? '<path d="M117 52 q-8 2 -12 8 M115 82 q-8 -3 -10 -10 M70 100 q4 -6 2 -12" stroke="#e53935" stroke-width="1.8" fill="none"/>' : ''}
        ${s >= 2 ? '<circle cx="80" cy="64" r="44" fill="none" stroke="#6a1b9a" stroke-width="6" opacity=".55"/>' : ''}
        ${s >= 2
          ? `<g class="dizzy"><circle cx="87" cy="66" r="14" fill="#f9a825" stroke="#e65100" stroke-width="2"/><circle cx="87" cy="66" r="6" fill="#111"/></g>`
          : `<g class="look"><circle cx="80" cy="64" r="18" fill="#f9a825" stroke="#e65100" stroke-width="2"/><circle cx="80" cy="64" r="8" fill="#111"/><circle cx="74" cy="58" r="3.5" fill="#fff"/></g>`}
        <path d="M40 64 Q80 14 120 64 Q80 ${[28, 42, 56][s]} 40 64Z" fill="#6d4c41" stroke="#3e2723" stroke-width="2"/>
        <path d="M50 40 l-8 -8 M64 30 l-4 -10 M80 26 v-11 M96 30 l4 -10 M110 40 l8 -8" stroke="#3e2723" stroke-width="3" stroke-linecap="round"/>
        ${s >= 1 ? '<g transform="rotate(-30 110 42)"><rect x="97" y="37" width="26" height="10" rx="3" fill="#ffe0b2" stroke="#bcaaa4"/><path d="M107 39 v6 M113 39 v6" stroke="#bcaaa4"/></g>' : ''}`;
    },
  },
};

// Which damage stage is a boss at, given its HP percentage?
const bossStage = (hpPct) => (hpPct <= 25 ? 2 : hpPct <= 50 ? 1 : 0);

/* ==========================================================
   YOUR OWN BOSS ART (the bosses/ folder)
   On startup we look for images named  <boss>-<stage>.<ext>,
   e.g. bosses/wyrm-0.png, bosses/wyrm-1.png, bosses/wyrm-2.png.
   A browser can't list a folder's contents, so we just TRY to load
   each possible file name and keep the ones that load.
   Missing files fall back to the built-in drawings above.
   ========================================================== */
// (probeImage and findArt, which do the actual looking, live in avatar.js)
const CUSTOM_ART = {}; // e.g. { wyrm: ['bosses/wyrm-0.png', null, 'bosses/wyrm-2.png'] }

// Damage positions for custom art: around the middle of a centered boss
const GENERIC_DMG = {
  cracks: ['M58 96 l6 6 -4 6 5 6', 'M102 104 l-5 6 5 5 -4 6', 'M80 70 l-3 6 4 5'],
  smoke: [[56, 80], [104, 84], [80, 50], [124, 120]],
  sparks: [[44, 70], [118, 64], [80, 40]],
};

// Returns how many bosses have custom art
async function loadCustomBossArt() {
  await Promise.all(Object.keys(BOSS_ART).map(async (key) => {
    const healthy = await findArt('bosses', `${key}-0`);
    if (!healthy) return; // no stage-0 image = keep the built-in boss (and skip probing 1 & 2)
    const [hurt, beaten] = await Promise.all([findArt('bosses', `${key}-1`), findArt('bosses', `${key}-2`)]);
    CUSTOM_ART[key] = [healthy, hurt, beaten];
  }));
  return Object.keys(CUSTOM_ART).length;
}

// Best custom image for this stage: the exact stage if you drew it, else the closest healthier one
function customArtFor(key, stage) {
  const files = CUSTOM_ART[key];
  if (!files) return null;
  for (let s = stage; s >= 0; s--) {
    if (files[s]) return { url: files[s], exact: s === stage };
  }
  return null;
}

// Build the whole boss picture
function bossArtSVG(key, stage = 0, opts = {}) {
  const custom = customArtFor(key, stage);
  let body;
  if (custom) {
    // If you drew this damage stage yourself, we don't add our cracks/smoke on top.
    // If we're reusing a healthier image, the shared damage effects show the damage.
    const overlay = custom.exact && stage > 0 ? '' : damageOverlay(GENERIC_DMG, stage);
    body = `<image href="${custom.url}" x="0" y="0" width="160" height="160" preserveAspectRatio="xMidYMax meet"/>${overlay}`;
  } else {
    const art = BOSS_ART[key] || BOSS_ART.wyrm;
    body = art.art(stage) + damageOverlay(art.dmg, stage);
  }
  return `<svg class="boss-art ${stage >= 2 ? 'wobble' : ''} ${opts.cls || ''}" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" role="img">
    <ellipse cx="80" cy="152" rx="58" ry="7" fill="#000" opacity=".4"/>${body}</svg>`;
}

/* ==========================================================
   PIXEL SPRITES for raid bosses and Descent mini-bosses
   (bosses/raid/*.png, bosses/mini/*.png, drawn by tools/make-sprites.js).
   Same damage stages as the weekly bosses: cracks and smoke at
   stage 1, sparks and a wobble at stage 2.
   ========================================================== */
const RAID_BOSSES = [
  { key: 'tax_titan',         name: 'The Tax Titan',         icon: '🧾', line: 'Every receipt you ever lost, fused into stone.' },
  { key: 'dread_alarm',       name: 'The Dread Alarm',       icon: '⏰', line: 'It has never once been snoozed. It never will be.' },
  { key: 'dish_colossus',     name: 'The Dishpile Colossus', icon: '🍽️', line: 'Built from every "I\'ll soak it overnight".' },
  { key: 'endless_meeting',   name: 'The Endless Meeting',   icon: '📊', line: 'This could have been an email. It chose violence.' },
  { key: 'laundry_leviathan', name: 'The Laundry Leviathan', icon: '🧦', line: 'It rose from the bottom of the hamper.' },
  { key: 'overdue_dragon',    name: 'The Overdue Dragon',    icon: '🐲', line: 'It hoards library books. The fines are astronomical.' },
];
const MINI_BOSSES = [ // one per Descent zone, in zone order
  { key: 'mop_knight',     name: 'The Mop Knight' },
  { key: 'mushroom_clerk', name: 'The Mushroom Clerk' },
  { key: 'sock_mummy',     name: 'The Sock Mummy' },
  { key: 'spam_serpent',   name: 'The Spam Serpent' },
  { key: 'box_mimic',      name: 'The Box Mimic' },
  { key: 'snooze_yeti',    name: 'The Snooze Yeti' },
  { key: 'tome_golem',     name: 'The Tome Golem' },
  { key: 'void_kraken',    name: 'The Void Kraken' },
];
function spriteSVG(src, stage = 0, cls = '') {
  return `<svg class="boss-art ${stage >= 2 ? 'wobble' : ''} ${cls}" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" role="img">
    <ellipse cx="80" cy="152" rx="58" ry="7" fill="#000" opacity=".4"/>
    <image href="${src}" x="0" y="0" width="160" height="160" style="image-rendering:pixelated"/>${damageOverlay(GENERIC_DMG, stage)}</svg>`;
}
const raidArtSVG = (key, stage = 0) => spriteSVG(`bosses/raid/${key}.png`, stage);
const miniArtSVG = (key, stage = 0, cls = '') => spriteSVG(`bosses/mini/${key}.png`, stage, cls);
