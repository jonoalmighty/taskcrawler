'use strict';
/* ==========================================================
   AVATAR — your hero, drawn with SVG, plus all shop gear.

   HOW IT WORKS: the avatar is a stack of SVG "layers" drawn in
   order (back to front), like paper cutouts:
     shadow → cape/wings → back hair → legs → arms → torso
     → armor → head/face → front hair → helmet → shield/weapon → pet
   Each piece of equipment is just a snippet of SVG that slots
   into its layer. Want new gear? Add an object to ITEMS below.

   Coordinate system: viewBox is roughly 200 wide x 240 tall.
   Head center is (100,78). Hands are at (56,172) and (144,172).
   Weapons, offhands and pets are drawn relative to (0,0) and then
   moved to the hand/feet with an SVG translate().
   ========================================================== */

const LOOK_OPTIONS = {
  skin:      ['#fde0c5', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#8fc98f', '#9cc3e6'],
  hairStyle: ['short', 'long', 'spiky', 'mohawk', 'bun', 'ponytail', 'bald'],
  hairColor: ['#2b1d14', '#5a3825', '#a0522d', '#d4a017', '#e8e1d0', '#c0392b', '#2e86de', '#8e44ad'],
  eyes:      ['#3b2a1a', '#2e86de', '#27ae60', '#8e44ad', '#c0392b', '#f1c40f'],
  facial:    ['none', 'mustache', 'beard'],
  outfit:    ['#1565c0', '#2e7d32', '#6a1b9a', '#b71c1c', '#5d4037', '#37474f', '#ef6c00', '#00838f'],
};
const LOOK_LABELS = {
  skin: 'Skin', hairStyle: 'Hair style', hairColor: 'Hair color',
  eyes: 'Eyes', facial: 'Facial hair', outfit: 'Tunic',
};
const DEFAULT_LOOK = {
  skin: '#f1c27d', hairStyle: 'short', hairColor: '#5a3825',
  eyes: '#3b2a1a', facial: 'none', outfit: '#1565c0',
};

const SLOTS = {
  head:    { label: 'Head',    icon: '🪖' },
  body:    { label: 'Armor',   icon: '🥋' },
  weapon:  { label: 'Weapon',  icon: '⚔️' },
  offhand: { label: 'Offhand', icon: '🛡️' },
  back:    { label: 'Back',    icon: '🧣' },
  pet:     { label: 'Pet',     icon: '🐾' },
};

// Rarity sets the color, the hero level needed to buy, and the popup style
const RARITY = {
  common:    { label: 'Common',    color: '#b9b0a2', level: 1, tier: 'bronze' },
  uncommon:  { label: 'Uncommon',  color: '#5cbf60', level: 2, tier: 'silver' },
  rare:      { label: 'Rare',      color: '#42a5f5', level: 4, tier: 'rare' },
  epic:      { label: 'Epic',      color: '#b57bff', level: 6, tier: 'legendary' },
  legendary: { label: 'Legendary', color: '#ff9f43', level: 8, tier: 'mythic' },
};

// Reusable art snippets
const IRON_HELM = `
  <path d="M50 94 L50 64 Q50 22 100 22 Q150 22 150 64 L150 94 L136 94 L136 68 L64 68 L64 94Z" fill="url(#g-steel)" stroke="#455a64" stroke-width="3"/>
  <rect x="95" y="60" width="10" height="34" rx="3" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
  <circle cx="60" cy="58" r="2.5" fill="#455a64"/><circle cx="140" cy="58" r="2.5" fill="#455a64"/>
  <path d="M68 38 Q84 28 100 28" stroke="#fff" stroke-width="3" opacity=".6" fill="none" stroke-linecap="round"/>`;
const SWORD_BLADE = (fill, stroke) => `
  <path d="M-4 -12 L4 -12 L4 -78 L0 -92 L-4 -78Z" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
const FLAME = `
  <path d="M0 0 Q-12 -14 -3 -34 Q-1 -22 5 -28 Q14 -14 0 0Z" fill="#ff9800"/>
  <path d="M0 -2 Q-6 -10 -1 -20 Q2 -12 4 -14 Q7 -8 0 -2Z" fill="#ffeb3b"/>`;
const WING = `<path d="M74 132 Q34 70 -6 96 Q14 108 2 126 Q24 128 14 150 Q38 146 34 168 Q56 152 76 154Z"
  fill="url(#g-phoenix)" stroke="#bf360c" stroke-width="2"/>`;

/* ---------- THE SHOP CATALOG ----------
   power = gear score. Your total gear score boosts ALL gold you earn
   by that many percent, so gear pays for itself over time. */
const ITEMS = [
  // HEAD
  { id: 'party_hat', slot: 'head', name: 'Party Hat of Mandatory Fun', rarity: 'common', price: 25, power: 1,
    desc: 'Festive. Useless. Mandatory.',
    svg: `<path d="M80 40 L104 -8 L124 36Z" fill="#ec407a" stroke="#ad1457" stroke-width="2"/>
          <path d="M90 22 L114 17 M97 8 L109 6" stroke="#ffeb3b" stroke-width="4"/>
          <circle cx="104" cy="-8" r="6" fill="#ffeb3b"/>` },
  { id: 'leather_cap', slot: 'head', name: 'Leather Cap', rarity: 'common', price: 40, power: 2,
    desc: 'Smells faintly of the previous owner.',
    svg: `<path d="M54 72 Q52 28 100 28 Q148 28 146 72 Q100 60 54 72Z" fill="#8b5a2b" stroke="#5d3a1a" stroke-width="2"/>
          <path d="M48 74 Q100 58 152 74 Q154 82 140 80 Q100 70 60 80 Q46 82 48 74Z" fill="#6b4220"/>
          <path d="M100 30 L100 64" stroke="#5d3a1a" stroke-width="2" stroke-dasharray="4 3"/>` },
  { id: 'iron_helm', slot: 'head', name: 'Iron Helm', rarity: 'uncommon', price: 120, power: 5,
    desc: 'Protects your head from falling rocks and bad ideas.', svg: IRON_HELM },
  { id: 'wizard_hat', slot: 'head', name: 'Pointy Hat of Big Brain', rarity: 'uncommon', price: 150, power: 5,
    desc: '+10 to looking like you know what you are doing.',
    svg: `<path d="M62 54 L106 -6 Q114 -10 114 2 L140 54Z" fill="#3b2a7a" stroke="#22184a" stroke-width="2"/>
          <ellipse cx="100" cy="56" rx="62" ry="11" fill="#2d2063" stroke="#22184a" stroke-width="2"/>
          <rect x="70" y="42" width="64" height="8" fill="#c9a227"/>
          <path d="M100 14 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1z" fill="#ffe082"/>` },
  { id: 'horned_helm', slot: 'head', name: 'Horned Warhelm', rarity: 'rare', price: 380, power: 11,
    desc: 'Historically inaccurate. Spiritually correct.',
    svg: `<path d="M56 52 Q22 46 16 8 Q34 30 62 36Z" fill="#efe6cf" stroke="#8d7b5a" stroke-width="2"/>
          <path d="M144 52 Q178 46 184 8 Q166 30 138 36Z" fill="#efe6cf" stroke="#8d7b5a" stroke-width="2"/>${IRON_HELM}` },
  { id: 'crown', slot: 'head', name: 'Crown of Questionable Authority', rarity: 'epic', price: 900, power: 20,
    desc: 'Nobody crowned you. You bought it. Same thing.',
    svg: `<path d="M62 46 L60 12 L78 30 L90 4 L100 26 L110 4 L122 30 L140 12 L138 46Z" fill="url(#g-gold)" stroke="#8a6414" stroke-width="2"/>
          <circle cx="100" cy="38" r="5" fill="#e53935"/><circle cx="78" cy="40" r="3.5" fill="#42a5f5"/><circle cx="122" cy="40" r="3.5" fill="#42a5f5"/>` },

  // BODY
  { id: 'leather_armor', slot: 'body', name: 'Leather Jerkin', rarity: 'common', price: 50, power: 3,
    desc: 'Stops paper cuts. Mostly.',
    svg: `<rect x="68" y="114" width="64" height="52" rx="14" fill="#8b5a2b" stroke="#5d3a1a" stroke-width="2"/>
          <path d="M74 120 L126 160 M126 120 L74 160" stroke="#5d3a1a" stroke-width="4" opacity=".7"/>
          <ellipse cx="58" cy="124" rx="14" ry="9" fill="#6b4220"/><ellipse cx="142" cy="124" rx="14" ry="9" fill="#6b4220"/>` },
  { id: 'chainmail', slot: 'body', name: 'Chainmail Shirt', rarity: 'uncommon', price: 140, power: 6,
    desc: 'Jingles when you walk. Stealth is not an option.',
    svg: `<rect x="66" y="112" width="68" height="58" rx="18" fill="url(#p-chain)" stroke="#5f6b73" stroke-width="2"/>
          <rect x="46" y="118" width="20" height="30" rx="10" fill="url(#p-chain)"/>
          <rect x="134" y="118" width="20" height="30" rx="10" fill="url(#p-chain)"/>
          <rect x="66" y="158" width="68" height="8" fill="#3e2723"/>` },
  { id: 'wizard_robe', slot: 'body', name: 'Robe of Many Pockets', rarity: 'uncommon', price: 160, power: 6, robe: true,
    desc: 'Eleven pockets. You will lose your keys in all of them.',
    svg: `<path d="M66 116 Q100 106 134 116 L148 220 Q100 228 52 220Z" fill="#3b2a7a" stroke="#22184a" stroke-width="2"/>
          <path d="M52 213 Q100 221 148 213 L148 220 Q100 228 52 220Z" fill="#c9a227"/>
          <path d="M100 116 L100 222" stroke="#c9a227" stroke-width="3"/>
          <rect x="63" y="154" width="74" height="8" fill="#c9a227"/>
          <ellipse cx="84" cy="224" rx="12" ry="5" fill="#24170f"/><ellipse cx="116" cy="224" rx="12" ry="5" fill="#24170f"/>` },
  { id: 'plate_armor', slot: 'body', name: 'Full Plate', rarity: 'rare', price: 420, power: 12,
    desc: 'You are now a very confident tin can.',
    svg: `<path d="M68 116 Q100 106 132 116 L130 166 Q100 176 70 166Z" fill="url(#g-steel)" stroke="#455a64" stroke-width="2.5"/>
          <path d="M100 114 L100 168" stroke="#78909c" stroke-width="2"/>
          <path d="M78 126 Q90 138 100 138 Q110 138 122 126" stroke="#fff" stroke-width="2" opacity=".5" fill="none"/>
          <ellipse cx="56" cy="122" rx="17" ry="12" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
          <ellipse cx="144" cy="122" rx="17" ry="12" fill="url(#g-steel)" stroke="#455a64" stroke-width="2"/>
          <rect x="68" y="158" width="64" height="8" fill="#37474f"/>` },
  { id: 'dragon_scale', slot: 'body', name: 'Dragonscale Mail', rarity: 'legendary', price: 2000, power: 30,
    desc: 'Made from a dragon who also had a deadline. It lost.',
    svg: `<path d="M66 116 Q100 104 134 116 L132 168 Q100 180 68 168Z" fill="url(#p-scale)" stroke="#c9a227" stroke-width="3"/>
          <ellipse cx="56" cy="122" rx="17" ry="12" fill="url(#p-scale)" stroke="#c9a227" stroke-width="2.5"/>
          <ellipse cx="144" cy="122" rx="17" ry="12" fill="url(#p-scale)" stroke="#c9a227" stroke-width="2.5"/>
          <circle class="pulse" cx="100" cy="134" r="7" fill="#ff5252" stroke="#c9a227" stroke-width="2.5"/>` },

  // WEAPON (drawn relative to the right hand)
  { id: 'rusty_dagger', slot: 'weapon', name: 'Rusty Dagger', rarity: 'common', price: 30, power: 2,
    desc: 'Tetanus is technically a damage type.',
    svg: `<path d="M-3 -10 L3 -10 L2 -42 L0 -50 L-2 -42Z" fill="#a89f91" stroke="#5d5448" stroke-width="1.5"/>
          <rect x="-9" y="-12" width="18" height="4" rx="1" fill="#6d4c41"/>
          <rect x="-2.5" y="-8" width="5" height="16" fill="#4e342e"/>` },
  { id: 'iron_sword', slot: 'weapon', name: 'Trusty Iron Sword', rarity: 'uncommon', price: 130, power: 6,
    desc: 'Pointy end goes toward the problem.',
    svg: `${SWORD_BLADE('#dfe6ea', '#78909c')}<path d="M0 -14 L0 -80" stroke="#b0bec5" stroke-width="1.5"/>
          <rect x="-13" y="-15" width="26" height="6" rx="2" fill="#c9a227"/>
          <rect x="-2.5" y="-9" width="5" height="16" fill="#5d4037"/><circle cx="0" cy="10" r="4" fill="#c9a227"/>` },
  { id: 'longbow', slot: 'weapon', name: 'Longbow', rarity: 'uncommon', price: 160, power: 6,
    desc: 'For problems best handled from a safe distance.',
    svg: `<path d="M0 -64 Q36 0 0 64" stroke="#8d6e63" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M0 -64 L0 64" stroke="#eee" stroke-width="1.5"/>` },
  { id: 'battle_axe', slot: 'weapon', name: 'Big Honking Axe', rarity: 'rare', price: 380, power: 12,
    desc: 'Subtlety was not on the requirements list.',
    svg: `<rect x="-2.5" y="-84" width="5" height="104" rx="2" fill="#6d4c41"/>
          <path d="M2 -78 Q32 -84 36 -56 Q32 -30 2 -36Z" fill="url(#g-steel)" stroke="#546e7a" stroke-width="2"/>
          <path d="M-2 -68 L-13 -60 L-2 -52Z" fill="#90a4ae"/>` },
  { id: 'wizard_staff', slot: 'weapon', name: 'Staff of Mild Sparkles', rarity: 'rare', price: 400, power: 12,
    desc: 'Glows menacingly. That is mostly all it does.',
    svg: `<rect x="-3" y="-104" width="6" height="140" rx="3" fill="#6d4c41"/>
          <path d="M-3 -100 Q-14 -114 -5 -124 M3 -100 Q14 -114 5 -124" stroke="#6d4c41" stroke-width="4" fill="none"/>
          <circle class="pulse" cx="0" cy="-112" r="11" fill="url(#g-orb)"/>` },
  { id: 'flame_sword', slot: 'weapon', name: 'Blade of Unpaid Overtime', rarity: 'legendary', price: 2200, power: 32,
    desc: 'Forged in the fires of a Sunday-night deadline.',
    svg: `<g class="flicker"><path d="M-9 -14 Q-18 -50 -6 -74 Q-10 -94 0 -110 Q10 -94 6 -74 Q18 -50 9 -14Z" fill="#ff5722" opacity=".55"/></g>
          ${SWORD_BLADE('url(#g-flame)', '#bf360c')}
          <rect x="-14" y="-15" width="28" height="6" rx="2" fill="#263238"/><circle cx="0" cy="-12" r="3.5" fill="#e53935"/>
          <rect x="-2.5" y="-9" width="5" height="16" fill="#263238"/><circle cx="0" cy="10" r="4" fill="#e53935"/>` },

  // OFFHAND (drawn relative to the left hand). front:true = drawn over the hand
  { id: 'frying_pan', slot: 'offhand', name: 'Frying Pan', rarity: 'common', price: 25, power: 1,
    desc: 'Weapon. Shield. Breakfast. The holy trinity.',
    svg: `<rect x="-2.5" y="-26" width="5" height="28" fill="#333"/>
          <circle cx="0" cy="-40" r="17" fill="#3a3a3a" stroke="#1e1e1e" stroke-width="2"/>
          <circle cx="0" cy="-40" r="12" fill="#4a4a4a"/>` },
  { id: 'wooden_shield', slot: 'offhand', name: 'Wooden Shield', rarity: 'common', price: 45, power: 3, front: true,
    desc: 'Rated for up to one (1) goblin.',
    svg: `<circle cx="-4" cy="-4" r="24" fill="#8d5a2b" stroke="#5d3a1a" stroke-width="4"/>
          <path d="M-12 -26 L-12 18 M4 -26 L4 18" stroke="#6b4220" stroke-width="2"/>
          <circle cx="-4" cy="-4" r="6" fill="#9e9e9e" stroke="#616161" stroke-width="1.5"/>` },
  { id: 'torch', slot: 'offhand', name: 'Torch', rarity: 'uncommon', price: 90, power: 4,
    desc: 'Lights the way. Also, occasionally, your sleeve.',
    svg: `<rect x="-3" y="-44" width="6" height="50" fill="#6d4c41"/>
          <rect x="-4.5" y="-48" width="9" height="8" rx="2" fill="#8d6e63"/>
          <g transform="translate(0 -46)"><g class="flicker">${FLAME}</g></g>` },
  { id: 'spellbook', slot: 'offhand', name: 'Spellbook (Lightly Used)', rarity: 'uncommon', price: 140, power: 6,
    desc: 'Half the pages are grocery lists.',
    svg: `<rect x="-18" y="-24" width="30" height="38" rx="3" fill="#6a1b9a" stroke="#4a148c" stroke-width="2"/>
          <rect x="10" y="-22" width="3" height="34" fill="#f5f0dc"/>
          <circle class="pulse" cx="-3" cy="-5" r="8" fill="none" stroke="#5ec8ff" stroke-width="2"/>
          <path d="M-3 -11 L-3 1 M-9 -5 L3 -5" stroke="#5ec8ff" stroke-width="2"/>` },
  { id: 'kite_shield', slot: 'offhand', name: 'Kite Shield of the Realm', rarity: 'rare', price: 360, power: 11, front: true,
    desc: 'Which realm? Does not matter. Looks official.',
    svg: `<path d="M-28 -36 L18 -36 L18 -6 Q16 24 -5 38 Q-26 24 -28 -6Z" fill="#b71c1c" stroke="#cfd8dc" stroke-width="4"/>
          <rect x="-8" y="-28" width="6" height="52" fill="#f2c14e"/><rect x="-22" y="-12" width="34" height="6" fill="#f2c14e"/>` },

  // BACK
  { id: 'red_cape', slot: 'back', name: 'Dramatic Red Cape', rarity: 'common', price: 60, power: 2,
    desc: 'Flutters even when there is no wind. Nobody knows why.',
    svg: `<g class="sway"><path d="M70 116 L130 116 L152 218 Q100 230 48 218Z" fill="#b71c1c" stroke="#7f0000" stroke-width="2"/>
          <path d="M88 126 L82 216 M112 126 L118 216" stroke="#8e1515" stroke-width="3" opacity=".6"/></g>` },
  { id: 'royal_cape', slot: 'back', name: 'Royal Ermine Cape', rarity: 'epic', price: 750, power: 16,
    desc: 'Mandatory for dramatic exits.',
    svg: `<g class="sway"><path d="M68 116 L132 116 L156 218 Q100 232 44 218Z" fill="#5e35b1" stroke="#311b92" stroke-width="2"/>
          <path d="M44 218 Q100 232 156 218 L154 208 Q100 222 46 208Z" fill="#fafafa"/></g>
          <rect x="62" y="106" width="76" height="16" rx="8" fill="#fafafa"/>
          <circle cx="72" cy="114" r="1.8" fill="#222"/><circle cx="128" cy="114" r="1.8" fill="#222"/>` },
  { id: 'phoenix_wings', slot: 'back', name: 'Wings of the Phoenix', rarity: 'legendary', price: 2500, power: 35,
    desc: 'They do not let you fly. They let you LOOK like you could.',
    svg: `<g class="flap">${WING}</g><g transform="translate(200 0) scale(-1 1)"><g class="flap">${WING}</g></g>` },

  // PET (drawn relative to a spot by your feet)
  { id: 'rat', slot: 'pet', name: 'Sir Squeaks', rarity: 'common', price: 75, power: 2,
    desc: 'A loyal rat. Knighted by nobody.',
    svg: `<path d="M12 -6 Q28 -4 24 -18" stroke="#f48fb1" stroke-width="2.5" fill="none"/>
          <ellipse cx="0" cy="-9" rx="15" ry="10" fill="#9e9e9e"/><circle cx="-13" cy="-13" r="8" fill="#9e9e9e"/>
          <circle cx="-11" cy="-21" r="4.5" fill="#f8bbd0" stroke="#9e9e9e" stroke-width="1.5"/>
          <circle cx="-16" cy="-14" r="1.8" fill="#111"/><circle cx="-21" cy="-11" r="1.8" fill="#f48fb1"/>` },
  { id: 'slime', slot: 'pet', name: 'Gary the Slime', rarity: 'uncommon', price: 120, power: 4,
    desc: 'Mostly harmless. Slightly sticky. Very supportive.',
    svg: `<g class="squish"><path d="M-16 0 Q-18 -26 0 -28 Q18 -26 16 0Z" fill="#66bb6a" opacity=".88" stroke="#2e7d32" stroke-width="2"/>
          <circle cx="-5" cy="-14" r="2.5" fill="#111"/><circle cx="6" cy="-14" r="2.5" fill="#111"/>
          <ellipse cx="-8" cy="-21" rx="3" ry="2" fill="#fff" opacity=".7"/></g>` },
  { id: 'cat', slot: 'pet', name: 'Combat Cat', rarity: 'rare', price: 300, power: 9,
    desc: 'Will knock your enemies off tables.',
    svg: `<path d="M12 -8 Q28 -14 22 -30" stroke="#ef6c00" stroke-width="4" fill="none" stroke-linecap="round"/>
          <ellipse cx="2" cy="-9" rx="14" ry="9" fill="#ff9800"/><circle cx="-12" cy="-19" r="9" fill="#ff9800"/>
          <path d="M-20 -24 L-19 -34 L-12 -27Z M-10 -27 L-5 -35 L-3 -24Z" fill="#ff9800"/>
          <circle cx="-15" cy="-20" r="1.6" fill="#111"/><circle cx="-9" cy="-20" r="1.6" fill="#111"/>
          <path d="M-8 -3 L-8 0 M8 -3 L8 0" stroke="#ef6c00" stroke-width="3"/>` },
  { id: 'whelp', slot: 'pet', name: 'Baby Dragon', rarity: 'legendary', price: 1800, power: 25,
    desc: 'Small, fierce, and absolutely not house-trained.',
    svg: `<g class="flap"><path d="M0 -20 Q10 -46 28 -38 Q18 -30 20 -22Z" fill="#ff8a65" stroke="#b71c1c" stroke-width="1.5"/></g>
          <path d="M12 -8 Q26 -6 28 -18" stroke="#e53935" stroke-width="4" fill="none" stroke-linecap="round"/>
          <ellipse cx="2" cy="-10" rx="14" ry="10" fill="#e53935"/><ellipse cx="2" cy="-7" rx="7" ry="5" fill="#ffcc80"/>
          <circle cx="-12" cy="-22" r="9" fill="#e53935"/>
          <path d="M-16 -30 L-20 -38 L-12 -31Z M-8 -30 L-6 -39 L-4 -30Z" fill="#ffe082"/>
          <circle cx="-14" cy="-23" r="2" fill="#ffeb3b"/>` },
];

const itemById = (id) => ITEMS.find((i) => i.id === id);

/* ==========================================================
   YOUR OWN ART: shared "find an image file" helpers
   A web page can't list what's in a folder, so we TRY loading each
   possible file name and keep the ones that load. Used by both the
   avatar/ folder (below) and the bosses/ folder (boss-art.js).
   ========================================================== */
const ART_EXTS = ['png', 'webp', 'gif', 'svg'];

function probeImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

// findArt('avatar', 'body') → 'avatar/body.png' if it exists, else null
async function findArt(folder, name) {
  for (const ext of ART_EXTS) {
    const url = `${folder}/${name}.${ext}`;
    if (await probeImage(url)) return url;
  }
  return null;
}

/* ---------- Custom avatar layers (the avatar/ folder) ----------
   Every custom file is a FULL-SIZE LAYER: the same 488 x 500 canvas
   as avatar/_template.png, drawn exactly where it belongs on the hero.
   Stacking them is then just "draw image on top of image", like paper dolls. */
const CUSTOM_AVATAR = { body: null, hands: null, items: {} };
const AVATAR_VIEW = { x: -22, y: -14, w: 244, h: 250 }; // the avatar's SVG coordinate box

const layerImage = (url) =>
  `<image href="${url}" x="${AVATAR_VIEW.x}" y="${AVATAR_VIEW.y}" width="${AVATAR_VIEW.w}" height="${AVATAR_VIEW.h}" preserveAspectRatio="none"/>`;

// Returns how many custom layers were found
async function loadCustomAvatarArt() {
  const [body, hands] = await Promise.all([findArt('avatar', 'body'), findArt('avatar', 'hands')]);
  CUSTOM_AVATAR.body = body;
  CUSTOM_AVATAR.hands = hands;
  await Promise.all(ITEMS.map(async (item) => {
    const url = await findArt('avatar', item.id);
    if (url) CUSTOM_AVATAR.items[item.id] = url;
  }));
  return (body ? 1 : 0) + (hands ? 1 : 0) + Object.keys(CUSTOM_AVATAR.items).length;
}

// Is the custom body switched on? (You can turn it off in Customize Look.)
const customBodyOn = (opts = {}) =>
  !!CUSTOM_AVATAR.body && (opts.customBody ?? state.settings.useCustomBody !== false);

// Where each slot is attached on the body
const ANCHORS = { weapon: [144, 172], offhand: [56, 172], pet: [190, 222] };
const anchor = (svg, x, y) => `<g transform="translate(${x} ${y})">${svg}</g>`;
function placeItem(item) {
  const customUrl = CUSTOM_AVATAR.items[item.id];
  if (customUrl) {
    // Your drawing is already full-size and in position: no moving needed
    return item.slot === 'pet' ? `<g class="pet-bob">${layerImage(customUrl)}</g>` : layerImage(customUrl);
  }
  const a = ANCHORS[item.slot];
  const svg = item.slot === 'pet' ? `<g class="pet-bob">${item.svg}</g>` : item.svg;
  return a ? anchor(svg, a[0], a[1]) : svg;
}

/* ---------- Hair ---------- */
const HAIR_FRONT_SHORT = 'M56 82 Q52 32 100 30 Q148 32 144 82 Q138 62 124 56 Q104 64 80 56 Q64 62 56 82Z';
function hairBack(L) {
  const c = L.hairColor;
  switch (L.hairStyle) {
    case 'long':     return `<path d="M52 70 Q50 26 100 26 Q150 26 148 70 L154 148 Q132 158 118 146 L82 146 Q68 158 46 148Z" fill="${c}"/>`;
    case 'bun':      return `<circle cx="100" cy="28" r="17" fill="${c}" stroke="#0003" stroke-width="2"/>`;
    case 'ponytail': return `<path d="M132 50 Q172 60 162 132 Q152 112 140 100 Q150 80 132 62Z" fill="${c}"/>`;
    default:         return '';
  }
}
function hairFront(L) {
  const c = L.hairColor;
  const p = (d) => `<path d="${d}" fill="${c}" stroke="#0003" stroke-width="2"/>`;
  switch (L.hairStyle) {
    case 'spiky':  return p('M56 84 L52 50 L66 54 L66 30 L82 42 L92 18 L104 38 L118 20 L124 44 L140 34 L136 56 L150 54 L144 84 Q136 62 120 58 Q100 66 80 58 Q64 62 56 84Z');
    case 'mohawk': return p('M88 58 L84 30 L92 6 L100 16 L108 4 L116 28 L112 58 Q100 62 88 58Z');
    case 'bald':   return `<ellipse cx="86" cy="50" rx="12" ry="6" fill="#fff" opacity=".25"/>`;
    default:       return p(HAIR_FRONT_SHORT);
  }
}

function faceSVG(L) {
  const mouth = '<path d="M92 102 Q100 109 108 102" stroke="#5d2e1f" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
  const beard = `<path d="M62 88 Q64 128 100 134 Q136 128 138 88 Q126 110 100 112 Q74 110 62 88Z" fill="${L.hairColor}"/>`;
  const stache = `<path d="M85 100 Q93 93 100 98 Q107 93 115 100 Q107 105 100 101 Q93 105 85 100Z" fill="${L.hairColor}"/>`;
  const facial = L.facial === 'beard' ? beard + mouth : L.facial === 'mustache' ? mouth + stache : mouth;
  return `
    <rect x="91" y="104" width="18" height="14" fill="${L.skin}"/>
    <circle cx="56" cy="82" r="8" fill="${L.skin}"/><circle cx="144" cy="82" r="8" fill="${L.skin}"/>
    <circle cx="100" cy="78" r="44" fill="${L.skin}" stroke="#0002" stroke-width="2"/>
    <ellipse cx="76" cy="98" rx="7" ry="4" fill="#ff6b6b" opacity=".25"/>
    <ellipse cx="124" cy="98" rx="7" ry="4" fill="#ff6b6b" opacity=".25"/>
    <g class="eyes">
      <ellipse cx="84" cy="84" rx="5.5" ry="7" fill="${L.eyes}"/><ellipse cx="116" cy="84" rx="5.5" ry="7" fill="${L.eyes}"/>
      <circle cx="86" cy="81" r="2" fill="#fff"/><circle cx="118" cy="81" r="2" fill="#fff"/>
    </g>
    <path d="M76 72 Q84 67 92 71 M108 71 Q116 67 124 72" stroke="${L.hairColor}" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${facial}`;
}

/* ---------- The full avatar ----------
   look  = colors/hair/etc.   equip = { slot: itemId }
   opts.view lets us crop (e.g. a head-and-shoulders portrait for the HUD) */
function avatarSVG(look, equip = {}, opts = {}) {
  const L = { ...DEFAULT_LOOK, ...look };
  const get = (slot) => itemById(equip[slot]);
  const head = get('head'), body = get('body'), weapon = get('weapon');
  const off = get('offhand'), back = get('back'), pet = get('pet');
  const hand = (x) => `<circle cx="${x}" cy="172" r="9" fill="${L.skin}" stroke="#0003" stroke-width="1.5"/>`;
  const view = opts.view || '-22 -14 244 250';
  const svgOpen = `<svg class="avatar ${opts.cls || ''}" viewBox="${view}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Hero avatar">`;

  // ----- Your own drawn hero (avatar/body.png) -----
  if (customBodyOn(opts)) {
    const custom = [
      '<ellipse cx="100" cy="226" rx="58" ry="7" fill="#000" opacity=".35"/>',
      back ? placeItem(back) : '',
      layerImage(CUSTOM_AVATAR.body),
      body ? placeItem(body) : '',
      head ? placeItem(head) : '',
      off ? placeItem(off) : '',
      weapon ? placeItem(weapon) : '',
      CUSTOM_AVATAR.hands ? layerImage(CUSTOM_AVATAR.hands) : '', // optional: hands drawn OVER held gear
      pet ? placeItem(pet) : '',
    ];
    return `${svgOpen}${custom.join('')}</svg>`;
  }

  // ----- The built-in drawn hero -----
  const layers = [
    '<ellipse cx="100" cy="226" rx="58" ry="8" fill="#000" opacity=".35"/>',
    back ? placeItem(back) : '',
    hairBack(L),
    // legs + boots
    `<rect x="78" y="166" width="18" height="44" rx="6" fill="#3e2c22"/><rect x="104" y="166" width="18" height="44" rx="6" fill="#3e2c22"/>
     <rect x="74" y="204" width="24" height="16" rx="5" fill="#24170f"/><rect x="102" y="204" width="24" height="16" rx="5" fill="#24170f"/>`,
    // arms + tunic + belt
    `<rect x="46" y="118" width="20" height="52" rx="10" fill="${L.outfit}" stroke="#0004" stroke-width="2"/>
     <rect x="134" y="118" width="20" height="52" rx="10" fill="${L.outfit}" stroke="#0004" stroke-width="2"/>
     <rect x="66" y="112" width="68" height="62" rx="18" fill="${L.outfit}" stroke="#0004" stroke-width="2"/>
     <path d="M88 113 L100 128 L112 113" fill="none" stroke="#0004" stroke-width="2"/>
     <rect x="66" y="158" width="68" height="8" fill="#3e2723"/><rect x="94" y="157" width="12" height="10" rx="2" fill="#c9a227"/>`,
    body ? placeItem(body) : '',
    faceSVG(L),
    hairFront(L),
    head ? placeItem(head) : '',
    // offhand: shields go in FRONT of the hand, torches/books BEHIND it
    off && off.front ? hand(56) + placeItem(off) : (off ? placeItem(off) : '') + hand(56),
    weapon ? placeItem(weapon) : '',
    hand(144),
    pet ? placeItem(pet) : '',
  ];
  return `${svgOpen}${layers.join('')}</svg>`;
}

// Just one item on its own (for shop cards), with a faint mannequin behind wearables
const ITEM_VIEWS = {
  head: '14 -14 172 110', body: '30 100 140 132', weapon: '100 36 90 164',
  offhand: '14 84 90 136', back: '-12 60 224 176', pet: '156 172 68 54',
};
const MANNEQUIN = `<g opacity=".14" fill="#fff">
  <circle cx="100" cy="78" r="44"/><rect x="66" y="112" width="68" height="62" rx="18"/>
  <rect x="46" y="118" width="20" height="52" rx="10"/><rect x="134" y="118" width="20" height="52" rx="10"/>
  <rect x="78" y="166" width="18" height="50" rx="6"/><rect x="104" y="166" width="18" height="50" rx="6"/></g>`;
function itemPreviewSVG(item) {
  const ghost = ['head', 'body', 'back'].includes(item.slot) ? MANNEQUIN : '';
  return `<svg class="item-art" viewBox="${ITEM_VIEWS[item.slot]}" xmlns="http://www.w3.org/2000/svg">${ghost}${placeItem(item)}</svg>`;
}
