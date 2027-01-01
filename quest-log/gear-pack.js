'use strict';
/* ==========================================================
   GEAR PACK: 120 extra shop items (20 per slot).
   Loaded right after avatar.js, and it simply pushes more objects
   onto the ITEMS list there. Same rules as avatar.js:
     - head / body / back art uses the full avatar coordinates
       (head center 100,78; torso 66..134 x 112..174)
     - weapon / offhand / pet art is drawn around (0,0) and moved
       to the hand or feet automatically
   Small helper functions below build repeated shapes (spikes,
   sparkles, capes, wings) so each item only says what is unique.
   ========================================================== */

const f1 = (n) => +n.toFixed(1); // round to 1 decimal so the SVG stays short
const range = (a, b, step) => { const out = []; for (let v = a; v <= b; v += step) out.push(v); return out; };

// A ring of n triangle spikes around (cx,cy): maces, suns, spiked shields
function spikes(cx, cy, r1, r2, n, fill) {
  let d = '';
  const w = (Math.PI / n) * 0.6;
  const p = (r, a) => `${f1(cx + r * Math.sin(a))} ${f1(cy - r * Math.cos(a))}`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    d += `M${p(r1, a - w)} L${p(r2, a)} L${p(r1, a + w)}Z`;
  }
  return `<path d="${d}" fill="${fill}"/>`;
}

// A 4-pointed twinkle star
function sparkle(x, y, r, fill, cls = '') {
  const k = r * 0.28;
  return `<path${cls ? ` class="${cls}"` : ''} d="M${x} ${f1(y - r)} L${f1(x + k)} ${f1(y - k)} L${f1(x + r)} ${y} L${f1(x + k)} ${f1(y + k)} L${x} ${f1(y + r)} L${f1(x - k)} ${f1(y + k)} L${f1(x - r)} ${y} L${f1(x - k)} ${f1(y - k)}Z" fill="${fill}"/>`;
}

// A little 5-petal flower
const flower = (x, y, c) => `<g transform="translate(${x} ${y})">
  <circle cy="-4.5" r="3.6" fill="${c}"/><circle cx="4.3" cy="-1.4" r="3.6" fill="${c}"/><circle cx="2.7" cy="3.7" r="3.6" fill="${c}"/>
  <circle cx="-2.7" cy="3.7" r="3.6" fill="${c}"/><circle cx="-4.3" cy="-1.4" r="3.6" fill="${c}"/><circle r="2.6" fill="#ffeb3b"/></g>`;

// Shared silhouettes
const CAPE_PATH  = 'M70 116 L130 116 L152 218 Q100 230 48 218Z';
const ROBE_PATH  = 'M66 116 Q100 106 134 116 L150 220 Q100 228 50 220Z';
const PLATE_PATH = 'M68 116 Q100 106 132 116 L130 166 Q100 176 70 166Z';
const GREAT_HELM = 'M52 118 L52 52 Q52 24 100 24 Q148 24 148 52 L148 118Z';
const ROBE_FEET  = '<ellipse cx="84" cy="224" rx="12" ry="5" fill="#24170f"/><ellipse cx="116" cy="224" rx="12" ry="5" fill="#24170f"/>';
const SHIELD_KITE = 'M-28 -36 L20 -36 L20 -4 Q16 26 -4 38 Q-24 26 -28 -4Z';

const pads = (fill, stroke, rx = 16, ry = 11) =>
  `<ellipse cx="56" cy="122" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
   <ellipse cx="144" cy="122" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const sleeves = (fill, stroke, h = 46) =>
  `<rect x="44" y="118" width="22" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
   <rect x="134" y="118" width="22" height="${h}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const belt = (fill, buckle) =>
  `<rect x="66" y="158" width="68" height="8" fill="${fill}"/><rect x="94" y="157" width="12" height="10" rx="2" fill="${buckle}"/>`;
// Draw a left wing and mirror it to make the right one; both flap
const wings = (art) => `<g class="flap">${art}</g><g transform="translate(200 0) scale(-1 1)"><g class="flap">${art}</g></g>`;
const cape = (fill, stroke, extra = '') =>
  `<g class="sway"><path d="${CAPE_PATH}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${extra}</g>`;
// Laurel leaves along the top of the head: [x, y, angle] for the left side, mirrored for the right
const LAUREL = [[58, 66, -78], [60, 56, -62], [66, 47, -48], [74, 40, -34], [84, 35, -20], [94, 32, -8]];
const laurelLeaves = (fill, stroke) => LAUREL.map(([x, y, a]) =>
  `<ellipse cx="${x}" cy="${y}" rx="8" ry="3.6" transform="rotate(${a} ${x} ${y})" fill="${fill}" stroke="${stroke}" stroke-width="1"/>` +
  `<ellipse cx="${200 - x}" cy="${y}" rx="8" ry="3.6" transform="rotate(${-a} ${200 - x} ${y})" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`).join('');

const GEAR_PACK = [
  /* ===================== HEAD (20) ===================== */
  { id: 'straw_hat', slot: 'head', name: "Farmhand's Straw Hat", rarity: 'common', price: 30, power: 1,
    desc: 'Grants immunity to sunburn and to being taken seriously.',
    svg: `<ellipse cx="100" cy="52" rx="64" ry="11" fill="#e6c36a" stroke="#a07d2c" stroke-width="2"/>
          <path d="M72 50 Q72 18 100 18 Q128 18 128 50Z" fill="#f0d27a" stroke="#a07d2c" stroke-width="2"/>
          <rect x="72" y="40" width="56" height="7" fill="#c0392b"/>
          <path d="M44 53 Q100 64 156 53 M84 22 L80 40 M100 18 V40 M116 22 L120 40" stroke="#a07d2c" stroke-width="1.3" fill="none" opacity=".6"/>` },
  { id: 'bandana', slot: 'head', name: 'Lucky Red Bandana', rarity: 'common', price: 35, power: 1,
    desc: 'Luck not included. Bandana is, though.',
    svg: `<path d="M142 58 L164 48 L160 64Z M142 60 L162 72 L150 78Z" fill="#c62828" stroke="#8e0000" stroke-width="1.5"/>
          <path d="M56 64 Q56 30 100 30 Q144 30 144 64 Q100 52 56 64Z" fill="#c62828" stroke="#8e0000" stroke-width="2"/>
          <circle cx="80" cy="44" r="2.5" fill="#fff"/><circle cx="100" cy="38" r="2.5" fill="#fff"/><circle cx="120" cy="44" r="2.5" fill="#fff"/>
          <circle cx="90" cy="53" r="2" fill="#fff"/><circle cx="111" cy="52" r="2" fill="#fff"/>` },
  { id: 'soup_pot', slot: 'head', name: 'Soup Pot Helmet', rarity: 'common', price: 45, power: 2,
    desc: 'Still a little warm. Do not ask about the soup.',
    svg: `<path d="M58 34 L44 34 L44 44 L60 44 M142 34 L156 34 L156 44 L140 44" fill="none" stroke="#37474f" stroke-width="4"/>
          <path d="M58 62 L62 24 Q100 14 138 24 L142 62Z" fill="#78909c" stroke="#37474f" stroke-width="2.5"/>
          <rect x="52" y="58" width="96" height="8" rx="3" fill="#90a4ae" stroke="#37474f" stroke-width="2"/>
          <path d="M74 30 Q86 24 100 24" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/>
          <ellipse cx="122" cy="71" rx="3" ry="5" fill="#ffa726"/>` },
  { id: 'beanie', slot: 'head', name: "Adventurer's Beanie", rarity: 'common', price: 55, power: 2,
    desc: 'Knitted by a grandmother who believes in you.',
    svg: `<circle cx="100" cy="20" r="10" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.5"/>
          <path d="M56 68 Q54 24 100 24 Q146 24 144 68Z" fill="#2e7d32" stroke="#1b5e20" stroke-width="2"/>
          <rect x="54" y="58" width="92" height="14" rx="6" fill="#43a047" stroke="#1b5e20" stroke-width="2"/>
          <path d="M66 60 v10 M78 60 v10 M90 60 v10 M102 60 v10 M114 60 v10 M126 60 v10 M138 60 v10" stroke="#1b5e20" stroke-width="1.5"/>` },
  { id: 'traffic_cone', slot: 'head', name: 'Cone of Authority', rarity: 'uncommon', price: 110, power: 4,
    desc: 'Found at a dungeon construction site. Commands respect.',
    svg: `<path d="M74 52 L94 -10 L106 -10 L126 52Z" fill="#ff6d00" stroke="#bf360c" stroke-width="2"/>
          <path d="M84 22 L116 22 L119 32 L81 32Z M90 4 L110 4 L112 12 L88 12Z" fill="#fafafa"/>
          <rect x="62" y="48" width="76" height="9" rx="2" fill="#e65100" stroke="#bf360c" stroke-width="2"/>` },
  { id: 'cat_ears', slot: 'head', name: 'Headband of Feline Grace', rarity: 'uncommon', price: 120, power: 4,
    desc: 'You now land on your feet. Emotionally.',
    svg: `<path d="M64 46 L66 12 L90 32Z M136 46 L134 12 L110 32Z" fill="#212121"/>
          <path d="M69 40 L70 22 L83 33Z M131 40 L130 22 L117 33Z" fill="#f48fb1"/>
          <path d="M58 66 Q56 30 100 30 Q144 30 142 66" fill="none" stroke="#212121" stroke-width="5"/>` },
  { id: 'chef_hat', slot: 'head', name: 'Toque of Fine Cuisine', rarity: 'uncommon', price: 130, power: 4,
    desc: 'Every meal you cook is now technically "a reduction".',
    svg: `<path d="M66 44 Q50 24 70 14 Q78 -6 100 4 Q122 -6 130 14 Q150 24 134 44Z" fill="#fff" stroke="#bdbdbd" stroke-width="2"/>
          <path d="M84 42 L82 26 M100 42 V22 M116 42 L118 26" stroke="#e0e0e0" stroke-width="2"/>
          <rect x="66" y="40" width="68" height="22" rx="3" fill="#fafafa" stroke="#bdbdbd" stroke-width="2"/>` },
  { id: 'tricorn', slot: 'head', name: 'Tricorn of Plunder', rarity: 'uncommon', price: 160, power: 5,
    desc: 'Arr. That is the whole description. Arr.',
    svg: `<path d="M140 30 Q170 4 176 -6 Q164 20 144 36Z" fill="#e53935"/>
          <path d="M40 50 Q60 14 100 22 Q140 14 160 50 Q130 40 100 56 Q70 40 40 50Z" fill="#263238" stroke="#111" stroke-width="2"/>
          <path d="M40 50 Q70 40 100 56 Q130 40 160 50" fill="none" stroke="#c9a227" stroke-width="3"/>
          <path d="M92 46 L108 52 M108 46 L92 52" stroke="#eee" stroke-width="2"/>
          <circle cx="100" cy="37" r="6" fill="#eee"/><circle cx="97.5" cy="36" r="1.6" fill="#111"/><circle cx="102.5" cy="36" r="1.6" fill="#111"/>` },
  { id: 'flower_crown', slot: 'head', name: 'Crown of Mild Allergies', rarity: 'uncommon', price: 190, power: 6,
    desc: 'Beautiful. Also, you will sneeze in every boss fight.',
    svg: `<path d="M56 62 Q60 36 100 34 Q140 36 144 62" fill="none" stroke="#558b2f" stroke-width="4"/>
          <ellipse cx="64" cy="49" rx="5" ry="2.5" transform="rotate(-60 64 49)" fill="#7cb342"/>
          <ellipse cx="136" cy="49" rx="5" ry="2.5" transform="rotate(60 136 49)" fill="#7cb342"/>
          ${flower(59, 58, '#f48fb1')}${flower(70, 43, '#fff176')}${flower(85, 36, '#ce93d8')}${flower(100, 33, '#ef5350')}
          ${flower(115, 36, '#90caf9')}${flower(130, 43, '#fff176')}${flower(141, 58, '#f48fb1')}` },
  { id: 'ranger_hood', slot: 'head', name: "Ranger's Hood", rarity: 'rare', price: 300, power: 9,
    desc: 'Makes you 40% more mysterious in taverns.',
    svg: `<path d="M48 112 Q40 30 100 22 Q160 30 152 112 L138 112 Q144 50 100 46 Q56 50 62 112Z" fill="#2e7d32" stroke="#1b5e20" stroke-width="2"/>
          <path d="M62 70 Q66 48 100 46 Q134 48 138 70 Q120 56 100 58 Q80 56 62 70Z" fill="#1b5e20" opacity=".6"/>
          <path d="M70 32 Q100 22 130 32" stroke="#66bb6a" stroke-width="2" fill="none" opacity=".6"/>` },
  { id: 'great_helm', slot: 'head', name: 'Bucket of Valor', rarity: 'rare', price: 340, power: 10,
    desc: 'Full face protection. Zero peripheral vision.',
    svg: `<path d="${GREAT_HELM}" fill="url(#g-steel)" stroke="#455a64" stroke-width="3"/>
          <rect x="62" y="74" width="76" height="8" rx="2" fill="#1c262b"/>
          <rect x="96" y="60" width="8" height="54" fill="#90a4ae" stroke="#455a64" stroke-width="1.5"/>
          <circle cx="84" cy="78" r="2" fill="#fff" opacity=".8"/><circle cx="116" cy="78" r="2" fill="#fff" opacity=".8"/>
          <circle cx="78" cy="98" r="2" fill="#263238"/><circle cx="86" cy="104" r="2" fill="#263238"/><circle cx="122" cy="98" r="2" fill="#263238"/><circle cx="114" cy="104" r="2" fill="#263238"/>
          <path d="M64 36 Q80 28 96 28" stroke="#fff" stroke-width="3" opacity=".5" fill="none" stroke-linecap="round"/>` },
  { id: 'plumed_helm', slot: 'head', name: 'Plumed Helm of Showing Off', rarity: 'rare', price: 400, power: 11,
    desc: 'The feather adds nothing. The feather is everything.',
    svg: `<path d="M100 26 Q96 -4 118 -12 Q146 -14 160 10 Q140 2 128 8 Q140 14 146 30 Q126 16 110 22Z" fill="#d32f2f" stroke="#8e0000" stroke-width="2"/>${IRON_HELM}` },
  { id: 'antlers', slot: 'head', name: 'Antlers of the Elk Lord', rarity: 'rare', price: 440, power: 12,
    desc: 'Doorways are now your greatest enemy.',
    svg: `<path d="M74 44 Q62 20 52 4 M62 24 L42 20 M56 12 L48 -4 M126 44 Q138 20 148 4 M138 24 L158 20 M144 12 L152 -4" stroke="#8d6e63" stroke-width="6" stroke-linecap="round" fill="none"/>
          <path d="M74 44 Q62 20 52 4 M126 44 Q138 20 148 4" stroke="#bcaaa4" stroke-width="2" fill="none" opacity=".7"/>
          <path d="M58 62 Q60 34 100 32 Q140 34 142 62" fill="none" stroke="#5d4037" stroke-width="4"/>` },
  { id: 'top_hat', slot: 'head', name: 'Top Hat of Dubious Business', rarity: 'rare', price: 480, power: 12,
    desc: 'Comes with a monocle and a timeshare offer.',
    svg: `<rect x="70" y="-4" width="60" height="50" rx="3" fill="#212121" stroke="#000" stroke-width="2"/>
          <rect x="70" y="32" width="60" height="9" fill="#7b1fa2"/>
          <ellipse cx="100" cy="48" rx="46" ry="8" fill="#212121" stroke="#000" stroke-width="2"/>
          <path d="M79 2 V28" stroke="#fff" stroke-width="3" opacity=".25"/>
          <circle cx="116" cy="84" r="10" fill="#fff" fill-opacity=".12" stroke="#c9a227" stroke-width="2.5"/>
          <path d="M126 86 Q132 110 124 126" stroke="#c9a227" stroke-width="1.2" fill="none"/>` },
  { id: 'kabuto', slot: 'head', name: 'Crescent Kabuto', rarity: 'epic', price: 700, power: 16,
    desc: 'The horns are decorative. The menace is not.',
    svg: `<path d="M50 66 L36 92 L60 86Z M150 66 L164 92 L140 86Z" fill="#b71c1c" stroke="#111" stroke-width="2"/>
          <path d="M52 70 Q50 26 100 24 Q150 26 148 70Z" fill="#263238" stroke="#111" stroke-width="2"/>
          <path d="M60 48 Q100 40 140 48 M56 58 Q100 50 144 58" stroke="#455a64" stroke-width="2" fill="none"/>
          <rect x="52" y="62" width="96" height="8" rx="3" fill="#b71c1c"/>
          <path d="M100 40 Q70 30 62 -4 Q82 22 100 26 Q118 22 138 -4 Q130 30 100 40Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2"/>
          <circle cx="100" cy="34" r="4" fill="#e53935"/>` },
  { id: 'halo', slot: 'head', name: 'Halo of Smug Virtue', rarity: 'epic', price: 820, power: 18,
    desc: 'You did ONE good deed and now everybody has to see it.',
    svg: `<ellipse cx="100" cy="12" rx="42" ry="14" fill="#fff59d" opacity=".25"/>
          <g class="pulse"><ellipse cx="100" cy="12" rx="34" ry="9" fill="none" stroke="#ffe082" stroke-width="6"/></g>
          <ellipse cx="100" cy="12" rx="34" ry="9" fill="none" stroke="#fff8e1" stroke-width="2"/>
          ${sparkle(64, 4, 5, '#fff8e1', 'pulse')}${sparkle(138, 20, 4, '#fff8e1', 'pulse')}` },
  { id: 'gold_laurels', slot: 'head', name: 'Golden Laurels', rarity: 'epic', price: 900, power: 19,
    desc: 'For winning at things. Any things. Laundry counts.',
    svg: `${laurelLeaves('url(#g-gold)', '#8a6414')}<circle cx="100" cy="31" r="4" fill="#e53935" stroke="#8a6414" stroke-width="1"/>` },
  { id: 'frost_crown', slot: 'head', name: 'Frost Crown', rarity: 'epic', price: 1050, power: 21,
    desc: 'Keeps your head cool under deadline pressure. Literally.',
    svg: `<path d="M60 48 L58 8 L72 30 L80 -4 L92 26 L100 -12 L108 26 L120 -4 L128 30 L142 8 L140 48Z" fill="url(#g-ice)" stroke="#0277bd" stroke-width="2"/>
          <rect x="58" y="40" width="84" height="10" rx="3" fill="#b3e5fc" stroke="#0277bd" stroke-width="2"/>
          <path d="M100 36 l5 6 -5 6 -5 -6z" fill="#e1f5fe" stroke="#0277bd"/>
          ${sparkle(72, 18, 4, '#fff', 'pulse')}${sparkle(126, 12, 5, '#fff', 'pulse')}` },
  { id: 'flame_crown', slot: 'head', name: 'Crown of the Burning Inbox', rarity: 'legendary', price: 1900, power: 27,
    desc: 'Every unread message fuels the fire. It will never go out.',
    svg: `<g transform="translate(78 32) scale(.8)"><g class="flicker">${FLAME}</g></g>
          <g transform="translate(100 30) scale(1.15)"><g class="flicker">${FLAME}</g></g>
          <g transform="translate(122 32) scale(.8)"><g class="flicker">${FLAME}</g></g>
          <path d="M62 52 L62 30 L74 38 L86 28 L100 36 L114 28 L126 38 L138 30 L138 52Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2"/>
          <circle cx="80" cy="44" r="3.5" fill="#ff5722"/><circle cx="100" cy="44" r="4.5" fill="#ff1744"/><circle cx="120" cy="44" r="3.5" fill="#ff5722"/>` },
  { id: 'void_helm', slot: 'head', name: 'Helm of the Endless Void', rarity: 'legendary', price: 2600, power: 34,
    desc: 'Stare into it long enough and it assigns you more tasks.',
    svg: `<path d="M60 44 Q30 30 34 -8 Q44 22 70 30Z M140 44 Q170 30 166 -8 Q156 22 130 30Z" fill="#311b92" stroke="#12005e" stroke-width="2"/>
          <path d="${GREAT_HELM}" fill="url(#g-void)" stroke="#12005e" stroke-width="3"/>
          <path d="M64 76 L92 82 L100 76 L108 82 L136 76 L132 90 L68 90Z" fill="#0d0221"/>
          <g class="pulse"><ellipse cx="82" cy="84" rx="7" ry="3" fill="#e040fb"/><ellipse cx="118" cy="84" rx="7" ry="3" fill="#e040fb"/>
          <path d="M100 38 l6 8 -6 8 -6 -8z" fill="#e040fb"/></g>
          <path d="M64 38 Q80 30 92 30" stroke="#b388ff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>` },

  /* ===================== BODY / ARMOR (20) ===================== */
  { id: 'potato_sack', slot: 'body', name: 'Potato Sack Tunic', rarity: 'common', price: 30, power: 1,
    desc: 'Smells earthy. Previous tenants: potatoes.',
    svg: `<path d="M64 112 L136 112 L138 176 L62 176Z" fill="#c8a165" stroke="#8d6e3f" stroke-width="2"/>
          <text x="100" y="146" font-size="13" text-anchor="middle" fill="#6d4c2a" font-family="Georgia,serif" font-weight="bold">SPUDS</text>
          <rect x="112" y="162" width="14" height="10" fill="#a1887f" stroke="#6d4c41" stroke-dasharray="2 2"/>
          <path d="M62 158 Q100 164 138 158" stroke="#8d6e3f" stroke-width="4" fill="none"/>` },
  { id: 'padded_vest', slot: 'body', name: 'Quilted Gambeson', rarity: 'common', price: 45, power: 2,
    desc: 'Basically armor made of blankets. Cozy AND defensive.',
    svg: `<rect x="68" y="113" width="64" height="56" rx="14" fill="#a1887f" stroke="#5d4037" stroke-width="2"/>
          <path d="M68 128 H132 M68 142 H132 M68 156 H132 M84 113 V169 M100 113 V169 M116 113 V169" stroke="#6d4c41" stroke-width="1.5" opacity=".6"/>
          ${pads('#8d6e63', '#5d4037', 13, 9)}` },
  { id: 'bathrobe', slot: 'body', name: 'Fluffy Bathrobe of Comfort', rarity: 'common', price: 60, power: 2,
    desc: 'You are not leaving the house. The house is the dungeon now.',
    svg: `${sleeves('#f8bbd0', '#c48b9f', 40)}
          <path d="M64 114 Q100 106 136 114 L142 206 Q100 214 58 206Z" fill="#f8bbd0" stroke="#c48b9f" stroke-width="2"/>
          <path d="M84 112 L100 150 L116 112" fill="none" stroke="#fce4ec" stroke-width="6"/>
          <rect x="64" y="152" width="72" height="7" fill="#ec407a"/>
          <path d="M96 158 L90 178 M104 158 L110 178" stroke="#ec407a" stroke-width="4"/>` },
  { id: 'smith_apron', slot: 'body', name: "Blacksmith's Apron", rarity: 'common', price: 70, power: 3,
    desc: 'Scorch marks sold separately. Actually, included.',
    svg: `<path d="M76 116 L70 108 M124 116 L130 108" stroke="#3e2723" stroke-width="3"/>
          <path d="M76 116 L124 116 L130 196 L70 196Z" fill="#5d4037" stroke="#3e2723" stroke-width="2"/>
          <rect x="86" y="150" width="28" height="16" rx="2" fill="#4e342e" stroke="#3e2723"/>
          <circle cx="112" cy="132" r="4" fill="#3e2723" opacity=".6"/><circle cx="84" cy="178" r="3" fill="#3e2723" opacity=".6"/>` },
  { id: 'studded_leather', slot: 'body', name: 'Studded Leather', rarity: 'uncommon', price: 120, power: 4,
    desc: 'The studs are mostly for attitude.',
    svg: `<rect x="67" y="113" width="66" height="54" rx="15" fill="#6d4c41" stroke="#3e2723" stroke-width="2"/>
          ${range(78, 122, 11).flatMap((x) => range(124, 156, 11).map((y) => `<circle cx="${x}" cy="${y}" r="2" fill="#cfd8dc"/>`)).join('')}
          ${pads('#5d4037', '#3e2723', 15, 10)}<circle cx="56" cy="122" r="2" fill="#cfd8dc"/><circle cx="144" cy="122" r="2" fill="#cfd8dc"/>` },
  { id: 'bronze_scale', slot: 'body', name: 'Bronze Scale Shirt', rarity: 'uncommon', price: 150, power: 5,
    desc: 'Like a fish, but brave.',
    svg: `<path d="M66 116 Q100 106 134 116 L132 168 Q100 176 68 168Z" fill="url(#p-bronze)" stroke="#6d4c1a" stroke-width="2.5"/>
          ${pads('url(#p-bronze)', '#6d4c1a', 15, 10)}<rect x="68" y="160" width="64" height="7" fill="#4e342e"/>` },
  { id: 'monk_wrap', slot: 'body', name: "Monk's Wrap", rarity: 'uncommon', price: 170, power: 6,
    desc: 'Inner peace not guaranteed. Outer peace somewhat likely.',
    svg: `<path d="M66 114 Q100 108 134 114 L134 172 L66 172Z" fill="#ff8f00" stroke="#bf6000" stroke-width="2"/>
          <path d="M80 113 L120 168 M120 113 L100 140" stroke="#bf6000" stroke-width="3" fill="none"/>
          <rect x="64" y="156" width="72" height="10" fill="#4e342e"/>
          <path d="M118 164 L124 186 M124 164 L132 182" stroke="#4e342e" stroke-width="4"/>` },
  { id: 'ranger_coat', slot: 'body', name: "Ranger's Long Coat", rarity: 'uncommon', price: 200, power: 6,
    desc: 'Billows dramatically. Pockets full of trail mix.',
    svg: `${sleeves('#33691e', '#1b3d0c', 50)}
          <path d="M64 114 Q100 106 136 114 L144 200 L108 196 L100 150 L92 196 L56 200Z" fill="#33691e" stroke="#1b3d0c" stroke-width="2"/>
          <path d="M80 112 L100 132 L120 112 L126 120 L100 144 L74 120Z" fill="#558b2f"/>
          ${belt('#3e2723', '#c9a227')}` },
  { id: 'brigandine', slot: 'body', name: 'Riveted Brigandine', rarity: 'uncommon', price: 220, power: 7,
    desc: 'Four hundred rivets. You counted. You had time.',
    svg: `<rect x="67" y="113" width="66" height="54" rx="12" fill="#1a237e" stroke="#0d1347" stroke-width="2"/>
          ${range(122, 158, 9).flatMap((y) => range(74, 126, 8).map((x) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#ffd54f"/>`)).join('')}
          ${pads('url(#g-steel)', '#455a64', 15, 10)}` },
  { id: 'paladin_tabard', slot: 'body', name: 'Tabard of the Dawn', rarity: 'rare', price: 320, power: 9,
    desc: 'Righteousness, now in machine-washable fabric.',
    svg: `<rect x="66" y="112" width="68" height="58" rx="18" fill="url(#p-chain)" stroke="#5f6b73" stroke-width="2"/>
          ${sleeves('url(#p-chain)', '#5f6b73', 30)}
          <path d="M80 114 L120 114 L122 196 L100 188 L78 196Z" fill="#fafafa" stroke="#bdbdbd" stroke-width="2"/>
          <path d="M100 124 V128 M100 152 V156 M84 140 H88 M112 140 H116 M89 129 l3 3 M108 148 l3 3 M111 129 l-3 3 M92 148 l-3 3" stroke="#c9a227" stroke-width="2.5"/>
          <circle cx="100" cy="140" r="9" fill="url(#g-gold)"/>${belt('#8d6e63', '#c9a227')}` },
  { id: 'samurai_do', slot: 'body', name: 'Lacquered Lamellar', rarity: 'rare', price: 380, power: 10,
    desc: 'Hundreds of tiny plates, laced by someone with patience.',
    svg: `<path d="M66 168 L134 168 L140 196 L60 196Z" fill="#8e0000" stroke="#4a0000" stroke-width="2"/>
          <path d="M78 168 L76 196 M92 168 L91 196 M108 168 L109 196 M122 168 L124 196" stroke="#4a0000" stroke-width="1.5"/>
          <path d="M66 116 Q100 108 134 116 L132 170 L68 170Z" fill="#b71c1c" stroke="#4a0000" stroke-width="2"/>
          <path d="M67 128 H133 M67 140 H133 M67 152 H133" stroke="#311b1b" stroke-width="2"/>
          ${range(74, 126, 8).map((x) => `<path d="M${x} 122 v4 M${x} 134 v4 M${x} 146 v4 M${x} 158 v4" stroke="#ffd54f" stroke-width="1.5"/>`).join('')}
          <path d="M38 116 L66 112 L68 140 L42 146Z M162 116 L134 112 L132 140 L158 146Z" fill="#b71c1c" stroke="#4a0000" stroke-width="2"/>
          <path d="M40 126 L67 122 M41 136 L67 132 M160 126 L133 122 M159 136 L133 132" stroke="#311b1b" stroke-width="1.5"/>` },
  { id: 'necro_robe', slot: 'body', name: 'Robe of the Night Shift', rarity: 'rare', price: 420, power: 11,
    desc: 'For raising the dead and also staying up way too late.',
    svg: `<path d="${ROBE_PATH}" fill="#212121" stroke="#000" stroke-width="2"/>
          <path d="M50 212 Q100 220 150 212 L150 220 Q100 228 50 220Z" fill="#6a1b9a"/>
          <rect x="62" y="156" width="76" height="7" fill="#6a1b9a"/>
          <circle cx="100" cy="134" r="9" fill="#e0e0e0"/><rect x="94" y="140" width="12" height="6" rx="2" fill="#e0e0e0"/>
          <circle cx="96.5" cy="133" r="2.4" fill="#111"/><circle cx="103.5" cy="133" r="2.4" fill="#111"/>
          <path d="M96 142 v4 M100 142 v4 M104 142 v4" stroke="#111" stroke-width="1"/>${ROBE_FEET}` },
  { id: 'bone_armor', slot: 'body', name: 'Ribcage Cuirass', rarity: 'rare', price: 460, power: 12,
    desc: 'Ethically sourced from a skeleton who lost a bet.',
    svg: `<rect x="67" y="113" width="66" height="56" rx="16" fill="#3e2723" stroke="#1b0f0b" stroke-width="2"/>
          <rect x="97" y="116" width="6" height="44" rx="3" fill="#efebe9"/>
          <path d="M97 124 Q80 122 72 132 M103 124 Q120 122 128 132 M97 134 Q80 132 72 142 M103 134 Q120 132 128 142 M97 144 Q82 142 74 152 M103 144 Q118 142 126 152" stroke="#efebe9" stroke-width="4" fill="none" stroke-linecap="round"/>
          <circle cx="56" cy="122" r="12" fill="#efebe9" stroke="#8d8378" stroke-width="2"/><circle cx="52" cy="121" r="2.5" fill="#222"/><circle cx="60" cy="121" r="2.5" fill="#222"/>
          <circle cx="144" cy="122" r="12" fill="#efebe9" stroke="#8d8378" stroke-width="2"/><circle cx="140" cy="121" r="2.5" fill="#222"/><circle cx="148" cy="121" r="2.5" fill="#222"/>` },
  { id: 'crystal_cuirass', slot: 'body', name: 'Amethyst Cuirass', rarity: 'rare', price: 500, power: 13,
    desc: 'Grown, not forged. It hums when you are productive.',
    svg: `<path d="M42 126 L52 106 L66 118 L60 134Z M158 126 L148 106 L134 118 L140 134Z" fill="url(#g-crystal)" stroke="#6a1b9a" stroke-width="2"/>
          <path d="M66 116 L100 108 L134 116 L130 168 L100 176 L70 168Z" fill="url(#g-crystal)" stroke="#6a1b9a" stroke-width="2"/>
          <path d="M66 116 L100 140 L134 116 M100 108 V176 M70 168 L100 140 L130 168" stroke="#fff" stroke-width="1.5" opacity=".6" fill="none"/>
          <circle class="pulse" cx="100" cy="140" r="5" fill="#fff"/>` },
  { id: 'gilded_plate', slot: 'body', name: 'Gilded Plate', rarity: 'epic', price: 750, power: 16,
    desc: 'Excessive? Yes. Shiny? Extremely.',
    svg: `<path d="${PLATE_PATH}" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2.5"/>
          <path d="M100 114 L100 168" stroke="#b8860b" stroke-width="2"/>
          <path d="M78 126 Q90 138 100 138 Q110 138 122 126" stroke="#fff" stroke-width="2" opacity=".6" fill="none"/>
          ${pads('url(#g-gold)', '#8a6414', 17, 12)}<rect x="68" y="158" width="64" height="8" fill="#5d4037"/>
          <circle cx="100" cy="148" r="5" fill="#e53935" stroke="#8a6414" stroke-width="1.5"/>` },
  { id: 'frost_plate', slot: 'body', name: 'Frostforged Plate', rarity: 'epic', price: 880, power: 18,
    desc: 'Cold to the touch. Colder to your enemies.',
    svg: `<path d="M40 122 L44 100 L52 112 L56 94 L64 114Z M160 122 L156 100 L148 112 L144 94 L136 114Z" fill="url(#g-ice)" stroke="#0277bd" stroke-width="1.5"/>
          <path d="${PLATE_PATH}" fill="url(#g-ice)" stroke="#0277bd" stroke-width="2.5"/>
          ${pads('url(#g-ice)', '#0277bd', 17, 12)}
          <path d="M100 124 V152 M88 138 H112 M92 130 L108 146 M108 130 L92 146" stroke="#fff" stroke-width="2" opacity=".8"/>
          <rect x="68" y="158" width="64" height="8" fill="#01579b"/>` },
  { id: 'starlight_robe', slot: 'body', name: 'Robe of Starlight', rarity: 'epic', price: 980, power: 20,
    desc: 'Contains a small, polite galaxy.',
    svg: `<path d="${ROBE_PATH}" fill="url(#g-night)" stroke="#0d0a3a" stroke-width="2"/>
          <path d="M50 212 Q100 220 150 212 L150 220 Q100 228 50 220Z" fill="#ffe082"/>
          <rect x="62" y="156" width="76" height="7" fill="#ffe082"/>
          ${[[80, 130, 4], [118, 138, 5], [94, 178, 4], [126, 196, 3], [70, 196, 3.5], [110, 170, 3]].map(([x, y, r]) => sparkle(x, y, r, '#fff8e1', 'pulse')).join('')}
          <circle cx="100" cy="132" r="7" fill="#fff59d"/><circle cx="103" cy="130" r="6" fill="#1a237e"/>${ROBE_FEET}` },
  { id: 'obsidian_plate', slot: 'body', name: 'Obsidian Warplate', rarity: 'epic', price: 1100, power: 21,
    desc: 'Volcanic glass with magma still sloshing inside.',
    svg: `<path d="${PLATE_PATH}" fill="#212121" stroke="#000" stroke-width="2.5"/>
          ${pads('#2b2b2b', '#000', 18, 13)}
          <g class="pulse"><path d="M80 124 L90 138 L86 152 M118 122 L110 136 L116 150 M100 160 L96 168 M52 118 L58 126 M148 118 L142 126" stroke="#ff6d00" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>
          <path d="M78 120 Q100 112 122 120" stroke="#757575" stroke-width="2" fill="none"/>` },
  { id: 'phoenix_mail', slot: 'body', name: 'Phoenix Feather Mail', rarity: 'legendary', price: 2100, power: 30,
    desc: 'If you burn out, it reboots you. Mostly.',
    svg: `<path d="M56 112 Q28 102 30 132 Q42 120 52 136Z M144 112 Q172 102 170 132 Q158 120 148 136Z" fill="url(#g-phoenix)" stroke="#bf360c" stroke-width="1.5"/>
          <path d="${PLATE_PATH}" fill="url(#g-phoenix)" stroke="#bf360c" stroke-width="2.5"/>
          ${range(80, 120, 10).map((x) => `<path d="M${x} 126 Q${x + 5} 140 ${x} 152 Q${x - 5} 140 ${x} 126Z" fill="#ffeb3b" opacity=".7"/>`).join('')}
          <rect x="68" y="158" width="64" height="8" fill="#bf360c"/>
          <g class="pulse"><circle cx="100" cy="122" r="6" fill="#fff59d"/></g>` },
  { id: 'void_robe', slot: 'body', name: 'Vestments of the Final Boss', rarity: 'legendary', price: 2800, power: 36,
    desc: 'You ARE the final boss now. Act accordingly.',
    svg: `<path d="M44 124 L50 98 L62 116Z M156 124 L150 98 L138 116Z" fill="#311b92" stroke="#12005e" stroke-width="2"/>
          <path d="${ROBE_PATH}" fill="url(#g-void)" stroke="#12005e" stroke-width="2"/>
          <path d="M50 212 Q100 220 150 212 L150 220 Q100 228 50 220Z" fill="#e040fb"/>
          <path d="M100 116 L100 222" stroke="#e040fb" stroke-width="2" opacity=".6"/>
          <g class="pulse"><ellipse cx="100" cy="138" rx="12" ry="7" fill="#e040fb"/><circle cx="100" cy="138" r="4" fill="#0d0221"/>
          <path d="M70 180 l4 -6 4 6 M120 190 l4 -6 4 6 M84 200 l3 -5 3 5" stroke="#e040fb" stroke-width="1.5" fill="none"/></g>
          ${ROBE_FEET}` },

  /* ===================== WEAPON (20) — held in the right hand ===================== */
  { id: 'stick', slot: 'weapon', name: 'A Stick', rarity: 'common', price: 15, power: 1,
    desc: 'It is a stick. You knew that. It knows that.',
    svg: `<path d="M0 18 Q-3 -20 2 -50 Q4 -64 -2 -78" stroke="#8d6e63" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M1 -40 Q12 -46 14 -56" stroke="#8d6e63" stroke-width="3" fill="none" stroke-linecap="round"/>
          <ellipse cx="15" cy="-59" rx="5" ry="3" fill="#7cb342"/>` },
  { id: 'battle_broom', slot: 'weapon', name: 'Broom of Tidy Justice', rarity: 'common', price: 35, power: 1,
    desc: 'Sweeps enemies AND floors. Multitasking.',
    svg: `<rect x="-2.5" y="-90" width="5" height="104" rx="2" fill="#a1887f"/>
          <path d="M-4 -86 L-16 -122 L16 -122 L4 -86Z" fill="#fbc02d" stroke="#c49000" stroke-width="1.5"/>
          <path d="M-8 -118 L-3 -90 M0 -120 V-90 M8 -118 L3 -90" stroke="#c49000" stroke-width="1"/>
          <rect x="-6" y="-92" width="12" height="6" fill="#c62828"/>` },
  { id: 'wooden_club', slot: 'weapon', name: 'Knobbly Club', rarity: 'common', price: 45, power: 2,
    desc: 'The oldest problem-solving tool. Still undefeated.',
    svg: `<path d="M-3 10 L-5 -20 Q-14 -60 -6 -76 Q4 -86 12 -72 Q16 -52 5 -20 L3 10Z" fill="#8d6e63" stroke="#4e342e" stroke-width="2"/>
          <circle cx="-2" cy="-54" r="2.5" fill="#5d4037"/><circle cx="6" cy="-66" r="2" fill="#5d4037"/>
          <path d="M8 -46 L18 -48" stroke="#90a4ae" stroke-width="2"/>` },
  { id: 'short_sword', slot: 'weapon', name: 'Short Sword', rarity: 'common', price: 70, power: 3,
    desc: 'Compensates for nothing. Very well-adjusted sword.',
    svg: `<path d="M-4 -12 L4 -12 L4 -58 L0 -68 L-4 -58Z" fill="#cfd8dc" stroke="#607d8b" stroke-width="1.5"/>
          <rect x="-11" y="-15" width="22" height="5" rx="2" fill="#795548"/>
          <rect x="-2.5" y="-10" width="5" height="16" fill="#4e342e"/><circle cx="0" cy="8" r="3.5" fill="#795548"/>` },
  { id: 'spear', slot: 'weapon', name: 'Pointy Spear', rarity: 'uncommon', price: 120, power: 4,
    desc: 'Lets you poke problems from a respectful distance.',
    svg: `<rect x="-2" y="-112" width="4" height="140" rx="2" fill="#8d6e63"/>
          <path d="M0 -130 L7 -112 L0 -106 L-7 -112Z" fill="url(#g-steel)" stroke="#546e7a" stroke-width="1.5"/>
          <rect x="-3.5" y="-106" width="7" height="6" fill="#c62828"/>` },
  { id: 'flanged_mace', slot: 'weapon', name: 'Mace of Gentle Persuasion', rarity: 'uncommon', price: 140, power: 5,
    desc: 'It persuades. It is not gentle.',
    svg: `<rect x="-2.5" y="-60" width="5" height="72" rx="2" fill="#5d4037"/>
          ${spikes(0, -72, 11, 19, 8, '#90a4ae')}
          <circle cx="0" cy="-72" r="12" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
          <circle cx="0" cy="8" r="3.5" fill="#90a4ae"/>` },
  { id: 'crossbow', slot: 'weapon', name: 'Hand Crossbow', rarity: 'uncommon', price: 180, power: 6,
    desc: 'Point. Click. Problem solved.',
    svg: `<rect x="-3" y="-60" width="6" height="70" rx="2" fill="#6d4c41"/>
          <path d="M-30 -52 Q0 -70 30 -52" stroke="#5d4037" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M-30 -52 L0 -40 L30 -52" stroke="#eee" stroke-width="1.2" fill="none"/>
          <path d="M0 -40 L0 -74" stroke="#90a4ae" stroke-width="2"/><path d="M0 -80 l3.5 7 h-7z" fill="#90a4ae"/>` },
  { id: 'warhammer', slot: 'weapon', name: 'Warhammer', rarity: 'uncommon', price: 200, power: 6,
    desc: 'When every problem looks like a nail.',
    svg: `<rect x="-2.5" y="-80" width="5" height="96" rx="2" fill="#6d4c41"/>
          <rect x="-18" y="-92" width="36" height="20" rx="3" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
          <path d="M18 -88 L28 -82 L18 -76Z" fill="#90a4ae"/>
          <path d="M-14 -88 H10" stroke="#fff" stroke-width="2" opacity=".5"/>` },
  { id: 'scimitar', slot: 'weapon', name: 'Desert Scimitar', rarity: 'uncommon', price: 220, power: 7,
    desc: 'Curved, so it can cut corners. Like you.',
    svg: `<path d="M-3 -12 Q-8 -50 8 -86 Q24 -60 4 -12Z" fill="#e0e0e0" stroke="#78909c" stroke-width="1.5"/>
          <path d="M-1 -20 Q-4 -50 8 -78" stroke="#fff" stroke-width="1.5" fill="none" opacity=".7"/>
          <path d="M-12 -12 Q0 -18 12 -12" stroke="#c9a227" stroke-width="4" fill="none" stroke-linecap="round"/>
          <rect x="-2.5" y="-10" width="5" height="16" fill="#4e342e"/><circle cx="0" cy="8" r="3.5" fill="#c9a227"/>` },
  { id: 'trident', slot: 'weapon', name: 'Trident of the Tides', rarity: 'rare', price: 320, power: 9,
    desc: 'Smells faintly of the sea. And of victory.',
    svg: `<rect x="-2" y="-96" width="4" height="124" rx="2" fill="#00838f"/>
          <path d="M-13 -96 V-118 M13 -96 V-118 M0 -96 V-124 M-15 -96 H15" stroke="#e0b54a" stroke-width="4" fill="none" stroke-linecap="round"/>
          <path d="M0 -132 l4.5 9 h-9z M-13 -126 l4 8 h-8z M13 -126 l4 8 h-8z" fill="#ffe082" stroke="#8a6414" stroke-width="1"/>` },
  { id: 'katana', slot: 'weapon', name: 'Folded Katana', rarity: 'rare', price: 360, power: 10,
    desc: 'Folded a thousand times, just like your laundry should be.',
    svg: `<path d="M-2.5 -16 Q-4 -70 6 -110 Q2 -70 2.5 -16Z" fill="#eceff1" stroke="#78909c" stroke-width="1.2"/>
          <ellipse cx="0" cy="-14" rx="8" ry="3" fill="#212121"/>
          <rect x="-2.5" y="-12" width="5" height="26" fill="#1a237e"/>
          <path d="M-2.5 -8 l5 4 M-2.5 0 l5 4 M-2.5 8 l5 4" stroke="#fff" stroke-width="1"/>` },
  { id: 'scythe', slot: 'weapon', name: 'Scythe of Overdue Tasks', rarity: 'rare', price: 420, power: 11,
    desc: 'It comes for every deadline eventually.',
    svg: `<rect x="-2.5" y="-112" width="5" height="138" rx="2" fill="#4e342e"/>
          <path d="M0 -110 Q32 -120 44 -88 Q26 -104 0 -98Z" fill="url(#g-steel)" stroke="#37474f" stroke-width="1.5"/>
          <rect x="-4" y="-58" width="8" height="6" rx="2" fill="#37474f"/>` },
  { id: 'frost_wand', slot: 'weapon', name: 'Wand of Brain Freeze', rarity: 'rare', price: 450, power: 12,
    desc: 'Like eating ice cream too fast, but as a spell.',
    svg: `<rect x="-2.5" y="-50" width="5" height="60" rx="2" fill="#eceff1" stroke="#90a4ae"/>
          <path d="M0 -78 L9 -62 L0 -48 L-9 -62Z" fill="url(#g-ice)" stroke="#0277bd" stroke-width="1.5"/>
          <g class="pulse"><path d="M0 -92 V-84 M-6 -88 H6 M-4 -92 L4 -84 M4 -92 L-4 -84" stroke="#b3e5fc" stroke-width="1.5"/></g>
          ${sparkle(12, -70, 3.5, '#e1f5fe', 'pulse')}` },
  { id: 'morningstar', slot: 'weapon', name: 'Morningstar', rarity: 'rare', price: 480, power: 12,
    desc: 'Not a morning person? Neither is this.',
    svg: `<rect x="-2.5" y="-40" width="5" height="52" rx="2" fill="#5d4037"/>
          <path d="M0 -42 Q8 -54 14 -62 Q20 -70 22 -74" stroke="#90a4ae" stroke-width="2.5" fill="none" stroke-dasharray="4 2"/>
          ${spikes(24, -84, 9, 16, 9, '#90a4ae')}
          <circle cx="24" cy="-84" r="10" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>` },
  { id: 'halberd', slot: 'weapon', name: 'Halberd of the Night Watch', rarity: 'epic', price: 720, power: 16,
    desc: 'Axe, spear and hook. The Swiss army knife of polearms.',
    svg: `<rect x="-2.5" y="-112" width="5" height="140" rx="2" fill="#5d4037"/>
          <path d="M2 -104 Q30 -110 34 -84 Q28 -70 2 -76Z" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
          <path d="M-2 -100 L-14 -92 L-2 -86Z" fill="#90a4ae" stroke="#455a64"/>
          <path d="M0 -130 L4.5 -112 L-4.5 -112Z" fill="url(#g-steel)" stroke="#455a64" stroke-width="1.5"/>
          <path d="M-4 -70 h8 v10 h-8z" fill="#b71c1c"/>` },
  { id: 'storm_spear', slot: 'weapon', name: 'Bolt of Strongly Worded Email', rarity: 'epic', price: 880, power: 18,
    desc: '"Per my last message..." Critical hit.',
    svg: `<path d="M0 -60 m-18 0 a18 50 0 1 0 36 0 a18 50 0 1 0 -36 0" fill="#fff59d" opacity=".25"/>
          <g class="pulse"><path d="M-3 20 L4 -20 L-6 -24 L6 -70 L-4 -74 L8 -122 L-14 -64 L-2 -60 L-14 -16 L-4 -12Z" fill="#ffeb3b" stroke="#f57f17" stroke-width="2"/></g>` },
  { id: 'holy_hammer', slot: 'weapon', name: 'Maul of Righteous Fury', rarity: 'epic', price: 960, power: 19,
    desc: 'Every swing makes a little choir noise.',
    svg: `<rect x="-3" y="-78" width="6" height="94" rx="3" fill="#eceff1" stroke="#c9a227"/>
          <g class="pulse"><rect x="-28" y="-104" width="56" height="38" rx="10" fill="#fff59d" opacity=".35"/></g>
          <rect x="-22" y="-98" width="44" height="26" rx="5" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2"/>
          <path d="M0 -94 V-76 M-7 -86 H7" stroke="#fff8e1" stroke-width="3"/>
          <circle cx="0" cy="12" r="4" fill="#c9a227"/>` },
  { id: 'crystal_staff', slot: 'weapon', name: 'Staff of the Amethyst Choir', rarity: 'epic', price: 1080, power: 21,
    desc: 'The crystals sing. Unfortunately, only showtunes.',
    svg: `<rect x="-3" y="-100" width="6" height="136" rx="3" fill="#4a148c"/>
          <path d="M-6 -104 L-14 -118 L-10 -100Z M6 -104 L14 -118 L10 -100Z" fill="url(#g-crystal)" stroke="#6a1b9a"/>
          <g class="pulse"><path d="M0 -132 L9 -110 L0 -96 L-9 -110Z" fill="url(#g-crystal)" stroke="#6a1b9a" stroke-width="1.5"/></g>
          ${sparkle(-16, -128, 3.5, '#f3e5f5', 'pulse')}${sparkle(18, -96, 3, '#f3e5f5', 'pulse')}` },
  { id: 'starfall_blade', slot: 'weapon', name: 'Starfall Greatsword', rarity: 'legendary', price: 2300, power: 33,
    desc: 'Forged from a meteor that was running late.',
    svg: `<g class="pulse"><path d="M-10 -14 Q-16 -60 0 -108 Q16 -60 10 -14Z" fill="#b388ff" opacity=".4"/></g>
          ${SWORD_BLADE('url(#g-night)', '#b388ff')}
          ${sparkle(0, -32, 3.5, '#fff8e1', 'pulse')}${sparkle(0, -56, 3, '#fff8e1', 'pulse')}${sparkle(0, -78, 2.5, '#fff8e1', 'pulse')}
          <path d="M-16 -15 Q0 -9 16 -15 L14 -10 Q0 -5 -14 -10Z" fill="url(#g-gold)" stroke="#8a6414"/>
          <rect x="-2.5" y="-9" width="5" height="16" fill="#1a237e"/>${sparkle(0, 11, 5, '#ffe082')}` },
  { id: 'rubber_chicken', slot: 'weapon', name: 'The Rubber Chicken of Doom', rarity: 'legendary', price: 3000, power: 38,
    desc: 'The most feared weapon in the realm. Nobody knows why. It squeaks.',
    svg: `<g class="pulse"><ellipse cx="0" cy="-50" rx="24" ry="50" fill="#ffd54f" opacity=".3"/></g>
          <path d="M-3 12 L-2 -14 M3 12 L2 -14 M-3 12 l-4 4 M3 12 l4 4" stroke="#ff9800" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="0" cy="-34" rx="11" ry="22" fill="#ffeb3b" stroke="#f9a825" stroke-width="2"/>
          <path d="M-10 -36 Q-18 -30 -14 -20 M10 -36 Q18 -30 14 -20" stroke="#f9a825" stroke-width="3" fill="none"/>
          <ellipse cx="0" cy="-66" rx="5.5" ry="14" fill="#ffeb3b" stroke="#f9a825" stroke-width="2"/>
          <circle cx="0" cy="-82" r="8" fill="#ffeb3b" stroke="#f9a825" stroke-width="2"/>
          <path d="M-4 -89 l2 -6 2 4 2 -5 2 6z" fill="#e53935"/>
          <path d="M7 -83 L17 -80 L7 -77Z" fill="#ff9800"/><path d="M3 -86 l3 3 M6 -86 l-3 3" stroke="#111" stroke-width="1.4"/>` },

  /* ===================== OFFHAND (20) — held in the left hand ===================== */
  { id: 'coffee_mug', slot: 'offhand', name: 'Mug of Lukewarm Coffee', rarity: 'common', price: 20, power: 1,
    desc: 'Restores 3 HP. Was hot two hours ago.',
    svg: `<path d="M-3 -26 q-4 -6 0 -12 M4 -26 q4 -6 0 -12" stroke="#fff" opacity=".5" stroke-width="2" fill="none"/>
          <path d="M-10 -16 Q-20 -16 -20 -9 Q-20 -2 -10 -2" fill="none" stroke="#90a4ae" stroke-width="3"/>
          <rect x="-10" y="-22" width="20" height="24" rx="3" fill="#eceff1" stroke="#90a4ae" stroke-width="2"/>
          <rect x="-8" y="-20" width="16" height="4" fill="#6d4c41"/>
          <path d="M-3 -10 l3 3 3 -3" stroke="#e53935" stroke-width="2" fill="none"/>` },
  { id: 'pot_lid', slot: 'offhand', name: 'Pot Lid Shield', rarity: 'common', price: 40, power: 2, front: true,
    desc: 'Clangs heroically. Blocks some things.',
    svg: `<ellipse cx="-4" cy="-4" rx="22" ry="22" fill="#b0bec5" stroke="#546e7a" stroke-width="3"/>
          <circle cx="-4" cy="-4" r="15" fill="none" stroke="#78909c" stroke-width="1.5"/>
          <rect x="-10" y="-8" width="12" height="7" rx="3" fill="#37474f"/>
          <path d="M-18 -14 Q-12 -22 -2 -22" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none" stroke-linecap="round"/>` },
  { id: 'lantern', slot: 'offhand', name: 'Trusty Lantern', rarity: 'common', price: 50, power: 2,
    desc: 'For dark dungeons and darker basements.',
    svg: `<path d="M-6 0 Q0 -8 6 0" stroke="#37474f" stroke-width="2" fill="none"/>
          <rect x="-9" y="4" width="18" height="4" fill="#37474f"/>
          <rect x="-8" y="8" width="16" height="20" rx="2" fill="#ffe082" stroke="#37474f" stroke-width="2"/>
          <rect x="-9" y="28" width="18" height="4" fill="#37474f"/>
          <g class="pulse"><circle cx="0" cy="18" r="5" fill="#ff9800"/></g>
          <path d="M-8 18 H8" stroke="#37474f" stroke-width="1.2"/>` },
  { id: 'buckler', slot: 'offhand', name: 'Steel Buckler', rarity: 'common', price: 65, power: 3, front: true,
    desc: 'Small, round, and better at punching than blocking.',
    svg: `<circle cx="-4" cy="-4" r="18" fill="url(#g-steel)" stroke="#455a64" stroke-width="3"/>
          <circle cx="-4" cy="-4" r="6" fill="#c9a227" stroke="#8a6414" stroke-width="1.5"/>
          <circle cx="-4" cy="-17" r="1.8" fill="#455a64"/><circle cx="-4" cy="9" r="1.8" fill="#455a64"/>
          <circle cx="-17" cy="-4" r="1.8" fill="#455a64"/><circle cx="9" cy="-4" r="1.8" fill="#455a64"/>` },
  { id: 'scroll', slot: 'offhand', name: 'Scroll of To-Do', rarity: 'uncommon', price: 110, power: 4,
    desc: 'An ancient list. Item one: "make a list".',
    svg: `<rect x="-8" y="-40" width="16" height="44" fill="#f5e6c4" stroke="#a1887f" stroke-width="1.5"/>
          <rect x="-11" y="-44" width="22" height="7" rx="3.5" fill="#d7c29a" stroke="#a1887f" stroke-width="1.5"/>
          <rect x="-11" y="0" width="22" height="7" rx="3.5" fill="#d7c29a" stroke="#a1887f" stroke-width="1.5"/>
          <path d="M-4 -32 H4 M-4 -26 H4 M-4 -20 H2 M-4 -14 H4" stroke="#8d6e63" stroke-width="1.5"/>
          <circle cx="8" cy="-8" r="4" fill="#c62828"/>` },
  { id: 'parry_dagger', slot: 'offhand', name: 'Parrying Dagger', rarity: 'uncommon', price: 120, power: 4,
    desc: 'For the stab you did not see coming. Yours.',
    svg: `<path d="M-2.5 -10 L2.5 -10 L2 -44 L0 -52 L-2 -44Z" fill="#eceff1" stroke="#78909c" stroke-width="1.2"/>
          <path d="M-12 -14 Q0 -6 12 -14" stroke="#c9a227" stroke-width="3" fill="none" stroke-linecap="round"/>
          <rect x="-2" y="-8" width="4" height="14" fill="#263238"/>` },
  { id: 'potion', slot: 'offhand', name: 'Suspicious Potion', rarity: 'uncommon', price: 130, power: 5,
    desc: 'Label says "probably healing". Bold of it.',
    svg: `<path d="M-4 -40 L4 -40 L4 -28 Q16 -22 14 -8 Q12 4 0 4 Q-12 4 -14 -8 Q-16 -22 -4 -28Z" fill="#76ff03" fill-opacity=".85" stroke="#33691e" stroke-width="2"/>
          <rect x="-5" y="-46" width="10" height="7" rx="2" fill="#8d6e63"/>
          <circle class="pulse" cx="-5" cy="-14" r="2.5" fill="#ccff90"/><circle class="pulse" cx="5" cy="-20" r="1.8" fill="#ccff90"/>
          <text x="0" y="-4" font-size="12" text-anchor="middle" fill="#1b5e20" font-weight="bold" font-family="sans-serif">?</text>` },
  { id: 'tower_shield', slot: 'offhand', name: 'Tower Shield', rarity: 'uncommon', price: 190, power: 6, front: true,
    desc: 'Basically a door you carry around. Knock knock.',
    svg: `<rect x="-26" y="-50" width="44" height="80" rx="6" fill="#5d4037" stroke="#3e2723" stroke-width="3"/>
          <rect x="-20" y="-44" width="32" height="68" rx="4" fill="none" stroke="#8d6e63" stroke-width="2"/>
          <path d="M-26 -24 H18 M-26 8 H18" stroke="#90a4ae" stroke-width="4"/>
          <circle cx="-22" cy="-24" r="1.8" fill="#37474f"/><circle cx="14" cy="-24" r="1.8" fill="#37474f"/>
          <circle cx="-22" cy="8" r="1.8" fill="#37474f"/><circle cx="14" cy="8" r="1.8" fill="#37474f"/>` },
  { id: 'crystal_ball', slot: 'offhand', name: 'Crystal Ball', rarity: 'uncommon', price: 210, power: 7,
    desc: 'Predicts the future: you, doing your quests.',
    svg: `<circle cx="0" cy="-16" r="15" fill="url(#g-orb)" stroke="#1565c0" stroke-width="1.5"/>
          <path d="M-7 -14 Q0 -24 7 -16 Q2 -10 -3 -16" stroke="#e1f5fe" stroke-width="1.5" fill="none" opacity=".7"/>
          <g class="pulse"><circle cx="-6" cy="-22" r="3.5" fill="#fff" opacity=".85"/></g>
          <path d="M-11 -2 L11 -2 L8 6 L-8 6Z" fill="#6d4c41" stroke="#3e2723"/>` },
  { id: 'heater_shield', slot: 'offhand', name: 'Chevron Heater Shield', rarity: 'rare', price: 320, power: 9, front: true,
    desc: 'The pointy stripe means business.',
    svg: `<path d="M-26 -32 L18 -32 L18 -6 Q14 20 -4 32 Q-22 20 -26 -6Z" fill="#1565c0" stroke="#cfd8dc" stroke-width="4"/>
          <path d="M-24 -12 L-4 10 L16 -12" fill="none" stroke="#ffd54f" stroke-width="6"/>
          <circle cx="-4" cy="-20" r="4" fill="#ffd54f"/>` },
  { id: 'skull_lantern', slot: 'offhand', name: 'Skull Lantern', rarity: 'rare', price: 380, power: 10,
    desc: 'Lights the way. Judges you silently.',
    svg: `<path d="M-5 0 Q0 -8 5 0" stroke="#5d4037" stroke-width="2" fill="none"/>
          <g class="pulse"><circle cx="0" cy="15" r="17" fill="#76ff03" opacity=".2"/></g>
          <circle cx="0" cy="14" r="11" fill="#e0e0e0" stroke="#9e9e9e" stroke-width="1.5"/>
          <rect x="-6" y="21" width="12" height="7" rx="2" fill="#e0e0e0" stroke="#9e9e9e"/>
          <g class="pulse"><circle cx="-4" cy="13" r="3" fill="#76ff03"/><circle cx="4" cy="13" r="3" fill="#76ff03"/></g>
          <path d="M-3 23 v4 M0 23 v4 M3 23 v4" stroke="#757575"/>` },
  { id: 'grimoire', slot: 'offhand', name: 'Grimoire of Overdue Fees', rarity: 'rare', price: 420, power: 11,
    desc: 'Checked out from the arcane library in 1043. Still not returned.',
    svg: `<rect x="-18" y="-26" width="30" height="40" rx="3" fill="#7f0000" stroke="#3e0000" stroke-width="2"/>
          <rect x="10" y="-24" width="3" height="36" fill="#f5f0dc"/>
          <path d="M-18 -20 L-12 -26 M-18 8 L-12 14 M12 -26 L6 -20" stroke="#c9a227" stroke-width="2.5"/>
          <path d="M-18 -6 H12" stroke="#9e9e9e" stroke-width="2.5" stroke-dasharray="3 1.5"/>
          <g transform="translate(-3 0) scale(.55)"><g class="flicker">${FLAME}</g></g>` },
  { id: 'spiked_shield', slot: 'offhand', name: 'Hedgehog Shield', rarity: 'rare', price: 460, power: 12, front: true,
    desc: 'Defensive and rude about it.',
    svg: `${spikes(-4, -4, 20, 30, 12, '#b0bec5')}
          <circle cx="-4" cy="-4" r="22" fill="#424242" stroke="#212121" stroke-width="3"/>
          <circle cx="-4" cy="-4" r="13" fill="none" stroke="#757575" stroke-width="2"/>
          ${spikes(-4, -4, 4, 10, 4, '#cfd8dc')}<circle cx="-4" cy="-4" r="5" fill="#9e9e9e"/>` },
  { id: 'reliquary', slot: 'offhand', name: 'Sunburst Reliquary', rarity: 'rare', price: 500, power: 13,
    desc: 'Contains the toenail of a minor saint. Very holy. Very gross.',
    svg: `<rect x="-2" y="-44" width="4" height="50" fill="#c9a227"/>
          <g class="pulse"><circle cx="0" cy="-54" r="18" fill="#fff59d" opacity=".35"/></g>
          ${spikes(0, -54, 9, 17, 12, '#ffca28')}
          <circle cx="0" cy="-54" r="10" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2"/>
          <circle cx="0" cy="-54" r="4" fill="#fff8e1"/>` },
  { id: 'mirror_shield', slot: 'offhand', name: 'Mirror Shield', rarity: 'epic', price: 760, power: 16, front: true,
    desc: 'Reflects attacks, light and your own poor choices.',
    svg: `<circle cx="-4" cy="-4" r="25" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2"/>
          <circle cx="-4" cy="-4" r="20" fill="url(#g-steel)" stroke="#8a6414" stroke-width="1.5"/>
          <path d="M-20 4 L4 -20 L10 -14 L-14 10Z" fill="#fff" opacity=".55"/>
          <path d="M-12 12 L12 -12" stroke="#fff" stroke-width="2" opacity=".4"/>` },
  { id: 'ice_shield', slot: 'offhand', name: 'Glacier Bulwark', rarity: 'epic', price: 860, power: 18, front: true,
    desc: 'A slab of ancient ice. Do not lick it.',
    svg: `<path d="M-4 -32 L20 -18 L20 10 L-4 24 L-28 10 L-28 -18Z" fill="url(#g-ice)" stroke="#0277bd" stroke-width="3"/>
          <path d="M-4 -22 V14 M-19 -13 L11 5 M11 -13 L-19 5" stroke="#fff" stroke-width="2.5" opacity=".85"/>
          <path d="M-4 -22 l-4 4 M-4 -22 l4 4 M-4 14 l-4 -4 M-4 14 l4 -4" stroke="#fff" stroke-width="2" opacity=".85"/>
          ${sparkle(12, -20, 4, '#fff', 'pulse')}` },
  { id: 'lute', slot: 'offhand', name: 'Lute of Questionable Tuning', rarity: 'epic', price: 700, power: 15,
    desc: 'Every song is the same three chords. It still slaps.',
    svg: `<rect x="-3" y="-66" width="6" height="44" fill="#5d4037"/>
          <path d="M-5 -66 L-8 -76 L8 -76 L5 -66Z" fill="#4e342e"/>
          <ellipse cx="0" cy="-8" rx="16" ry="20" fill="#d39b5a" stroke="#8d5a2b" stroke-width="2"/>
          <circle cx="0" cy="-12" r="5" fill="#4e342e"/>
          <path d="M-1.5 -70 V8 M1.5 -70 V8" stroke="#eee" stroke-width=".8"/>
          <g class="pulse"><text x="16" y="-44" font-size="14" fill="#fff59d" font-family="serif">♪</text><text x="24" y="-58" font-size="11" fill="#fff59d" font-family="serif">♫</text></g>` },
  { id: 'dragon_shield', slot: 'offhand', name: 'Dragon-Eye Shield', rarity: 'epic', price: 1100, power: 21, front: true,
    desc: 'The eye blinks. Nobody is comfortable about it.',
    svg: `<path d="${SHIELD_KITE}" fill="url(#p-scale)" stroke="#c9a227" stroke-width="4"/>
          <ellipse cx="-4" cy="-4" rx="10" ry="7" fill="#ffeb3b" stroke="#8a6414" stroke-width="1.5"/>
          <g class="pulse"><ellipse cx="-4" cy="-4" rx="2.2" ry="6" fill="#111"/></g>
          <path d="M-22 -30 L-12 -24 M14 -30 L4 -24" stroke="#c9a227" stroke-width="2"/>` },
  { id: 'pocket_sun', slot: 'offhand', name: 'The Pocket Sun', rarity: 'legendary', price: 2000, power: 29,
    desc: 'A tiny, friendly star. Do not put it back in your pocket.',
    svg: `<g class="pulse"><circle cx="0" cy="-30" r="26" fill="#ffeb3b" opacity=".3"/></g>
          ${spikes(0, -30, 12, 21, 12, '#ffb300')}
          <circle cx="0" cy="-30" r="13" fill="url(#g-flame)" stroke="#ff6f00" stroke-width="2"/>
          <circle cx="-4" cy="-32" r="1.8" fill="#5d2e00"/><circle cx="4" cy="-32" r="1.8" fill="#5d2e00"/>
          <path d="M-4 -26 Q0 -23 4 -26" stroke="#5d2e00" stroke-width="1.5" fill="none" stroke-linecap="round"/>` },
  { id: 'aegis', slot: 'offhand', name: 'Aegis of Plausible Deniability', rarity: 'legendary', price: 2700, power: 34, front: true,
    desc: '"It wasn\'t me." Blocks blame, arrows and meetings.',
    svg: `<g class="pulse"><circle cx="-4" cy="-6" r="33" fill="#90caf9" opacity=".3"/></g>
          <circle cx="-4" cy="-6" r="28" fill="url(#g-gold)" stroke="#8a6414" stroke-width="3"/>
          <circle cx="-4" cy="-6" r="20" fill="#0d47a1" stroke="#ffe082" stroke-width="2"/>
          ${sparkle(-4, -6, 14, '#ffe082')}<circle cx="-4" cy="-6" r="4" fill="#fff"/>
          <circle cx="-4" cy="-30" r="2.5" fill="#e53935"/><circle cx="-4" cy="18" r="2.5" fill="#e53935"/>
          <circle cx="-28" cy="-6" r="2.5" fill="#e53935"/><circle cx="20" cy="-6" r="2.5" fill="#e53935"/>` },

  /* ===================== BACK (20) ===================== */
  { id: 'burlap_cape', slot: 'back', name: 'Burlap Cape', rarity: 'common', price: 30, power: 1,
    desc: 'Itchy. Heroic from a distance.',
    svg: `<g class="sway"><path d="M70 116 L130 116 L148 214 L136 208 L126 218 L112 210 L100 220 L88 210 L74 218 L64 208 L52 214Z" fill="#a1887f" stroke="#6d4c41" stroke-width="2"/>
          <rect x="108" y="170" width="16" height="14" fill="#8d6e63" stroke="#5d4037" stroke-dasharray="2 2"/></g>` },
  { id: 'backpack', slot: 'back', name: "Hoarder's Backpack", rarity: 'common', price: 50, power: 2,
    desc: 'Holds everything you swore you would need someday.',
    svg: `<path d="M140 118 L170 62" stroke="#8d6e63" stroke-width="5" stroke-linecap="round"/>
          <path d="M163 64 L174 50 L186 60 L176 74Z" fill="url(#g-steel)" stroke="#546e7a" stroke-width="1.5"/>
          <rect x="62" y="98" width="76" height="80" rx="14" fill="#795548" stroke="#4e342e" stroke-width="2"/>
          <rect x="40" y="86" width="120" height="18" rx="9" fill="#2e7d32" stroke="#1b5e20" stroke-width="2"/>
          <path d="M50 86 V104 M150 86 V104" stroke="#1b5e20" stroke-width="2"/>` },
  { id: 'blue_cape', slot: 'back', name: 'Cape of Moderate Heroism', rarity: 'common', price: 60, power: 2,
    desc: 'Not quite a hero cape. More of a "trying my best" cape.',
    svg: cape('#1565c0', '#0d3c7a', `<path d="M88 126 L82 216 M112 126 L118 216" stroke="#0d47a1" stroke-width="3" opacity=".6"/>
          <path d="M100 150 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#ffd54f" opacity=".9"/>`) },
  { id: 'quiver', slot: 'back', name: 'Bottomless Quiver', rarity: 'common', price: 80, power: 3,
    desc: 'Not actually bottomless. There is a hole in it.',
    svg: `<g transform="rotate(25 100 140)">
          <path d="M122 96 V76 M128 96 V72 M134 96 V78" stroke="#8d6e63" stroke-width="2"/>
          <path d="M119 78 l3 -8 3 8z M125 74 l3 -8 3 8z M131 80 l3 -8 3 8z" fill="#e53935"/>
          <rect x="118" y="94" width="20" height="72" rx="5" fill="#6d4c41" stroke="#3e2723" stroke-width="2"/>
          <path d="M118 104 H138 M118 154 H138" stroke="#c9a227" stroke-width="3"/></g>` },
  { id: 'beach_towel', slot: 'back', name: 'Beach Towel Cape', rarity: 'uncommon', price: 110, power: 4,
    desc: 'Always know where your towel is. Now you do.',
    svg: cape('#00897b', '#00574b', `<path d="M66 136 L134 136 L137 150 L63 150Z M58 170 L142 170 L145 184 L55 184Z" fill="#fff"/>
          <path d="M62 152 L138 152 L140 168 L60 168Z" fill="#ff7043"/>
          <path d="M54 218 v6 M62 220 v6 M70 222 v6 M78 223 v6 M86 224 v6 M94 225 v6 M102 225 v6 M110 224 v6 M118 223 v6 M126 222 v6 M134 220 v6 M142 219 v6" stroke="#fff" stroke-width="2"/>`) },
  { id: 'leaf_cloak', slot: 'back', name: 'Cloak of the Forest', rarity: 'uncommon', price: 140, power: 5,
    desc: 'Lets you blend in with shrubs. Shrubs are not fooled.',
    svg: `<g class="sway"><path d="M70 116 L130 116 L150 210 Q140 222 128 212 Q118 226 104 214 Q92 228 80 214 Q66 224 58 210 Q52 220 50 210Z" fill="#558b2f" stroke="#33691e" stroke-width="2"/>
          <path d="M100 124 V212 M100 150 L84 140 M100 150 L116 140 M100 180 L80 170 M100 180 L120 170" stroke="#33691e" stroke-width="2" fill="none"/></g>
          <ellipse cx="100" cy="114" rx="9" ry="5" fill="#7cb342" stroke="#33691e" stroke-width="1.5"/>` },
  { id: 'bat_wings', slot: 'back', name: 'Bat Wings', rarity: 'uncommon', price: 180, power: 6,
    desc: 'Great for dramatic entrances. Useless for flying.',
    svg: wings(`<path d="M78 134 Q52 92 8 84 Q18 98 10 110 Q26 106 24 124 Q40 118 42 138 Q56 132 60 150 Q70 142 78 152Z" fill="#4a148c" stroke="#12005e" stroke-width="2"/>
          <path d="M78 136 L12 88 M78 140 L26 122 M78 144 L44 138" stroke="#12005e" stroke-width="1.5" fill="none"/>`) },
  { id: 'greatsword_back', slot: 'back', name: 'Oversized Back-Sword', rarity: 'uncommon', price: 200, power: 6,
    desc: 'Too big to draw. Excellent for intimidation.',
    svg: `<g transform="rotate(30 100 130)">
          <path d="M95 60 L105 60 L105 210 L100 222 L95 210Z" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
          <rect x="84" y="54" width="32" height="8" rx="2" fill="#c9a227"/>
          <rect x="97" y="30" width="6" height="24" fill="#4e342e"/><circle cx="100" cy="28" r="5" fill="#c9a227"/></g>` },
  { id: 'fairy_wings', slot: 'back', name: 'Fairy Wings', rarity: 'uncommon', price: 220, power: 7,
    desc: 'Sparkly. Fragile. Honestly, relatable.',
    svg: wings(`<path d="M84 130 Q40 70 20 100 Q14 126 80 140Z" fill="#b2ebf2" fill-opacity=".75" stroke="#4dd0e1" stroke-width="1.5"/>
          <path d="M82 142 Q40 160 44 186 Q60 190 84 148Z" fill="#f8bbd0" fill-opacity=".75" stroke="#f06292" stroke-width="1.5"/>
          <circle cx="40" cy="106" r="2" fill="#fff"/><circle cx="56" cy="170" r="1.8" fill="#fff"/>`) },
  { id: 'tattered_cloak', slot: 'back', name: 'Tattered Wanderer Cloak', rarity: 'rare', price: 320, power: 9,
    desc: 'Every hole has a story. Most of them are about moths.',
    svg: `<g class="sway"><path d="M70 116 L130 116 L152 206 L144 222 L134 204 L124 224 L114 206 L104 226 L94 206 L84 224 L74 206 L62 222 L48 206Z" fill="#455a64" stroke="#263238" stroke-width="2"/>
          <ellipse cx="80" cy="170" rx="4" ry="6" fill="#263238"/><ellipse cx="122" cy="186" rx="3" ry="5" fill="#263238"/><ellipse cx="108" cy="150" rx="2.5" ry="4" fill="#263238"/>
          <path d="M90 126 L84 204 M110 126 L116 204" stroke="#37474f" stroke-width="3"/></g>` },
  { id: 'feather_cape', slot: 'back', name: 'Cape of a Thousand Feathers', rarity: 'rare', price: 360, power: 10,
    desc: 'About 400 feathers, actually. Marketing exaggerated.',
    svg: cape('#00695c', '#003d33', [132, 152, 172, 192].map((y, r) => {
      const half = 30 + (y - 116) * 0.2 - 8;
      return range(100 - half, 100 + half, 11).map((x, i) =>
        `<ellipse cx="${f1(x)}" cy="${y}" rx="6" ry="11" fill="${(i + r) % 2 ? '#26a69a' : '#4db6ac'}" stroke="#004d40" stroke-width="1"/>`).join('');
    }).join('') + '<path d="M60 206 Q100 218 140 206" stroke="#ffd54f" stroke-width="3" fill="none"/>') },
  { id: 'war_banner', slot: 'back', name: 'Personal War Banner', rarity: 'rare', price: 420, power: 11,
    desc: 'So everyone knows exactly who is about to win.',
    svg: `<rect x="28" y="52" width="5" height="166" rx="2" fill="#5d4037"/><circle cx="30.5" cy="50" r="4.5" fill="#c9a227"/>
          <g transform="translate(0 44)"><g class="sway"><path d="M28 14 L-16 20 L-8 38 L-18 56 L28 52Z" fill="#c62828" stroke="#7f0000" stroke-width="2"/>
          <path d="M6 26 l3 6 6 .5 -4.5 4 1.5 6 -6 -3.5 -6 3.5 1.5 -6 -4.5 -4 6 -.5z" fill="#ffd54f"/></g></g>` },
  { id: 'angel_wings', slot: 'back', name: 'Wings of Good Intentions', rarity: 'rare', price: 450, power: 11,
    desc: 'You meant well. That counts for something. 11%, in fact.',
    svg: wings(`<path d="M74 132 Q40 62 -10 80 Q0 96 -6 104 Q10 108 2 120 Q20 122 12 136 Q32 138 26 154 Q50 150 50 166 Q64 152 76 154Z" fill="#fafafa" stroke="#b0bec5" stroke-width="2"/>
          <path d="M70 136 Q40 104 4 104 M70 142 Q44 126 16 132 M70 148 Q50 144 32 152" stroke="#cfd8dc" stroke-width="1.5" fill="none"/>`) },
  { id: 'butterfly_wings', slot: 'back', name: 'Monarch Wings', rarity: 'rare', price: 480, power: 12,
    desc: 'Royalty, but make it bug.',
    svg: wings(`<path d="M86 134 Q40 60 10 90 Q4 120 82 142Z" fill="#ff9800" stroke="#212121" stroke-width="3"/>
          <path d="M84 144 Q30 160 40 196 Q66 200 86 152Z" fill="#fb8c00" stroke="#212121" stroke-width="3"/>
          <path d="M84 136 L24 96 M84 140 L18 120 M84 148 L46 186" stroke="#212121" stroke-width="2" fill="none"/>
          <circle cx="18" cy="96" r="2.5" fill="#fff"/><circle cx="14" cy="110" r="2" fill="#fff"/><circle cx="46" cy="190" r="2" fill="#fff"/><circle cx="40" cy="178" r="2" fill="#fff"/>`) },
  { id: 'dragon_wings', slot: 'back', name: 'Wings of the Red Wyrm', rarity: 'epic', price: 800, power: 17,
    desc: 'Borrowed from a dragon. Indefinitely.',
    svg: wings(`<path d="M76 130 Q50 56 -8 62 Q2 78 -6 90 Q10 92 2 110 Q20 110 10 130 Q30 130 22 150 Q44 146 44 166 Q62 152 76 152Z" fill="#b71c1c" stroke="#4a0000" stroke-width="2"/>
          <path d="M76 132 L-6 64 M76 134 L-4 92 M76 136 L4 112 M76 140 L12 132 M76 144 L24 152" stroke="#4a0000" stroke-width="2" fill="none"/>
          <circle cx="-6" cy="64" r="2.5" fill="#efe6cf"/>`) },
  { id: 'star_cloak', slot: 'back', name: 'Cloak of the Night Sky', rarity: 'epic', price: 950, power: 19,
    desc: 'Every star on it is a goal you completed. Probably.',
    svg: cape('url(#g-night)', '#0d0a3a',
      [[84, 140, 4], [118, 150, 5], [70, 182, 3.5], [104, 172, 3], [132, 196, 4], [90, 206, 3.5], [114, 128, 3]]
        .map(([x, y, r]) => sparkle(x, y, r, '#fff8e1', 'pulse')).join('') +
      '<path d="M56 208 Q100 222 144 208" stroke="#ffe082" stroke-width="2" fill="none" opacity=".8"/>') },
  { id: 'goblin_jetpack', slot: 'back', name: 'Goblin-Built Jetpack', rarity: 'epic', price: 1000, power: 20,
    desc: 'Safety inspection: pending. Indefinitely.',
    svg: `<g transform="translate(50 162) scale(1 -1)"><g class="flicker">${FLAME}</g></g>
          <g transform="translate(150 162) scale(1 -1)"><g class="flicker">${FLAME}</g></g>
          <rect x="38" y="84" width="24" height="72" rx="11" fill="url(#g-steel)" stroke="#37474f" stroke-width="2"/>
          <rect x="138" y="84" width="24" height="72" rx="11" fill="url(#g-steel)" stroke="#37474f" stroke-width="2"/>
          <path d="M38 100 H62 M138 100 H162" stroke="#e53935" stroke-width="4"/>
          <path d="M44 154 L56 154 L58 164 L42 164Z M144 154 L156 154 L158 164 L142 164Z" fill="#37474f"/>
          <circle cx="50" cy="92" r="2" fill="#37474f"/><circle cx="150" cy="92" r="2" fill="#37474f"/>` },
  { id: 'frost_wings', slot: 'back', name: 'Wings of Hoarfrost', rarity: 'epic', price: 1100, power: 21,
    desc: 'Crystalline, gorgeous and a nightmare in doorways.',
    svg: wings(`<path d="M78 132 L30 62 L40 92 L6 78 L28 108 L0 112 L34 126 L14 146 L52 140 L50 164 L76 148Z" fill="url(#g-ice)" fill-opacity=".92" stroke="#0277bd" stroke-width="2"/>
          <path d="M76 136 L36 76 M76 140 L16 112 M76 144 L30 140" stroke="#fff" stroke-width="1.5" opacity=".8" fill="none"/>`) },
  { id: 'abyss_wings', slot: 'back', name: 'Wings of the Abyss', rarity: 'legendary', price: 2400, power: 33,
    desc: 'They do not flap. Reality flaps around them.',
    svg: wings(`<path d="M76 130 Q46 50 -14 64 Q-2 80 -10 94 Q8 96 -2 114 Q18 116 6 136 Q28 136 18 158 Q42 152 42 172 Q62 156 76 154Z" fill="url(#g-void)" stroke="#12005e" stroke-width="2"/>
          <path class="pulse" d="M76 134 Q30 90 -10 66 M76 140 Q36 114 -4 112 M76 146 Q40 140 14 156" stroke="#e040fb" stroke-width="2" fill="none"/>
          <circle class="pulse" cx="30" cy="110" r="3" fill="#e040fb"/>`) },
  { id: 'aurora_cape', slot: 'back', name: 'Cape of the Aurora', rarity: 'legendary', price: 2900, power: 36,
    desc: 'The northern lights, tailored to fit. Dramatic exits +100%.',
    svg: `<g class="sway"><path d="${CAPE_PATH}" fill="url(#g-aurora)" stroke="#1a237e" stroke-width="2"/>
          <g class="pulse"><path d="M76 130 Q90 170 74 214 M100 128 Q114 172 100 222 M124 130 Q138 170 128 214" stroke="#e0f7fa" stroke-width="3" fill="none" opacity=".6"/></g>
          ${sparkle(86, 150, 4, '#fff', 'pulse')}${sparkle(120, 186, 4, '#fff', 'pulse')}</g>
          <rect x="62" y="108" width="76" height="12" rx="6" fill="url(#g-gold)" stroke="#8a6414" stroke-width="1.5"/>
          <circle cx="100" cy="114" r="5" fill="#69f0ae" stroke="#8a6414"/>` },

  /* ===================== PET (20) — sits by your feet ===================== */
  { id: 'pet_rock', slot: 'pet', name: 'Rocky the Pet Rock', rarity: 'common', price: 25, power: 1,
    desc: 'Low maintenance. Emotionally unavailable.',
    svg: `<ellipse cx="0" cy="-8" rx="13" ry="9" fill="#9e9e9e" stroke="#616161" stroke-width="2"/>
          <circle cx="-5" cy="-11" r="4" fill="#fff" stroke="#333"/><circle cx="5" cy="-11" r="4" fill="#fff" stroke="#333"/>
          <circle cx="-4" cy="-10" r="1.8" fill="#111"/><circle cx="6" cy="-12" r="1.8" fill="#111"/>
          <path d="M-8 -3 Q-4 -5 0 -4" stroke="#757575" stroke-width="1.2" fill="none"/>` },
  { id: 'chicken', slot: 'pet', name: 'Clucky the Brave', rarity: 'common', price: 45, power: 2,
    desc: 'Not a coward. Just strategically fast.',
    svg: `<path d="M12 -18 Q22 -24 19 -10Z" fill="#eee" stroke="#bdbdbd"/>
          <ellipse cx="2" cy="-12" rx="13" ry="10" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.5"/>
          <circle cx="-10" cy="-24" r="7" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.5"/>
          <path d="M-14 -31 l2 -5 2 3 2 -4 2 5z" fill="#e53935"/><path d="M-16 -21 q-2 4 1 5" stroke="#e53935" stroke-width="2" fill="none"/>
          <path d="M-17 -25 L-23 -23 L-17 -21Z" fill="#ffa000"/><circle cx="-12" cy="-25" r="1.5" fill="#111"/>
          <path d="M-1 -3 L-1 1 M5 -3 L5 1" stroke="#ffa000" stroke-width="2"/>` },
  { id: 'frog_prince', slot: 'pet', name: 'Prince Ribbit (Unconfirmed)', rarity: 'common', price: 60, power: 2,
    desc: 'Claims to be royalty. No kisses, please.',
    svg: `<ellipse cx="0" cy="-8" rx="15" ry="9" fill="#7cb342" stroke="#33691e" stroke-width="1.5"/>
          <circle cx="-7" cy="-17" r="5" fill="#7cb342" stroke="#33691e" stroke-width="1.5"/><circle cx="7" cy="-17" r="5" fill="#7cb342" stroke="#33691e" stroke-width="1.5"/>
          <circle cx="-7" cy="-17" r="2" fill="#111"/><circle cx="7" cy="-17" r="2" fill="#111"/>
          <path d="M-7 -7 Q0 -3 7 -7" stroke="#33691e" stroke-width="1.5" fill="none"/>
          <path d="M-5 -22 L-5 -28 L-2 -25 L0 -29 L2 -25 L5 -28 L5 -22Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width=".8"/>` },
  { id: 'snail', slot: 'pet', name: 'Gerald, Fastest Snail Alive', rarity: 'common', price: 70, power: 3,
    desc: 'He has never once been late. He has never once been anywhere.',
    svg: `<path d="M-20 0 Q-22 -6 -14 -6 L14 -6 Q20 -6 22 0Z" fill="#c5e1a5" stroke="#689f38" stroke-width="1.5"/>
          <path d="M-16 -6 L-20 -18 M-12 -6 L-13 -19" stroke="#689f38" stroke-width="2"/>
          <circle cx="-20" cy="-19" r="2" fill="#111"/><circle cx="-13" cy="-20" r="2" fill="#111"/>
          <circle cx="3" cy="-16" r="11" fill="#a1887f" stroke="#5d4037" stroke-width="2"/>
          <path d="M3 -22 a6 6 0 1 1 -6 6 a4 4 0 1 1 4 -4" stroke="#5d4037" stroke-width="1.5" fill="none"/>` },
  { id: 'battle_duck', slot: 'pet', name: 'Sergeant Quackers', rarity: 'uncommon', price: 110, power: 4,
    desc: 'A rubber duck who has seen things. Terrible things.',
    svg: `<path d="M15 -12 L22 -19 L18 -7Z" fill="#ffeb3b" stroke="#f9a825"/>
          <ellipse cx="2" cy="-9" rx="14" ry="9" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.5"/>
          <circle cx="-8" cy="-21" r="8" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.5"/>
          <path d="M-16 -21 L-24 -19 L-16 -16Z" fill="#ff9800"/><circle cx="-10" cy="-22" r="1.6" fill="#111"/>
          <path d="M-17 -25 Q-8 -37 1 -25Z" fill="url(#g-steel)" stroke="#546e7a"/>
          <path d="M-18 -25 H2" stroke="#546e7a" stroke-width="2"/>` },
  { id: 'bunny', slot: 'pet', name: 'Captain Fluffbottom', rarity: 'uncommon', price: 140, power: 5,
    desc: 'Adorable. Has bitten three wizards.',
    svg: `<circle cx="15" cy="-10" r="4" fill="#fff" stroke="#e0e0e0"/>
          <ellipse cx="2" cy="-9" rx="13" ry="9" fill="#f5f5f5" stroke="#bdbdbd" stroke-width="1.5"/>
          <ellipse cx="-13" cy="-33" rx="3" ry="9" fill="#f5f5f5" stroke="#bdbdbd"/><ellipse cx="-6" cy="-34" rx="3" ry="9" fill="#f5f5f5" stroke="#bdbdbd"/>
          <ellipse cx="-6" cy="-34" rx="1.3" ry="6" fill="#f8bbd0"/><ellipse cx="-13" cy="-33" rx="1.3" ry="6" fill="#f8bbd0"/>
          <circle cx="-9" cy="-18" r="8" fill="#f5f5f5" stroke="#bdbdbd" stroke-width="1.5"/>
          <circle cx="-12" cy="-19" r="1.6" fill="#111"/><circle cx="-16" cy="-16" r="1.4" fill="#f48fb1"/>` },
  { id: 'hedgehog', slot: 'pet', name: 'Spike, Destroyer of Hugs', rarity: 'uncommon', price: 160, power: 5,
    desc: 'Wants affection. Cannot receive it safely.',
    svg: `<path d="M-12 -2 L-14 -10 L-8 -14 L-8 -22 L-1 -20 L2 -28 L7 -20 L13 -24 L14 -16 L20 -16 L17 -8 L20 -2Z" fill="#6d4c41" stroke="#3e2723" stroke-width="1.5"/>
          <ellipse cx="-14" cy="-7" rx="8" ry="6" fill="#d7b98e"/>
          <circle cx="-15" cy="-9" r="1.5" fill="#111"/><circle cx="-21.5" cy="-6" r="1.8" fill="#111"/>` },
  { id: 'owl', slot: 'pet', name: 'Professor Hoot', rarity: 'uncommon', price: 190, power: 6,
    desc: 'Has opinions about your time management.',
    svg: `<ellipse cx="0" cy="-16" rx="13" ry="15" fill="#8d6e63" stroke="#4e342e" stroke-width="1.5"/>
          <path d="M-12 -28 L-9 -34 L-4 -29 M12 -28 L9 -34 L4 -29" fill="#8d6e63" stroke="#4e342e" stroke-width="1.5"/>
          <ellipse cx="0" cy="-9" rx="8" ry="7" fill="#d7ccc8"/>
          <circle cx="-5" cy="-21" r="5" fill="#fff" stroke="#212121"/><circle cx="5" cy="-21" r="5" fill="#fff" stroke="#212121"/>
          <path d="M0 -21 H0" stroke="#212121"/><circle cx="-5" cy="-21" r="2.3" fill="#111"/><circle cx="5" cy="-21" r="2.3" fill="#111"/>
          <path d="M-2 -17 L0 -13 L2 -17Z" fill="#ffa000"/><path d="M-4 -1 v2 M4 -1 v2" stroke="#ffa000" stroke-width="2"/>` },
  { id: 'tiny_mimic', slot: 'pet', name: 'Tiny Mimic', rarity: 'uncommon', price: 220, power: 7,
    desc: 'Looks like treasure. Is, technically, a mouth.',
    svg: `<path d="M2 -12 Q14 -6 18 2" stroke="#e91e63" stroke-width="4" fill="none" stroke-linecap="round"/>
          <rect x="-14" y="-16" width="28" height="16" rx="2" fill="#8d6e63" stroke="#4e342e" stroke-width="2"/>
          <rect x="-3" y="-12" width="6" height="6" rx="1" fill="#ffd54f" stroke="#8a6414"/>
          <path d="M-12 -16 L-9 -12 L-6 -16 L-3 -12 L0 -16 L3 -12 L6 -16 L9 -12 L12 -16Z" fill="#fff"/>
          <g transform="rotate(-22 -14 -17)"><rect x="-14" y="-27" width="28" height="10" rx="3" fill="#8d6e63" stroke="#4e342e" stroke-width="2"/>
          <path d="M-12 -17 L-9 -21 L-6 -17 L-3 -21 L0 -17 L3 -21 L6 -17 L9 -21 L12 -17Z" fill="#fff"/></g>
          <circle cx="-4" cy="-19" r="1.6" fill="#ffeb3b"/><circle cx="4" cy="-21" r="1.6" fill="#ffeb3b"/>` },
  { id: 'puppy', slot: 'pet', name: 'Biscuit the Good Boy', rarity: 'rare', price: 320, power: 9,
    desc: 'Who is a good boy? He is. Confirmed by science.',
    svg: `<path d="M12 -10 Q22 -18 20 -26" stroke="#a1887f" stroke-width="4" fill="none" stroke-linecap="round"/>
          <ellipse cx="2" cy="-9" rx="14" ry="9" fill="#bcaaa4"/><ellipse cx="7" cy="-11" rx="5" ry="4" fill="#8d6e63"/>
          <path d="M-8 -3 V1 M8 -3 V1" stroke="#a1887f" stroke-width="3"/>
          <circle cx="-12" cy="-19" r="9" fill="#bcaaa4"/>
          <ellipse cx="-6" cy="-21" rx="4" ry="8" fill="#6d4c41"/>
          <circle cx="-15" cy="-21" r="1.6" fill="#111"/><circle cx="-21" cy="-17" r="2" fill="#111"/>
          <path d="M-18 -13 q2 3 4 0" fill="#e57373"/>` },
  { id: 'fox', slot: 'pet', name: 'Sly the Fox', rarity: 'rare', price: 360, power: 10,
    desc: 'Steals snacks. Gives finder\'s fees to nobody.',
    svg: `<path d="M12 -8 Q32 -10 28 -32 Q20 -18 10 -14Z" fill="#ff7043"/><path d="M26 -28 Q29 -33 28 -34 Q24 -30 22 -27Z" fill="#fff"/>
          <ellipse cx="2" cy="-9" rx="13" ry="8" fill="#ff7043"/>
          <path d="M-7 -3 V1 M8 -3 V1" stroke="#4e342e" stroke-width="3"/>
          <path d="M-4 -26 L-24 -16 L-4 -10Z" fill="#ff7043"/><path d="M-10 -16 L-24 -16 L-8 -11Z" fill="#fff"/>
          <path d="M-8 -24 L-6 -34 L-1 -25Z M-3 -24 L2 -32 L3 -22Z" fill="#ff7043"/>
          <circle cx="-10" cy="-20" r="1.5" fill="#111"/><circle cx="-24" cy="-16" r="1.8" fill="#111"/>` },
  { id: 'ghost', slot: 'pet', name: 'Boo-Boo the Mildly Spooky', rarity: 'rare', price: 400, power: 11,
    desc: 'Haunts your to-do list. Supportively.',
    svg: `<g class="pulse"><path d="M-12 -6 L-12 -26 Q-12 -40 0 -40 Q12 -40 12 -26 L12 -6 L8 -10 L4 -6 L0 -10 L-4 -6 L-8 -10Z" fill="#eceff1" stroke="#b0bec5" stroke-width="1.5"/></g>
          <ellipse cx="-4" cy="-28" rx="2" ry="3" fill="#263238"/><ellipse cx="4" cy="-28" rx="2" ry="3" fill="#263238"/>
          <ellipse cx="0" cy="-20" rx="2.5" ry="3" fill="#263238"/>
          <ellipse cx="0" cy="-1" rx="9" ry="2" fill="#000" opacity=".2"/>` },
  { id: 'bat', slot: 'pet', name: 'Count Flapula', rarity: 'rare', price: 420, power: 11,
    desc: 'Vants to suck... your procrastination away.',
    svg: `<g class="flap"><path d="M0 -26 Q-12 -38 -26 -32 Q-20 -28 -22 -22 Q-14 -26 -10 -20Z" fill="#4a148c"/></g>
          <g transform="scale(-1 1)"><g class="flap"><path d="M0 -26 Q-12 -38 -26 -32 Q-20 -28 -22 -22 Q-14 -26 -10 -20Z" fill="#4a148c"/></g></g>
          <ellipse cx="0" cy="-24" rx="6" ry="7" fill="#311b92"/>
          <path d="M-4 -30 L-5 -36 L-1 -31Z M4 -30 L5 -36 L1 -31Z" fill="#311b92"/>
          <circle cx="-2" cy="-25" r="1.3" fill="#ffeb3b"/><circle cx="2" cy="-25" r="1.3" fill="#ffeb3b"/>
          <path d="M-1.5 -20 l.8 2 .8 -2 M.5 -20 l.8 2 .8 -2" stroke="#fff" stroke-width=".8" fill="none"/>
          <ellipse cx="0" cy="-1" rx="8" ry="2" fill="#000" opacity=".2"/>` },
  { id: 'bonesy', slot: 'pet', name: "Lil' Bonesy", rarity: 'rare', price: 470, power: 12,
    desc: 'A tiny skeleton who just wants to party.',
    svg: `<path d="M-14 2 L14 -4 M-14 -4 L14 2" stroke="#eee" stroke-width="3" stroke-linecap="round"/>
          <circle cx="0" cy="-18" r="11" fill="#eeeeee" stroke="#9e9e9e" stroke-width="1.5"/>
          <rect x="-6" y="-10" width="12" height="7" rx="2" fill="#eeeeee" stroke="#9e9e9e" stroke-width="1"/>
          <circle cx="-4" cy="-19" r="3" fill="#212121"/><circle cx="4" cy="-19" r="3" fill="#212121"/>
          <path d="M-2 -9 V-4 M2 -9 V-4" stroke="#9e9e9e"/>
          <path d="M-4 -28 L2 -42 L8 -27Z" fill="#29b6f6" stroke="#0277bd" stroke-width="1"/><circle cx="2" cy="-42" r="2.5" fill="#ffeb3b"/>` },
  { id: 'fairy', slot: 'pet', name: 'Twinkle the Fairy', rarity: 'epic', price: 720, power: 15,
    desc: 'Grants wishes, as long as the wish is "more glitter".',
    svg: `<g class="pulse"><circle cx="0" cy="-26" r="15" fill="#f8bbd0" opacity=".35"/></g>
          <g fill="#e0f7fa" fill-opacity=".85" stroke="#80deea" stroke-width=".8">
            <ellipse cx="-7" cy="-17" rx="7" ry="3.6" transform="rotate(35 -7 -17)"/><ellipse cx="7" cy="-17" rx="7" ry="3.6" transform="rotate(-35 7 -17)"/>
          </g>
          <path d="M-3 -19 L3 -19 L6 -10 L-6 -10Z" fill="#ec407a"/>
          <circle cx="0" cy="-23" r="4" fill="#ffe0b2"/><path d="M-4 -24 Q0 -30 4 -24" fill="#ffeb3b"/>
          <path d="M5 -16 L12 -22" stroke="#ffe082" stroke-width="1.2"/>${sparkle(13, -23, 3, '#fff59d', 'pulse')}
          ${sparkle(-14, -12, 2.5, '#fff', 'pulse')}` },
  { id: 'pebble_golem', slot: 'pet', name: 'Pebble the Golem', rarity: 'epic', price: 860, power: 18,
    desc: 'Small, sturdy, and absolutely convinced it is huge.',
    svg: `<rect x="-16" y="-14" width="6" height="11" rx="3" fill="#78909c" stroke="#546e7a"/><rect x="10" y="-14" width="6" height="11" rx="3" fill="#78909c" stroke="#546e7a"/>
          <rect x="-10" y="-15" width="20" height="15" rx="5" fill="#90a4ae" stroke="#546e7a" stroke-width="1.5"/>
          <circle cx="0" cy="-23" r="8" fill="#90a4ae" stroke="#546e7a" stroke-width="1.5"/>
          <path d="M-6 -9 L-2 -5 M4 -12 L6 -6" stroke="#546e7a"/><path d="M-8 -28 Q-4 -32 2 -30" stroke="#7cb342" stroke-width="2.5" fill="none" stroke-linecap="round"/>
          <g class="pulse"><circle cx="-3" cy="-23" r="1.8" fill="#4fc3f7"/><circle cx="3" cy="-23" r="1.8" fill="#4fc3f7"/></g>` },
  { id: 'floaty_eye', slot: 'pet', name: 'Glancy the Floating Eye', rarity: 'epic', price: 960, power: 19,
    desc: 'Watches your quests. Never blinks. Never judges. Okay, sometimes.',
    svg: `<ellipse cx="0" cy="-2" rx="10" ry="2.5" fill="#000" opacity=".3"/>
          <g class="flap"><path d="M-10 -28 Q-22 -38 -26 -26 Q-18 -28 -12 -22Z" fill="#b39ddb" stroke="#5e35b1"/></g>
          <g transform="scale(-1 1)"><g class="flap"><path d="M-10 -28 Q-22 -38 -26 -26 Q-18 -28 -12 -22Z" fill="#b39ddb" stroke="#5e35b1"/></g></g>
          <circle cx="0" cy="-26" r="12" fill="#fafafa" stroke="#e57373" stroke-width="1.5"/>
          <path d="M8 -20 Q10 -24 12 -22 M7 -33 Q10 -33 11 -36 M-9 -18 Q-11 -20 -11 -16" stroke="#e57373" stroke-width="1" fill="none"/>
          <circle cx="-2" cy="-26" r="6" fill="#43a047"/><circle cx="-2" cy="-26" r="3" fill="#111"/><circle cx="-4" cy="-28" r="1.3" fill="#fff"/>` },
  { id: 'unicorn', slot: 'pet', name: 'Sparklehoof', rarity: 'epic', price: 1100, power: 21,
    desc: 'Majestic. Pure of heart. Will absolutely headbutt you.',
    svg: `<path d="M14 -12 Q24 -12 22 -2" stroke="#ba68c8" stroke-width="4" fill="none" stroke-linecap="round"/>
          <path d="M-12 -4 V2 M-5 -4 V2 M5 -4 V2 M11 -4 V2" stroke="#e0e0e0" stroke-width="3"/>
          <ellipse cx="0" cy="-10" rx="15" ry="8" fill="#fafafa" stroke="#ccc" stroke-width="1.5"/>
          <path d="M-10 -14 L-16 -26 Q-20 -30 -24 -26 L-22 -20 L-14 -10Z" fill="#fafafa" stroke="#ccc" stroke-width="1.5"/>
          <path d="M-18 -29 L-20 -42 L-15 -30Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width=".6"/>
          <path d="M-14 -28 Q-6 -24 -8 -14" stroke="#f06292" stroke-width="3" fill="none"/>
          <path d="M-12 -26 Q-4 -20 -6 -12" stroke="#4fc3f7" stroke-width="2.5" fill="none"/>
          <circle cx="-19" cy="-25" r="1.3" fill="#111"/>${sparkle(-24, -40, 2.5, '#fff59d', 'pulse')}` },
  { id: 'phoenix_chick', slot: 'pet', name: 'Ember the Phoenix Chick', rarity: 'legendary', price: 1900, power: 28,
    desc: 'Bursts into flames when happy. Is always happy.',
    svg: `<g class="pulse"><circle cx="0" cy="-16" r="18" fill="#ff9800" opacity=".25"/></g>
          <g transform="translate(0 -27)"><g class="flicker"><path d="M0 0 Q-7 -9 -2 -18 Q0 -11 3 -13 Q8 -6 0 0Z" fill="#ff9800"/><path d="M0 -1 Q-3 -6 -1 -10 Q1 -7 2 -8 Q4 -4 0 -1Z" fill="#ffeb3b"/></g></g>
          <circle cx="0" cy="-14" r="12" fill="url(#g-phoenix)" stroke="#bf360c" stroke-width="1.5"/>
          <g class="flap"><path d="M6 -16 Q20 -22 20 -10 Q12 -12 6 -8Z" fill="#ff5722"/></g>
          <circle cx="-4" cy="-18" r="1.8" fill="#111"/><path d="M-12 -15 L-18 -13 L-12 -11Z" fill="#ffd54f"/>
          <path d="M-3 -2 v3 M3 -2 v3" stroke="#ffa000" stroke-width="2"/>` },
  { id: 'void_kitten', slot: 'pet', name: 'Void Kitten', rarity: 'legendary', price: 2700, power: 34,
    desc: 'Contains infinite darkness and at least one hairball.',
    svg: `<g class="pulse"><ellipse cx="-2" cy="-14" rx="24" ry="18" fill="#7c4dff" opacity=".25"/></g>
          <path d="M12 -8 Q28 -14 22 -30" stroke="#1a0033" stroke-width="4" fill="none" stroke-linecap="round"/>
          ${sparkle(22, -32, 3.5, '#e040fb', 'pulse')}
          <ellipse cx="2" cy="-9" rx="14" ry="9" fill="#1a0033" stroke="#7c4dff" stroke-width="1.2"/>
          <circle cx="-12" cy="-19" r="9" fill="#1a0033" stroke="#7c4dff" stroke-width="1.2"/>
          <path d="M-20 -24 L-19 -34 L-12 -27Z M-10 -27 L-5 -35 L-3 -24Z" fill="#1a0033" stroke="#7c4dff" stroke-width="1.2"/>
          <g class="pulse"><ellipse cx="-15" cy="-20" rx="1.8" ry="2.4" fill="#e040fb"/><ellipse cx="-9" cy="-20" rx="1.8" ry="2.4" fill="#e040fb"/></g>
          <circle cx="2" cy="-10" r=".9" fill="#fff"/><circle cx="8" cy="-6" r=".7" fill="#fff"/><circle cx="-3" cy="-5" r=".7" fill="#fff"/>
          <path d="M-8 -3 L-8 0 M8 -3 L8 0" stroke="#1a0033" stroke-width="3"/>` },
  // Legendary: Mango the velociraptor. Blue scales, pink feathers, zero chill.
  { id: 'mango_raptor', slot: 'pet', name: 'Mango', rarity: 'legendary', price: 3000, power: 36,
    desc: 'A blue velociraptor with pink feathers. He is very appalled.',
    svg: `<path d="M8 -17 Q20 -20 30 -27 Q24 -19 10 -12Z" fill="#1e88e5" stroke="#0d47a1" stroke-width="1.2"/>
          <path d="M26 -25 Q33 -31 32 -22 Q35 -26 34 -19 Q30 -22 27 -21Z" fill="#ff80ab" stroke="#c2185b" stroke-width=".8"/>
          <path d="M4 -10 L6 -3 L3 0 L9 0 M6 -3 L10 -1" stroke="#0d47a1" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <ellipse cx="2" cy="-15" rx="12" ry="8" fill="#2196f3" stroke="#0d47a1" stroke-width="1.2"/>
          <ellipse cx="0" cy="-11" rx="8" ry="3.6" fill="#90caf9"/>
          <path d="M-4 -21 L-1 -17 M2 -22 L5 -18 M8 -21 L10 -17" stroke="#0d47a1" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M-2 -22 Q-2 -28 2 -29 M4 -22 Q5 -28 9 -28 M-6 -21 Q-8 -27 -4 -29" stroke="#ff80ab" stroke-width="2.2" fill="none" stroke-linecap="round"/>
          <path d="M-22 -34 Q-23 -44 -18 -50 Q-17 -44 -15 -41 Q-14 -48 -8 -50 Q-10 -44 -10 -40 Q-6 -46 0 -45 Q-4 -39 -6 -33Z" fill="#ff4f9a" stroke="#c2185b" stroke-width="1" stroke-linejoin="round"/>
          <path d="M-18 -40 Q-17 -45 -17 -47 M-11 -39 Q-10 -45 -9 -47 M-7 -36 Q-4 -41 -2 -43" stroke="#ffb3cf" stroke-width="1" fill="none" stroke-linecap="round"/>
          <path d="M-8 -18 Q-12 -26 -14 -31 L-8 -33 Q-5 -25 -2 -19Z" fill="#2196f3" stroke="#0d47a1" stroke-width="1.2"/>
          <path d="M-10 -36 Q-18 -40 -27 -35 L-28 -31 Q-20 -30 -10 -29Z" fill="#2196f3" stroke="#0d47a1" stroke-width="1.2"/>
          <path d="M-27 -31 Q-19 -28 -11 -30" stroke="#0d47a1" stroke-width="1" fill="none"/>
          <path d="M-25 -31 l1 2 l1 -2 M-21 -30.4 l1 2 l1 -2 M-17 -30 l1 2 l1 -2" stroke="#fff" stroke-width=".8" fill="none"/>
          <circle cx="-16" cy="-35" r="2.2" fill="#ffeb3b" stroke="#0d47a1" stroke-width=".6"/><circle cx="-16.4" cy="-35" r="1" fill="#111"/>
          <g class="flap"><path d="M-6 -16 Q-12 -12 -14 -6 Q-9 -9 -5 -11Z" fill="#ff80ab" stroke="#c2185b" stroke-width=".8"/></g>
          <path d="M-13 -7 l-2 2 M-12 -6 l-1 3" stroke="#0d47a1" stroke-width="1.2" stroke-linecap="round"/>
          <path d="M-2 -10 L-4 -3 L-7 0 L-1 0 M-4 -3 L-1 -2" stroke="#1565c0" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M-7 0 Q-9 -3 -8 -5" stroke="#fff" stroke-width="1.2" fill="none"/>` },

  // Body: Daddy Tax. White boxers covered in little red bombs.
  { id: 'daddy_tax', slot: 'body', name: 'Daddy Tax', rarity: 'epic', price: 650, power: 15,
    desc: 'White boxers covered in tiny red bombs. Payment is due. Payment is ALWAYS due.',
    svg: `<path d="M70 158 H130 L128 193 Q114 196 102 193 L100 179 L98 193 Q86 196 72 193Z" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.8"/>
          <rect x="69" y="153" width="62" height="7" rx="3" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.4"/>
          <path d="M69 155.5 H131 M69 158 H131" stroke="#e53935" stroke-width="1.1"/>
          <path d="M100 160 V176" stroke="#bdbdbd" stroke-width="1.1"/><circle cx="100" cy="165" r="1.2" fill="#bdbdbd"/><circle cx="100" cy="170" r="1.2" fill="#bdbdbd"/>
          ${[[80, 168], [120, 168], [90, 177], [110, 177], [82, 187], [118, 187]].map(([x, y]) =>
            `<g transform="translate(${x} ${y})"><circle r="4.8" fill="#e53935" stroke="#b71c1c" stroke-width=".6"/><circle cx="-1.6" cy="-1.6" r="1.3" fill="#ff8a80"/>
             <rect x="-1.5" y="-6.6" width="3" height="2.2" fill="#424242"/><path d="M0 -6.6 Q2.4 -9.6 4.4 -8.6" stroke="#6d4c41" stroke-width="1" fill="none"/>
             <circle cx="4.6" cy="-8.8" r="1.4" fill="#ffca28"/></g>`).join('')}` },
];

ITEMS.push(...GEAR_PACK);

/* ==========================================================
   BOSS RELICS: one per slot, NOT for sale.
   bossOnly:true hides the Buy button. Each boss you defeat has a
   BOSS_DROP_CHANCE (see bosses.js) to drop ONE relic you don't own yet.
   ========================================================== */
RARITY.relic = { label: 'Boss Relic', color: '#ff4f7b', level: 1, tier: 'boss' };

const BOSS_RELICS = [
  { id: 'lich_diadem', slot: 'head', name: 'Diadem of the Doomscroll Lich', rarity: 'relic', price: 0, power: 40, bossOnly: true,
    desc: 'Torn from the Lich. Grants the power to put the phone DOWN.',
    svg: `<path d="M62 50 L60 20 L74 34 L82 8 L92 30 L100 -4 L108 30 L118 8 L126 34 L140 20 L138 50Z" fill="#4a148c" stroke="#1a0033" stroke-width="2"/>
          <g class="flicker"><path d="M82 6 Q78 0 82 -8 Q86 0 82 6Z M118 6 Q114 0 118 -8 Q122 0 118 6Z" fill="#76ff03"/></g>
          <rect x="60" y="42" width="80" height="10" rx="3" fill="#311b92" stroke="#1a0033" stroke-width="2"/>
          <circle cx="74" cy="47" r="3" fill="#e0e0e0"/><circle cx="126" cy="47" r="3" fill="#e0e0e0"/>
          <g class="pulse"><rect x="93" y="22" width="14" height="22" rx="3" fill="url(#g-screen)" stroke="#5ec8ff" stroke-width="1.5"/></g>
          <path d="M96 40 H104" stroke="#fff" stroke-width="1.5"/>` },
  { id: 'golem_heart', slot: 'body', name: 'Heartstone of the Couch Golem', rarity: 'relic', price: 0, power: 40, bossOnly: true,
    desc: 'The couch that held you down now holds you UP.',
    svg: `<path d="M64 116 Q100 104 136 116 L134 170 Q100 180 66 170Z" fill="#8d6e63" stroke="#4e342e" stroke-width="2.5"/>
          <path d="M70 130 L90 126 L94 138 M130 132 L112 128 M74 160 L92 156 L102 166 M126 156 L114 150" stroke="#5d4037" stroke-width="2" fill="none"/>
          <circle cx="54" cy="122" r="15" fill="#a1887f" stroke="#4e342e" stroke-width="2"/><circle cx="146" cy="122" r="15" fill="#a1887f" stroke="#4e342e" stroke-width="2"/>
          <circle cx="50" cy="118" r="2" fill="#5d4037"/><circle cx="150" cy="118" r="2" fill="#5d4037"/>
          <g class="pulse"><circle cx="100" cy="140" r="15" fill="#ffab40" opacity=".45"/></g>
          <path d="M100 127 l11 13 -11 13 -11 -13z" fill="#ff6d00" stroke="#ffe0b2" stroke-width="2"/>` },
  { id: 'wyrmfang', slot: 'weapon', name: 'Wyrmfang, Slayer of Someday', rarity: 'relic', price: 0, power: 40, bossOnly: true,
    desc: 'A fang of the Procrastination Wyrm. It cuts "later" into "now".',
    svg: `<g class="pulse"><path d="M-12 -12 Q-22 -60 6 -118 Q22 -60 12 -12Z" fill="#9ccc65" opacity=".35"/></g>
          <path d="M-6 -12 Q-12 -60 6 -112 Q4 -60 6 -12Z" fill="#fff8e1" stroke="#a1887f" stroke-width="1.5"/>
          <path d="M-4 -30 l4 2 M-5 -50 l5 2 M-4 -70 l5 2 M-1 -90 l4 1" stroke="#bcaaa4" stroke-width="1.5"/>
          <path d="M-16 -16 Q0 -6 16 -16 L12 -8 Q0 -2 -12 -8Z" fill="url(#p-scale)" stroke="#33691e" stroke-width="1.5"/>
          <rect x="-2.5" y="-8" width="5" height="16" fill="#33691e"/>
          <circle cx="0" cy="11" r="4.5" fill="#ffeb3b" stroke="#33691e"/><ellipse cx="0" cy="11" rx="1.2" ry="3.5" fill="#111"/>` },
  { id: 'hydra_shield', slot: 'offhand', name: 'Shield of Inbox Zero', rarity: 'relic', price: 0, power: 40, bossOnly: true, front: true,
    desc: 'Three heads of the Inbox Hydra, now working for YOU.',
    svg: `<path d="M-16 -18 Q-26 -40 -14 -46 M-4 -22 Q-6 -46 -2 -52 M8 -18 Q18 -40 10 -46" stroke="#26a69a" stroke-width="6" fill="none" stroke-linecap="round"/>
          <ellipse cx="-15" cy="-48" rx="6" ry="4.5" fill="#26a69a" stroke="#00695c" stroke-width="1.5"/>
          <ellipse cx="-2" cy="-55" rx="6" ry="4.5" fill="#26a69a" stroke="#00695c" stroke-width="1.5"/>
          <ellipse cx="11" cy="-48" rx="6" ry="4.5" fill="#26a69a" stroke="#00695c" stroke-width="1.5"/>
          <circle cx="-17" cy="-49" r="1.3" fill="#ff1744"/><circle cx="-4" cy="-56" r="1.3" fill="#ff1744"/><circle cx="13" cy="-49" r="1.3" fill="#ff1744"/>
          <circle cx="-4" cy="-2" r="24" fill="#00695c" stroke="#c9a227" stroke-width="4"/>
          <rect x="-14" y="-14" width="20" height="14" rx="1.5" fill="#fafafa" stroke="#004d40"/>
          <path d="M-14 -14 L-4 -6 L6 -14" stroke="#004d40" fill="none"/>
          <text x="-4" y="12" font-size="7" text-anchor="middle" fill="#ffe082" font-weight="bold" font-family="sans-serif">INBOX 0</text>` },
  { id: 'baron_mantle', slot: 'back', name: "Baron Von Deadline's Mantle", rarity: 'relic', price: 0, power: 40, bossOnly: true,
    desc: 'The Baron\'s own cape. Deadlines now fear YOU.',
    svg: `<g class="sway"><path d="M66 116 L134 116 L160 220 Q130 210 100 226 Q70 210 40 220Z" fill="#111" stroke="#000" stroke-width="2"/>
          <path d="M150 196 L160 220 Q130 210 100 226 Q70 210 40 220 L50 196 Q76 206 100 200 Q124 206 150 196Z" fill="#b71c1c"/></g>
          <path d="M64 118 L42 70 L74 96 L84 112Z M136 118 L158 70 L126 96 L116 112Z" fill="#111" stroke="#b71c1c" stroke-width="2"/>
          <circle cx="100" cy="114" r="7" fill="url(#g-gold)" stroke="#8a6414"/>
          <path d="M100 109 V114 L104 116" stroke="#3e2723" stroke-width="1.5" fill="none"/>` },
  { id: 'lil_backlog', slot: 'pet', name: "Lil' Backlog", rarity: 'relic', price: 0, power: 40, bossOnly: true,
    desc: 'A baby Gelatinous Backlog. Eats unfinished tasks. Mostly socks.',
    svg: `<g class="squish"><rect x="-16" y="-30" width="32" height="30" rx="5" fill="#66bb6a" fill-opacity=".6" stroke="#2e7d32" stroke-width="2"/>
          <path d="M-9 -4 V-12 H-5 V-6 L-1 -4 L-3 -1Z" fill="#fff" opacity=".85"/>
          <circle cx="8" cy="-7" r="3" fill="#ffd54f" stroke="#8a6414" stroke-width=".8"/>
          <circle cx="-5" cy="-21" r="2" fill="#111"/><circle cx="5" cy="-21" r="2" fill="#111"/>
          <path d="M-3 -16 Q0 -14 3 -16" stroke="#1b5e20" fill="none"/>
          <path d="M-7 -30 L-7 -37 L-3.5 -33 L0 -38 L3.5 -33 L7 -37 L7 -30Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width=".8"/>
          <ellipse cx="-9" cy="-26" rx="3" ry="1.6" fill="#fff" opacity=".6"/></g>` },
];

ITEMS.push(...BOSS_RELICS);
