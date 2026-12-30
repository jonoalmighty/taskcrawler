'use strict';
/* ==========================================================
   CREATOR SET: gear and a profile frame that only the game's
   creator can have.

   Who counts as the creator is decided by Firebase account ID (uid),
   never by anything in a save file, because other players' phones
   check it too: a leaderboard row only shows the Creator frame and
   gear when the row's account ID is in CREATOR_UIDS. Firestore only
   lets an account write its own row, so nobody else can fake it.

   Loaded right after gear-pack.js.
   ========================================================== */

const CREATOR_UIDS = ['RRz1CIjozaUvuD91vTykg4RUfQl1'];

const isCreator = (uid) => !!uid && CREATOR_UIDS.includes(uid);
const meCreator = () => typeof CLOUD !== 'undefined' && !!CLOUD.user && isCreator(CLOUD.user.uid);

RARITY.creator = { label: 'Creator', color: '#5ff2ff', level: 1, tier: 'mythic' };

// A 5-pointed star at (x, y)
const cStar = (x, y, r, fill, cls = '') => {
  const p = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    p.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `<polygon${cls ? ` class="${cls}"` : ''} points="${p.join(' ')}" fill="${fill}"/>`;
};
const C_GOLD = 'url(#g-gold)', C_INK = '#1b1540', C_CYAN = '#5ff2ff', C_TRIM = '#8a6414';

const CREATOR_ITEMS = [
  { id: 'creator_crown', slot: 'head', name: 'Crown of the Dungeon Architect', rarity: 'creator', price: 0, power: 30, creatorOnly: true,
    desc: 'Worn by the one who drew the map. Every trap is load-bearing.',
    svg: `<circle class="pulse" cx="100" cy="20" r="34" fill="none" stroke="${C_CYAN}" stroke-width="1.5" stroke-dasharray="3 5" opacity=".7"/>
          <path d="M60 48 L56 8 L76 28 L88 -2 L100 22 L112 -2 L124 28 L144 8 L140 48Z" fill="${C_GOLD}" stroke="${C_TRIM}" stroke-width="2.5" stroke-linejoin="round"/>
          <path d="M60 40 L140 40 L140 48 L60 48Z" fill="${C_INK}" opacity=".85"/>
          <path d="M64 44 L136 44" stroke="${C_CYAN}" stroke-width="1.4" stroke-dasharray="4 3"/>
          <path class="pulse" d="M100 14 L108 26 L100 38 L92 26Z" fill="${C_CYAN}" stroke="#fff" stroke-width="1.2"/>
          <circle cx="76" cy="32" r="3.5" fill="#ff5fd2"/><circle cx="124" cy="32" r="3.5" fill="#ff5fd2"/>
          <circle cx="88" cy="-2" r="3" fill="${C_CYAN}"/><circle cx="112" cy="-2" r="3" fill="${C_CYAN}"/>
          <circle cx="56" cy="8" r="3" fill="#fff"/><circle cx="144" cy="8" r="3" fill="#fff"/>` },

  { id: 'creator_robe', slot: 'body', name: 'Starweave Robe of First Light', rarity: 'creator', price: 0, power: 30, robe: true, creatorOnly: true,
    desc: 'Woven from the night before launch. Still has bugs in the hem.',
    svg: `<path d="M66 116 Q100 106 134 116 L150 220 Q100 229 50 220Z" fill="${C_INK}" stroke="#0d0a24" stroke-width="2"/>
          <path d="M70 130 Q100 124 130 130 L142 214 Q100 221 58 214Z" fill="#2a2266" opacity=".7"/>
          ${[[78, 140, 2.6], [120, 150, 2], [70, 180, 2.2], [128, 192, 2.8], [88, 204, 1.8], [112, 172, 1.6], [84, 166, 1.4]]
            .map(([x, y, r]) => cStar(x, y, r * 1.6, '#e8f8ff', 'pulse')).join('')}
          <path d="M50 212 Q100 221 150 212 L150 220 Q100 229 50 220Z" fill="${C_GOLD}"/>
          <path d="M100 116 L100 222" stroke="${C_GOLD}" stroke-width="4"/>
          <path d="M100 120 L100 220" stroke="${C_CYAN}" stroke-width="1.2" stroke-dasharray="3 4"/>
          <rect x="63" y="152" width="74" height="9" rx="2" fill="${C_GOLD}" stroke="${C_TRIM}" stroke-width="1"/>
          <circle cx="100" cy="156.5" r="6" fill="${C_INK}" stroke="${C_GOLD}" stroke-width="2"/>
          <path class="pulse" d="M100 152 L103 156.5 L100 161 L97 156.5Z" fill="${C_CYAN}"/>
          <ellipse cx="84" cy="224" rx="12" ry="5" fill="#120e2c"/><ellipse cx="116" cy="224" rx="12" ry="5" fill="#120e2c"/>` },

  { id: 'creator_quill', slot: 'weapon', name: 'Quill of First Creation', rarity: 'creator', price: 0, power: 32, creatorOnly: true,
    desc: 'Every monster in this dungeon started as a doodle from this nib.',
    svg: `<path d="M-1 -12 Q-24 -46 -14 -98 Q-4 -112 6 -116 Q12 -80 4 -40 Q2 -24 1 -12Z" fill="#f4f1ff" stroke="#9aa0c8" stroke-width="1.5"/>
          <path d="M0 -14 Q-6 -60 4 -112" stroke="#9aa0c8" stroke-width="1.6" fill="none"/>
          ${[-30, -46, -62, -78, -94].map((y) => `<path d="M${(-2 + y / 14).toFixed(1)} ${y} L-16 ${y - 10}" stroke="#c9cdea" stroke-width="1.2"/>`).join('')}
          <path d="M-12 -96 Q-6 -108 4 -112" stroke="${C_CYAN}" stroke-width="2" fill="none" opacity=".8"/>
          <rect x="-4" y="-14" width="8" height="10" rx="2" fill="${C_GOLD}" stroke="${C_TRIM}" stroke-width="1"/>
          <path d="M-3 -4 L3 -4 L0 14Z" fill="#2b2b3a"/>
          <circle class="pulse" cx="0" cy="16" r="4.5" fill="${C_CYAN}"/>
          ${cStar(-10, 22, 4, '#fff', 'pulse')}${cStar(9, 26, 3, '#ff5fd2', 'pulse')}` },

  { id: 'creator_tome', slot: 'offhand', name: 'Tome of Patch Notes', rarity: 'creator', price: 0, power: 30, creatorOnly: true,
    desc: 'Rewrites the rules of the dungeon. Mostly fixes typos.',
    svg: `<rect x="-22" y="-28" width="38" height="46" rx="4" fill="${C_INK}" stroke="${C_GOLD}" stroke-width="3"/>
          <rect x="13" y="-25" width="4" height="40" fill="#f5f0dc"/>
          <path d="M-22 -18 L16 -18 M-22 8 L16 8" stroke="${C_TRIM}" stroke-width="1.5"/>
          <circle class="pulse" cx="-3" cy="-5" r="10" fill="none" stroke="${C_CYAN}" stroke-width="2"/>
          ${cStar(-3, -5, 7, C_CYAN)}
          <path d="M-14 12 L8 12" stroke="${C_CYAN}" stroke-width="1.2" stroke-dasharray="2 2"/>` },

  { id: 'creator_mantle', slot: 'back', name: 'Mantle of the Map-Maker', rarity: 'creator', price: 0, power: 32, creatorOnly: true,
    desc: 'Lined with the floor plan of every dungeon. The creator never gets lost.',
    svg: `<g class="sway"><path d="M66 116 L134 116 L158 220 Q100 234 42 220Z" fill="#141033" stroke="#0a0820" stroke-width="2"/>
          <path d="M70 124 L130 124 L150 214 Q100 226 50 214Z" fill="none" stroke="${C_CYAN}" stroke-width="1.1" opacity=".45"/>
          <path d="M80 140 L96 140 L96 160 L116 160 L116 182 L132 182 M66 176 L84 176 L84 198 L104 198 L104 212 M112 134 L112 150 L124 150" stroke="${C_CYAN}" stroke-width="1.4" fill="none" opacity=".55"/>
          ${[[80, 140], [116, 182], [104, 212], [124, 150]].map(([x, y]) => `<circle class="pulse" cx="${x}" cy="${y}" r="2.4" fill="#ff5fd2"/>`).join('')}
          <path d="M42 220 Q100 234 158 220 L156 211 Q100 225 44 211Z" fill="${C_GOLD}"/></g>
          <path d="M62 112 Q100 100 138 112 L136 122 Q100 112 64 122Z" fill="${C_GOLD}" stroke="${C_TRIM}" stroke-width="1.5"/>
          <circle cx="68" cy="117" r="4.5" fill="${C_INK}" stroke="${C_GOLD}" stroke-width="2"/><circle cx="132" cy="117" r="4.5" fill="${C_INK}" stroke="${C_GOLD}" stroke-width="2"/>
          <circle cx="68" cy="117" r="1.8" fill="${C_CYAN}"/><circle cx="132" cy="117" r="1.8" fill="${C_CYAN}"/>` },
];
ITEMS.push(...CREATOR_ITEMS);
const CREATOR_IDS = new Set(CREATOR_ITEMS.map((i) => i.id));

// Shows on leaderboard, league and party rows next to the creator's name
const creatorBadge = (uid) => (isCreator(uid) ? ' <span class="creator-badge" title="Made TaskCrawler">✦ CREATOR</span>' : '');

// Run whenever the signed-in account changes: the creator gets the set,
// and anyone else loses it (for example a save copied from another account).
function syncCreatorGear() {
  if (typeof CLOUD === 'undefined' || !CLOUD.authKnown) return;
  const mine = meCreator();
  document.body.classList.toggle('is-creator', mine);
  let changed = false;
  if (mine) {
    const fresh = [...CREATOR_IDS].filter((id) => !state.inventory.includes(id));
    if (fresh.length) {
      state.inventory.push(...fresh);
      for (const id of fresh) state.equip[itemById(id).slot] = id; // put it straight on the first time
      changed = true;
      if (typeof toast === 'function') toast('✦ The Creator set is yours. Check your Hero!');
    }
  } else if (state.inventory.some((id) => CREATOR_IDS.has(id))) {
    state.inventory = state.inventory.filter((id) => !CREATOR_IDS.has(id));
    for (const slot of Object.keys(state.equip)) if (CREATOR_IDS.has(state.equip[slot])) state.equip[slot] = null;
    changed = true;
  }
  // The Creator class: given once, and the creator can switch away and back on the Hero page
  if (mine && state.hero.cls !== 'Creator' && !localStorage.getItem('tc-creator-class')) {
    state.hero.cls = 'Creator'; changed = true;
    if (typeof toast === 'function') setTimeout(() => toast('✦ You are now the Creator class: every class passive and ability is yours.'), 2500);
  }
  if (mine) localStorage.setItem('tc-creator-class', '1');
  if (!mine && state.hero.cls === 'Creator') { state.hero.cls = 'Fighter'; changed = true; }
  if (changed) { save(); render(); }
}
