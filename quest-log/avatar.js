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

/* Fantasy races. Each one changes the ears and adds its own features
   (tusks, horns, tail, whiskers...). Picked when the hero is created.
   skin = a suggested skin color, applied when you pick the race. */
const RACES = {
  human:     { label: 'Human',     icon: '🧑', line: 'Adaptable, stubborn, always busy.' },
  elf:       { label: 'Elf',       icon: '🧝', line: 'Graceful and long-lived. Still late.' },
  dwarf:     { label: 'Dwarf',     icon: '⛏️', line: 'Sturdy, bearded, loves a good list.', facial: 'beard' },
  halfling:  { label: 'Halfling',  icon: '🍀', line: 'Small, cheerful, surprisingly brave.' },
  gnome:     { label: 'Gnome',     icon: '🔧', line: 'Tiny tinkerer with a nose for detail.' },
  orc:       { label: 'Orc',       icon: '🐗', line: 'Strong, loud, tusked and proud.', skin: '#6b8e3a' },
  goblin:    { label: 'Goblin',    icon: '👺', line: 'Scrappy and sneaky. Ears like sails.', skin: '#8fc98f' },
  demonkin:  { label: 'Demonkin',  icon: '😈', line: 'Horns, a tail and a devilish work ethic.', skin: '#c0504d' },
  dragonkin: { label: 'Dragonkin', icon: '🐉', line: 'Scaled and fierce. Breath not included.', skin: '#4a90a4' },
  catfolk:   { label: 'Catfolk',   icon: '🐱', line: 'Curious, agile, naps between quests.' },
};

const LOOK_OPTIONS = {
  race:      Object.keys(RACES),
  skin:      ['#fde0c5', '#f1c27d', '#e8c3a3', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#3d2817',
              '#8fc98f', '#6b8e3a', '#9cc3e6', '#4a90a4', '#8e6fc1', '#c0504d', '#9aa0a6'],
  hairStyle: ['short', 'long', 'spiky', 'mohawk', 'bun', 'ponytail', 'pigtails', 'braids', 'curly', 'afro', 'swept', 'buzz', 'bald'],
  hairColor: ['#121212', '#2b1d14', '#5a3825', '#a0522d', '#d35400', '#d4a017', '#e8e1d0', '#c9ced6',
              '#ff8fc8', '#e84393', '#c0392b', '#8e44ad', '#2e86de', '#48c9b0'],
  eyes:      ['#3b2a1a', '#7f8c8d', '#2e86de', '#27ae60', '#8e44ad', '#ff6fae', '#c0392b', '#e67e22', '#f1c40f', '#e8f8ff'],
  facial:    ['none', 'stubble', 'mustache', 'goatee', 'beard', 'longbeard'],
  marks:     ['none', 'freckles', 'scar', 'warpaint', 'eyepatch'],
  eyewear:   ['none', 'round', 'square', 'rectangle', 'cateye', 'halfrim', 'monocle', 'goggles',
              'shades', 'aviator', 'roundshades', 'visor', 'heart', 'star'],
  outfit:    ['#1565c0', '#2e7d32', '#6a1b9a', '#b71c1c', '#d81b60', '#f9a825', '#ef6c00', '#00838f',
              '#5d4037', '#37474f', '#212121', '#eceff1'],
  pants:     ['#3e2c22', '#5d4037', '#263238', '#212121', '#1b5e20', '#0d47a1', '#4a148c', '#795548'],
};
const LOOK_LABELS = {
  race: 'Race', skin: 'Skin', hairStyle: 'Hair style', hairColor: 'Hair color', eyes: 'Eyes',
  facial: 'Facial hair', marks: 'Face marks', eyewear: 'Eyewear', outfit: 'Tunic', pants: 'Pants',
};
// Friendly names for the word options (colors show as swatches instead)
const OPTION_NAMES = {
  swept: 'Side swept', buzz: 'Buzz cut', longbeard: 'Wizard beard', warpaint: 'War paint', eyepatch: 'Eye patch',
  rectangle: 'Rectangular', cateye: 'Cat-eye', halfrim: 'Half-rim', goggles: 'Tinker goggles', shades: 'Wayfarer shades',
  aviator: 'Aviators', roundshades: 'Round shades', visor: 'Sport visor', heart: 'Heart shades', star: 'Star shades',
  ...Object.fromEntries(Object.entries(RACES).map(([k, r]) => [k, `${r.icon} ${r.label}`])),
};
const DEFAULT_LOOK = {
  race: 'human', skin: '#f1c27d', hairStyle: 'short', hairColor: '#5a3825',
  eyes: '#3b2a1a', facial: 'none', marks: 'none', eyewear: 'none', outfit: '#1565c0', pants: '#3e2c22',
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
  await Promise.all(ITEMS.filter((item) => !item.season).map(async (item) => {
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

/* Pets hatch from eggs and grow (world.js feeds them). Each pet you own
   keeps its own growth in state.petGrowth: { itemId: snacks }. */
const PET_STAGE_AT = [0, 10, 40, 120];               // snacks for egg, hatchling, young, grown
const PET_STAGE_SCALE = [0, 0.55, 0.8, 1];
function petStageOf(id) {
  const food = (typeof state !== 'undefined' && state.petGrowth && state.petGrowth[id]) || 0;
  return PET_STAGE_AT.reduce((s, at, i) => (food >= at ? i : s), 0);
}
// An egg in the pet's own color (drawn at its feet, like the pet)
function petEggSVG(item) {
  const m = /fill="(#[0-9a-fA-F]{3,6})"/.exec(item.svg || '');
  const spot = m ? m[1] : '#9e9e9e';
  const food = (typeof state !== 'undefined' && state.petGrowth && state.petGrowth[item.id]) || 0;
  return `<g class="pet-egg"><ellipse cx="0" cy="-13" rx="11" ry="14" fill="#efe6d2" stroke="#3a2f22" stroke-width="1.8"/>
    <circle cx="-4" cy="-18" r="3" fill="${spot}"/><circle cx="4" cy="-10" r="3.6" fill="${spot}"/><circle cx="-3" cy="-6" r="2.2" fill="${spot}"/>
    ${food >= 6 ? '<path d="M-6 -22 L-2 -18 L-5 -15 L0 -12" stroke="#3a2f22" stroke-width="1.3" fill="none"/>' : ''}</g>`;
}
// Bits of shell around a fresh hatchling
const PET_SHELL = `<path d="M-12 0 L-12 -6 L-8 -3 L-4 -8 L0 -3 L4 -8 L8 -3 L12 -6 L12 0Z" fill="#efe6d2" stroke="#3a2f22" stroke-width="1.4"/>`;

// stage: 0 egg … 3 grown. Leave it out to use this pet's own growth.
function placeItem(item, stage) {
  const isPet = item.slot === 'pet';
  if (isPet && stage === undefined) stage = petStageOf(item.id);
  const customUrl = CUSTOM_AVATAR.items[item.id];
  const a = ANCHORS[item.slot];
  if (isPet && stage === 0) return anchor(petEggSVG(item), a[0], a[1]);
  if (customUrl) {
    // Your drawing is already full-size and in position: no moving needed
    if (!isPet) return layerImage(customUrl);
    const s = PET_STAGE_SCALE[stage];
    const img = s < 1 ? `<g transform="translate(${a[0]} ${a[1]}) scale(${s}) translate(${-a[0]} ${-a[1]})">${layerImage(customUrl)}</g>` : layerImage(customUrl);
    return `<g class="pet-bob">${img}</g>${stage === 1 ? anchor(PET_SHELL, a[0], a[1]) : ''}`;
  }
  if (!isPet) return a ? anchor(item.svg, a[0], a[1]) : item.svg;
  const s = PET_STAGE_SCALE[stage];
  const body = s < 1 ? `<g transform="scale(${s})">${item.svg}</g>` : item.svg;
  return anchor(`<g class="pet-bob">${body}</g>${stage === 1 ? PET_SHELL : ''}`, a[0], a[1]);
}

/* ---------- Hair ---------- */
const HAIR_FRONT_SHORT = 'M56 82 Q52 32 100 30 Q148 32 144 82 Q138 62 124 56 Q104 64 80 56 Q64 62 56 82Z';
// Size for the short races [width, height]: dwarves are short (their beard
// makes them look stocky), halflings are the smallest.
const RACE_SCALE = { dwarf: [0.85, 0.85], halfling: [0.78, 0.78] };

// Two mirrored copies of a shape (left side as drawn, right side flipped around x=100)
const mirror = (svg) => `${svg}<g transform="translate(200 0) scale(-1 1)">${svg}</g>`;

function hairBack(L) {
  const c = L.hairColor;
  switch (L.hairStyle) {
    case 'long':     return `<path d="M52 70 Q50 26 100 26 Q150 26 148 70 L154 148 Q132 158 118 146 L82 146 Q68 158 46 148Z" fill="${c}"/>`;
    case 'bun':      return `<circle cx="100" cy="28" r="17" fill="${c}" stroke="#0003" stroke-width="2"/>`;
    case 'ponytail': return `<path d="M132 50 Q172 60 162 132 Q152 112 140 100 Q150 80 132 62Z" fill="${c}"/>`;
    // Two bunches tied high on the sides of the head
    case 'pigtails': return mirror(`<path d="M62 52 Q20 50 22 118 Q30 108 36 118 Q38 100 44 110 Q40 78 66 66Z" fill="${c}" stroke="#0003" stroke-width="2"/>`);
    case 'afro': {
      const puffs = [];
      for (let a = 0; a < 360; a += 30) {
        const r = (a * Math.PI) / 180;
        puffs.push(`<circle cx="${(100 + 50 * Math.cos(r)).toFixed(1)}" cy="${(62 + 46 * Math.sin(r)).toFixed(1)}" r="18"/>`);
      }
      return `<g fill="${c}" stroke="#0003" stroke-width="2">${puffs.join('')}</g><ellipse cx="100" cy="62" rx="52" ry="48" fill="${c}"/>`;
    }
    case 'curly': {
      const side = [[50, 70], [47, 86], [49, 102], [55, 115]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11"/>`).join('');
      return `<g fill="${c}" stroke="#0003" stroke-width="1.5">${mirror(side)}</g>`;
    }
    default:         return '';
  }
}
// Hair that hangs IN FRONT of the shoulders but BEHIND the head (drawn after
// the body, before the face): braids draped forward over each shoulder.
function hairMid(L) {
  const c = L.hairColor;
  if (L.hairStyle !== 'braids') return '';
  return mirror([94, 106, 118, 130, 142].map((y, i) =>
    `<ellipse cx="${66 + i * .6}" cy="${y}" rx="${7 - i * .4}" ry="7.5" fill="${c}" stroke="#0003" stroke-width="1.5"/>`).join('') +
    `<path d="M65 149 L69 162 L73 149Z" fill="${c}" stroke="#0003" stroke-width="1"/><rect x="63" y="147" width="12" height="4" rx="2" fill="#c9a227"/>`);
}

function hairFront(L) {
  const c = L.hairColor;
  const p = (d, extra = '') => `<path d="${d}" fill="${c}" stroke="#0003" stroke-width="2" ${extra}/>`;
  switch (L.hairStyle) {
    // one solid shape: spikes all round the crown, fringe across the forehead
    case 'spiky':  return p('M56 84 L50 60 L58 58 L48 38 L66 46 L64 22 L80 36 L88 10 L100 32 L112 10 L120 36 L136 22 L134 46 L152 38 L142 58 L150 60 L144 84 Q138 62 124 56 Q104 64 80 56 Q64 62 56 84Z');
    case 'mohawk': return p('M88 58 L84 30 L92 6 L100 16 L108 4 L116 28 L112 58 Q100 62 88 58Z');
    case 'bald':   return `<ellipse cx="86" cy="50" rx="12" ry="6" fill="#fff" opacity=".25"/>`;
    case 'buzz':   return p(HAIR_FRONT_SHORT, 'fill-opacity=".55" stroke="none"');
    case 'swept':  return p('M56 86 Q48 30 104 28 Q152 30 145 80 Q140 58 122 52 Q98 48 76 66 Q62 76 56 86Z');
    case 'afro':   return `<path d="M56 80 Q56 34 100 32 Q144 34 144 80 Q132 58 100 58 Q68 58 56 80Z" fill="${c}"/>`;
    case 'pigtails':
      // fringe + a hair tie on each bunch
      return p(HAIR_FRONT_SHORT) + mirror('<circle cx="60" cy="58" r="5.5" fill="#ff5fa2" stroke="#0004" stroke-width="1.5"/>');
    case 'braids': return p(HAIR_FRONT_SHORT); // the braids themselves are in hairMid()
    case 'curly': {
      // a ring of curls along the hairline
      const curls = [];
      for (let a = -170; a <= -10; a += 20) { // 9 curls, mirrored evenly left/right
        const r = (a * Math.PI) / 180;
        curls.push(`<circle cx="${(100 + 45 * Math.cos(r)).toFixed(1)}" cy="${(70 + 38 * Math.sin(r)).toFixed(1)}" r="11.5"/>`);
      }
      return `<path d="M57 80 Q56 34 100 32 Q144 34 143 80 Q130 60 100 60 Q70 60 57 80Z" fill="${c}"/>` +
        `<g fill="${c}" stroke="#0003" stroke-width="1.5">${curls.join('')}</g>`;
    }
    default:       return p(HAIR_FRONT_SHORT);
  }
}

/* ---------- Races ---------- */
// Ears sit behind the head circle, so only the part sticking out shows
function earsSVG(L) {
  const ear = (d) => mirror(`<path d="${d}" fill="${L.skin}" stroke="#0003" stroke-width="2" stroke-linejoin="round"/>`);
  switch (L.race) {
    case 'elf':       return ear('M62 72 L38 58 Q44 84 62 94Z');                       // long and pointed
    case 'halfling':  case 'gnome': return ear('M62 72 L40 60 Q42 86 62 94Z');        // small points
    case 'orc':       case 'demonkin': return ear('M62 72 L38 62 Q42 88 62 96Z');
    case 'goblin':    return ear('M62 70 L10 66 Q30 98 62 98Z');                       // huge, sideways
    case 'dragonkin': return ear('M62 74 L44 70 L50 80 L42 86 L62 94Z');               // finned
    case 'catfolk':   return '';                                                        // ears are on top instead
    default:          return `<circle cx="56" cy="82" r="8" fill="${L.skin}"/><circle cx="144" cy="82" r="8" fill="${L.skin}"/>`;
  }
}
// Things on top of the hair: horns and cat ears (a helmet covers them)
function raceTopSVG(L) {
  switch (L.race) {
    case 'demonkin':  return mirror('<path d="M78 44 Q58 34 62 8 Q72 28 88 38Z" fill="#3b2a2a" stroke="#0006" stroke-width="2"/>');
    case 'dragonkin': return mirror('<path d="M72 46 Q50 42 36 20 Q58 28 80 38Z" fill="#e8dcc0" stroke="#0005" stroke-width="2"/>');
    case 'catfolk':   return mirror(`<path d="M62 52 L66 14 L92 38Z" fill="${L.hairColor}" stroke="#0004" stroke-width="2"/><path d="M68 44 L70 24 L84 38Z" fill="#ff9fbf"/>`);
    default:          return '';
  }
}
// Tails go behind the legs
function tailSVG(L) {
  switch (L.race) {
    case 'demonkin':  return `<path d="M112 168 Q156 182 158 142" stroke="#3b2a2a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M158 132 L150 146 L166 146Z" fill="#3b2a2a"/>`;
    case 'dragonkin': return `<path d="M110 166 Q160 196 178 160 Q160 184 112 182Z" fill="${L.skin}" stroke="#0004" stroke-width="2"/>`;
    case 'catfolk':   return `<path d="M114 170 Q166 178 160 126" stroke="${L.hairColor}" stroke-width="8" fill="none" stroke-linecap="round"/>`;
    default:          return '';
  }
}
// Noses, tusks, scales and whiskers, drawn over the face
function raceFaceSVG(L) {
  switch (L.race) {
    case 'orc':       return '<path d="M86 110 L89 96 L93 109Z M107 109 L111 96 L114 110Z" fill="#f4ecd8" stroke="#0004" stroke-width="1"/>';
    case 'gnome':     return `<ellipse cx="100" cy="95" rx="9" ry="7.5" fill="${L.skin}" stroke="#0003" stroke-width="2"/><ellipse cx="97" cy="93" rx="3" ry="2" fill="#fff" opacity=".35"/>`;
    case 'dwarf':     return `<ellipse cx="100" cy="94" rx="6.5" ry="6" fill="${L.skin}" stroke="#0003" stroke-width="2"/>`;
    case 'goblin':    return `<path d="M98 86 L116 99 L98 100Z" fill="${L.skin}" stroke="#0003" stroke-width="2" stroke-linejoin="round"/>`;
    case 'dragonkin': return '<g fill="#0002">' + [[70, 62], [78, 56], [130, 62], [122, 56], [64, 92], [136, 92]].map(([x, y]) => `<path d="M${x - 4} ${y} Q${x} ${y - 5} ${x + 4} ${y}"/>`).join('') + '</g>' +
                             '<circle cx="96" cy="95" r="1.6" fill="#0006"/><circle cx="104" cy="95" r="1.6" fill="#0006"/>';
    case 'catfolk':   return '<path d="M96 93 L104 93 L100 98Z" fill="#ff7aa8"/>' +
                             mirror('<path d="M86 98 L62 94 M86 101 L62 103" stroke="#0005" stroke-width="1.2" stroke-linecap="round"/>');
    default:          return '';
  }
}
// Dragonkin and catfolk have slit pupils
const slitEyes = (L) => (L.race === 'dragonkin' || L.race === 'catfolk');

/* ---------- Facial hair ----------
   The beard follows the jaw from the sideburns down past the chin, and
   always comes with a mustache so the two connect. */
const BEARD_FULL = 'M57 68 Q53 112 72 130 Q100 150 128 130 Q147 112 143 68 L136 70 Q135 100 120 108 Q100 118 80 108 Q65 100 64 70Z';
const BEARD_LONG = 'M57 68 Q53 112 70 132 Q90 168 100 182 Q110 168 130 132 Q147 112 143 68 L136 70 Q135 100 120 108 Q100 118 80 108 Q65 100 64 70Z';
const STACHE = 'M80 102 Q88 92 100 98 Q112 92 120 102 Q113 108 100 103 Q87 108 80 102Z';
function facialHairSVG(L) {
  const c = L.hairColor;
  const fill = (d, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
  const stache = fill(STACHE, 'stroke="#0003" stroke-width="1.5"');
  switch (L.facial) {
    case 'stubble':   return fill(BEARD_FULL, 'opacity=".28"') + fill(STACHE, 'opacity=".35"');
    case 'mustache':  return stache;
    case 'goatee':    return fill('M88 110 Q100 132 112 110 Q100 116 88 110Z', 'stroke="#0003" stroke-width="1.5"') + stache;
    case 'beard':     return fill(BEARD_FULL, 'stroke="#0003" stroke-width="2"') + stache;
    case 'longbeard': return fill(BEARD_LONG, 'stroke="#0003" stroke-width="2"') +
                             `<path d="M88 128 Q96 150 100 170 M112 128 Q104 150 100 170" stroke="#0002" stroke-width="2" fill="none"/>` + stache;
    default:          return '';
  }
}

/* ---------- Face marks ---------- */
function marksSVG(L) {
  switch (L.marks) {
    case 'freckles': return '<g fill="#a0522d" opacity=".55">' + [[72, 94], [77, 98], [70, 99], [128, 94], [123, 98], [130, 99]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4"/>`).join('') + '</g>';
    case 'scar':     return '<path d="M74 70 L92 98" stroke="#9e3b33" stroke-width="2.5" stroke-linecap="round"/><path d="M78 80 L84 77 M82 87 L88 84" stroke="#9e3b33" stroke-width="1.6" stroke-linecap="round"/>';
    case 'warpaint': return '<path d="M72 93 L92 93 M108 93 L128 93" stroke="#c0392b" stroke-width="3.5" stroke-linecap="round"/><path d="M100 54 L100 66" stroke="#c0392b" stroke-width="3" stroke-linecap="round"/>';
    case 'eyepatch': return '<path d="M58 66 L142 98" stroke="#1a1a1a" stroke-width="3"/><ellipse cx="116" cy="85" rx="10" ry="9" fill="#1a1a1a"/>';
    default:         return '';
  }
}

/* ---------- Eyewear ----------
   Lenses sit over the eyes at (84, 84) and (116, 84). Shapes that aren't
   symmetric are drawn once for the left eye and mirrored for the right. */
const both = (lens) => `${lens}<g transform="translate(200 0) scale(-1 1)">${lens}</g>`;
const ARMS = (c, w = 2.5) => `<path d="M73 80 L58 77 M127 80 L142 77" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
const GLINT = '<path d="M76 79 L80 77" stroke="#fff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/><path d="M108 79 L112 77" stroke="#fff" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>';
function eyewearSVG(L) {
  const ink = '#2b2b2b', clear = '#ffffff22';
  switch (L.eyewear) {
    case 'round':
      return `<g fill="${clear}" stroke="${ink}" stroke-width="2.5"><circle cx="84" cy="84" r="10"/><circle cx="116" cy="84" r="10"/></g><path d="M94 83 Q100 79 106 83 M74 82 L58 78 M126 82 L142 78" stroke="${ink}" stroke-width="2.5" fill="none"/>`;
    case 'square':
      return `<g fill="${clear}" stroke="${ink}" stroke-width="3"><rect x="73" y="75" width="22" height="18" rx="2.5"/><rect x="105" y="75" width="22" height="18" rx="2.5"/></g><path d="M95 82 L105 82" stroke="${ink}" stroke-width="3"/>${ARMS(ink, 3)}`;
    case 'rectangle':
      return `<g fill="${clear}" stroke="#3a3f4a" stroke-width="2"><rect x="72" y="79" width="24" height="12" rx="2"/><rect x="104" y="79" width="24" height="12" rx="2"/></g><path d="M96 83 L104 83" stroke="#3a3f4a" stroke-width="2"/>${ARMS('#3a3f4a', 2)}`;
    case 'cateye':
      return both(`<path d="M68 72 Q74 75 80 75 L94 77 Q96 86 91 91 Q84 95 77 91 Q72 86 72 80 Q70 76 68 72Z" fill="${clear}" stroke="#7a2350" stroke-width="2.6" stroke-linejoin="round"/>`) +
        `<path d="M94 80 Q100 77 106 80" stroke="#7a2350" stroke-width="2.6" fill="none"/>${ARMS('#7a2350')}`;
    case 'halfrim':
      return both(`<path d="M73 87 Q74 94 84 94 Q94 94 95 87" stroke="${ink}" stroke-width="1" fill="none" opacity=".5"/><path d="M72 80 Q84 74 96 80" stroke="#5a3a22" stroke-width="4" fill="none" stroke-linecap="round"/>`) +
        `<path d="M96 80 L104 80" stroke="#5a3a22" stroke-width="2.5"/>${ARMS('#5a3a22', 2)}`;
    case 'monocle':
      return '<circle cx="116" cy="84" r="10.5" fill="#ffffff22" stroke="#c9a23a" stroke-width="2.4"/><path d="M110 79 L113 77" stroke="#fff" stroke-width="1.5" opacity=".6"/>' +
        '<path d="M125 89 Q134 108 124 128" stroke="#c9a23a" stroke-width="1.4" fill="none" stroke-dasharray="2 1.5"/>';
    case 'goggles':
      return '<path d="M56 82 L144 82" stroke="#5a3a22" stroke-width="7"/>' +
        '<g stroke="#a8792a" stroke-width="4"><circle cx="84" cy="83" r="11" fill="#7fd0d6aa"/><circle cx="116" cy="83" r="11" fill="#7fd0d6aa"/></g>' +
        '<g fill="#e0b85a"><circle cx="84" cy="72" r="1.4"/><circle cx="95" cy="83" r="1.4"/><circle cx="116" cy="72" r="1.4"/><circle cx="105" cy="83" r="1.4"/></g>' + GLINT;
    case 'shades':
      return both('<path d="M70 75 L96 75 L94 89 Q85 95 75 90 Z" fill="#141414" stroke="#0a0a0a" stroke-width="3" stroke-linejoin="round"/>') +
        `<path d="M96 79 L104 79" stroke="#0a0a0a" stroke-width="3"/>${ARMS('#0a0a0a', 3)}${GLINT}`;
    case 'aviator':
      return both('<path d="M73 77 Q84 74 95 77 Q96 89 88 94 Q78 96 74 88 Q71 82 73 77Z" fill="#2d3340" fill-opacity=".92" stroke="#d4af37" stroke-width="1.8"/>') +
        `<path d="M95 77 L105 77 M95 81 Q100 79 105 81" stroke="#d4af37" stroke-width="1.6" fill="none"/>${ARMS('#d4af37', 1.8)}${GLINT}`;
    case 'roundshades':
      return `<g fill="#1b1b1b" stroke="#c9a23a" stroke-width="1.8"><circle cx="84" cy="84" r="9.5"/><circle cx="116" cy="84" r="9.5"/></g><path d="M93.5 82 Q100 78 106.5 82" stroke="#c9a23a" stroke-width="1.8" fill="none"/>${ARMS('#c9a23a', 1.8)}${GLINT}`;
    case 'visor':
      return '<path d="M64 79 Q100 69 136 79 L133 91 Q100 98 67 91 Z" fill="#2a8ee0" stroke="#1a1f2a" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M70 82 Q100 74 130 82 L129 86 Q100 79 71 86Z" fill="#9fe6ff" opacity=".75"/><path d="M72 89 Q100 95 128 89" stroke="#d65cff" stroke-width="2" fill="none" opacity=".6"/>' +
        '<path d="M64 80 L57 78 M136 80 L143 78" stroke="#1a1f2a" stroke-width="2.6"/>';
    case 'heart':
      return both('<path d="M84 95 L72 83 Q68 76 74 73 Q80 71 84 77 Q88 71 94 73 Q99 76 96 83 Z" fill="#ff4f93" fill-opacity=".88" stroke="#b8155e" stroke-width="2" stroke-linejoin="round"/>') +
        `<path d="M96 80 Q100 77 104 80" stroke="#b8155e" stroke-width="2" fill="none"/>${ARMS('#b8155e', 2)}<path d="M75 78 L78 76" stroke="#fff" stroke-width="1.6" opacity=".7"/><path d="M107 78 L110 76" stroke="#fff" stroke-width="1.6" opacity=".7"/>`;
    case 'star': {
      const star = (cx, cy) => {
        const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 13; p.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`); }
        return `<polygon points="${p.join(' ')}" fill="#ffd23f" fill-opacity=".9" stroke="#b8860b" stroke-width="2" stroke-linejoin="round"/>`;
      };
      return star(84, 85) + star(116, 85) + `<path d="M96 82 L104 82" stroke="#b8860b" stroke-width="2"/>${ARMS('#b8860b', 2)}<circle cx="84" cy="85" r="3" fill="#3b2a1a" opacity=".6"/><circle cx="116" cy="85" r="3" fill="#3b2a1a" opacity=".6"/>`;
    }
    default: return '';
  }
}

function faceSVG(L) {
  const mouth = '<path d="M92 104 Q100 111 108 104" stroke="#5d2e1f" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
  const pupils = slitEyes(L)
    ? '<rect x="83" y="78" width="2" height="12" rx="1" fill="#111"/><rect x="115" y="78" width="2" height="12" rx="1" fill="#111"/>'
    : '<circle cx="86" cy="81" r="2" fill="#fff"/><circle cx="118" cy="81" r="2" fill="#fff"/>';
  return `
    <rect x="91" y="104" width="18" height="14" fill="${L.skin}"/>
    ${earsSVG(L)}
    <circle cx="100" cy="78" r="44" fill="${L.skin}" stroke="#0002" stroke-width="2"/>
    <ellipse cx="76" cy="98" rx="7" ry="4" fill="#ff6b6b" opacity=".25"/>
    <ellipse cx="124" cy="98" rx="7" ry="4" fill="#ff6b6b" opacity=".25"/>
    <g class="eyes">
      <ellipse cx="84" cy="84" rx="5.5" ry="7" fill="${L.eyes}"/><ellipse cx="116" cy="84" rx="5.5" ry="7" fill="${L.eyes}"/>
      ${pupils}
    </g>
    <path d="M76 72 Q84 67 92 71 M108 71 Q116 67 124 72" stroke="${L.hairColor}" stroke-width="3" fill="none" stroke-linecap="round"/>
    ${mouth}
    ${raceFaceSVG(L)}
    ${facialHairSVG(L)}
    ${L.race === 'orc' && L.facial !== 'none' && L.facial !== 'stubble' ? raceFaceSVG(L) : ''}
    ${marksSVG(L)}
    ${eyewearSVG(L)}`;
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
  const rightArm = `<rect x="134" y="118" width="20" height="52" rx="10" fill="${L.outfit}" stroke="#0004" stroke-width="2"/>`;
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
      weapon ? (opts.swing ? `<g class="weapon-arm">${placeItem(weapon)}</g>` : placeItem(weapon)) : '',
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
    tailSVG(L),
    // legs + boots
    `<rect x="78" y="166" width="18" height="44" rx="6" fill="${L.pants}"/><rect x="104" y="166" width="18" height="44" rx="6" fill="${L.pants}"/>
     <rect x="74" y="204" width="24" height="16" rx="5" fill="#24170f"/><rect x="102" y="204" width="24" height="16" rx="5" fill="#24170f"/>`,
    // arms + tunic + belt (in the boss cinematic the right arm is drawn
    // later, together with the weapon, so it can swing from the shoulder)
    `<rect x="46" y="118" width="20" height="52" rx="10" fill="${L.outfit}" stroke="#0004" stroke-width="2"/>
     ${opts.swing ? '' : rightArm}
     <rect x="66" y="112" width="68" height="62" rx="18" fill="${L.outfit}" stroke="#0004" stroke-width="2"/>
     <path d="M88 113 L100 128 L112 113" fill="none" stroke="#0004" stroke-width="2"/>
     <rect x="66" y="158" width="68" height="8" fill="#3e2723"/><rect x="94" y="157" width="12" height="10" rx="2" fill="#c9a227"/>`,
    body ? placeItem(body) : '',
    hairMid(L),
    faceSVG(L),
    hairFront(L),
    raceTopSVG(L),
    head ? placeItem(head) : '',
    // offhand: shields go in FRONT of the hand, torches/books BEHIND it
    off && off.front ? hand(56) + placeItem(off) : (off ? placeItem(off) : '') + hand(56),
    opts.swing
      ? `<g class="weapon-arm">${rightArm}${weapon ? placeItem(weapon) : ''}${hand(144)}</g>`
      : (weapon ? placeItem(weapon) : '') + hand(144),
  ];
  // Short races: the hero (and their gear) is scaled down from the feet,
  // so they stand on the same ground. The shadow and pet stay full size.
  const [sx, sy] = RACE_SCALE[L.race] || [1, 1];
  const [shadow, ...hero] = layers;
  const heroSVG = sx === 1 && sy === 1 ? hero.join('')
    : `<g transform="translate(100 220) scale(${sx} ${sy}) translate(-100 -220)">${hero.join('')}</g>`;
  return `${svgOpen}${shadow}${heroSVG}${pet ? placeItem(pet) : ''}</svg>`;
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
function itemPreviewSVG(item, opts = {}) {
  const ghost = ['head', 'body', 'back'].includes(item.slot) ? MANNEQUIN : '';
  // shop cards show a pet fully grown, so you can see what your egg becomes
  return `<svg class="item-art" viewBox="${ITEM_VIEWS[item.slot]}" xmlns="http://www.w3.org/2000/svg">${ghost}${placeItem(item, item.slot === 'pet' ? (opts.stage ?? 3) : undefined)}</svg>`;
}
