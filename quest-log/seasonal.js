/* TaskCrawler seasonal gear (0.69).
   4 seasons x 4 packs x 6 items. Each item has `season` and `pack`.
   The shop shows one pack a week during its season, and every pack in the season's last week
   (see seasonNow / activePacks in app.js). Owned seasonal gear stays yours all year. */
'use strict';
const SEASONAL_PACKS = [];
(() => {
/* Seasonal item packs (DRAFT, not in the game yet).
   One item per slot for each season. season: spring | summer | halloween | winter */
const blossom = (x, y, s = 1, c = '#f8bbd0', mid = '#ff80ab') => `<g transform="translate(${x} ${y}) scale(${s})">
  ${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * 3.4).toFixed(2)}" cy="${(Math.sin(a * Math.PI / 180) * 3.4).toFixed(2)}" r="3" fill="${c}"/>`).join('')}
  <circle r="1.8" fill="${mid}"/></g>`;
const hibiscus = (x, y, s = 1) => blossom(x, y, s, '#ff7043', '#ffeb3b');

const SEASONAL_PACK = [
  /* ===================== SPRING: Bloom Festival ===================== */
  { id: 'spring_pot_hat', season: 'spring', slot: 'head', name: 'Potted Sprout Hat', rarity: 'rare', price: 380, power: 10,
    desc: 'Water daily. Do not let the sprout see you eat a salad.',
    svg: `<path d="M74 54 L126 54 L132 34 L68 34Z" fill="#d9774a" stroke="#9c4a25" stroke-width="2"/>
          <rect x="64" y="27" width="72" height="9" rx="3" fill="#e58a5a" stroke="#9c4a25" stroke-width="2"/>
          <ellipse cx="100" cy="28" rx="30" ry="2.6" fill="#5d4037"/>
          <path d="M100 27 Q97 14 102 2" stroke="#43a047" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M99 17 Q88 8 82 14 Q90 22 99 17Z" fill="#66bb6a" stroke="#2e7d32" stroke-width=".8"/>
          <path d="M101 11 Q112 1 119 7 Q111 16 101 11Z" fill="#66bb6a" stroke="#2e7d32" stroke-width=".8"/>
          ${blossom(102, 0, 1.3, '#f48fb1', '#ffeb3b')}
          ${blossom(84, 44, .8, '#fff59d', '#ff9800')}${blossom(116, 44, .8, '#b3e5fc', '#ff9800')}
          <path d="M71 39 H129" stroke="#9c4a25" stroke-width="1" opacity=".5"/>` },

  { id: 'spring_overalls', season: 'spring', slot: 'body', name: "Gardener's Overalls", rarity: 'rare', price: 420, power: 11,
    desc: 'Twelve pockets. Eleven hold seeds. One holds a worm named Doug.',
    svg: `<path d="M64 112 L136 112 L138 176 L62 176Z" fill="#fff3e0" stroke="#bcaaa4" stroke-width="1.5"/>
          <path d="M70 112 L82 132 M130 112 L118 132" stroke="#4f7fc4" stroke-width="7" stroke-linecap="round"/>
          <rect x="78" y="128" width="44" height="30" rx="4" fill="#5c8fd6" stroke="#3b63a0" stroke-width="2"/>
          <path d="M63 154 H137 L139 178 H61Z" fill="#5c8fd6" stroke="#3b63a0" stroke-width="2"/>
          <circle cx="82" cy="132" r="2.4" fill="#ffd54f"/><circle cx="118" cy="132" r="2.4" fill="#ffd54f"/>
          <rect x="90" y="136" width="20" height="14" rx="2" fill="#4f7fc4" stroke="#3b63a0" stroke-width="1.2" stroke-dasharray="2 1.5"/>
          <rect x="94" y="130" width="8" height="10" fill="#fffde7" stroke="#a1887f" stroke-width=".8"/>${blossom(98, 134, .45, '#f48fb1', '#ffeb3b')}
          <path d="M104 131 l0 -6 l3 -1" stroke="#8d6e63" stroke-width="2" fill="none" stroke-linecap="round"/>
          <rect x="70" y="160" width="6" height="6" fill="#81c784" transform="rotate(-10 73 163)"/>
          <path d="M100 158 V178" stroke="#3b63a0" stroke-width="1.2" opacity=".6"/>` },

  { id: 'spring_blossom_bough', season: 'spring', slot: 'weapon', name: 'Blossom Bough', rarity: 'epic', price: 850, power: 18,
    desc: 'Every swing sheds petals. Enemies are defeated, then gently tidied.',
    svg: `<path d="M0 18 Q-3 -20 3 -50 Q6 -68 -1 -90" stroke="#6d4c41" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M2 -44 Q14 -50 18 -62 M1 -70 Q12 -76 16 -88 M3 -28 Q12 -32 16 -40" stroke="#6d4c41" stroke-width="2.6" fill="none" stroke-linecap="round"/>
          ${[[18, -64, 1.2], [16, -90, 1.2], [-1, -93, 1.1], [16, -42, 1], [8, -78, 1], [12, -52, .9], [24, -74, .9], [5, -100, .8]]
            .map(([x, y, s]) => blossom(x, y, s)).join('')}
          <circle cx="22" cy="-40" r="2" fill="#f8bbd0" opacity=".8"/><circle cx="20" cy="-22" r="1.6" fill="#f8bbd0" opacity=".7"/>` },

  { id: 'spring_watering_can', season: 'spring', slot: 'offhand', name: 'Watering Can of Encouragement', rarity: 'rare', price: 360, power: 10,
    desc: 'Pours water and quiet affirmations. The plants are thriving. So are you.',
    svg: `<path d="M-10 -20 L-26 -34 L-29 -31 L-13 -14Z" fill="#43a047" stroke="#1b5e20" stroke-width="1.5"/>
          <ellipse cx="-28" cy="-33" rx="4" ry="2.6" fill="#66bb6a" stroke="#1b5e20" stroke-width="1" transform="rotate(-40 -28 -33)"/>
          <path d="M-33 -28 l-2 4 M-30 -26 l-1 5 M-35 -31 l-3 3" stroke="#4fc3f7" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M-12 -26 Q-2 -42 10 -26" stroke="#2e7d32" stroke-width="3" fill="none"/>
          <rect x="-13" y="-27" width="25" height="24" rx="4" fill="#66bb6a" stroke="#1b5e20" stroke-width="2"/>
          ${blossom(0, -15, .8, '#fff59d', '#ff9800')}` },

  { id: 'spring_kite', season: 'spring', slot: 'back', name: 'Kite of Good Breezes', rarity: 'epic', price: 900, power: 19,
    desc: 'Always catches a tailwind. Has never once gotten stuck in a tree. (It has.)',
    svg: `<g class="sway">
          <path d="M84 118 Q64 116 48 112" stroke="#eee" stroke-width="1" fill="none"/>
          <path d="M48 112 Q40 130 46 146 Q38 160 44 176" stroke="#8d6e63" stroke-width="1.2" fill="none"/>
          ${[[46, 146, '#ff80ab'], [44, 176, '#ffd54f'], [42, 130, '#81d4fa']].map(([x, y, c]) => `<path d="M${x - 5} ${y - 3} L${x + 5} ${y + 3} M${x + 5} ${y - 3} L${x - 5} ${y + 3}" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`).join('')}
          <path d="M48 52 L70 80 L48 112 L26 80Z" fill="#fff" stroke="#6d4c41" stroke-width="1.5"/>
          <path d="M48 52 L70 80 L48 80Z" fill="#ff80ab"/><path d="M48 52 L26 80 L48 80Z" fill="#ffd54f"/>
          <path d="M26 80 L48 112 L48 80Z" fill="#81d4fa"/><path d="M70 80 L48 112 L48 80Z" fill="#a5d6a7"/>
          <path d="M48 52 V112 M26 80 H70" stroke="#6d4c41" stroke-width="1.2"/>
          <path d="M48 52 L70 80 L48 112 L26 80Z" fill="none" stroke="#6d4c41" stroke-width="1.5"/></g>` },

  { id: 'spring_tortoise', season: 'spring', slot: 'pet', name: 'Sprout, the Mossback Tortoise', rarity: 'legendary', price: 2200, power: 31,
    desc: 'Slow, steady, and covered in a small but thriving garden. Wins every race eventually.',
    svg: `<ellipse cx="-14" cy="-2" rx="5" ry="3" fill="#8bc34a" stroke="#33691e"/><ellipse cx="18" cy="-2" rx="5" ry="3" fill="#8bc34a" stroke="#33691e"/>
          <ellipse cx="-4" cy="-1" rx="4" ry="2.6" fill="#8bc34a" stroke="#33691e"/><ellipse cx="10" cy="-1" rx="4" ry="2.6" fill="#8bc34a" stroke="#33691e"/>
          <path d="M26 -8 l8 -1 l-7 4Z" fill="#8bc34a" stroke="#33691e" stroke-width=".8"/>
          <path d="M-22 -6 Q-20 -32 4 -32 Q28 -32 28 -6Z" fill="#7cb342" stroke="#33691e" stroke-width="1.5"/>
          <path d="M-20 -6 H28" stroke="#33691e" stroke-width="3"/>
          <path d="M-6 -30 L-10 -18 L2 -10 L14 -18 L12 -30 M-10 -18 L-19 -12 M14 -18 L25 -12 M2 -10 V-6" stroke="#558b2f" stroke-width="1.4" fill="none"/>
          <path d="M-14 -26 q3 -5 6 -1 q2 -5 6 -1 q3 -4 6 0 q3 -5 6 0 q3 -4 5 1" stroke="#aed581" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <path d="M4 -33 Q3 -42 6 -48" stroke="#43a047" stroke-width="1.8" fill="none"/>
          <path d="M5 -40 Q0 -44 -3 -41 Q1 -37 5 -40Z" fill="#66bb6a"/>
          ${blossom(6, -49, 1.1, '#f48fb1', '#ffeb3b')}${blossom(-12, -30, .7, '#fff59d', '#ff9800')}${blossom(20, -28, .6, '#b3e5fc', '#ff9800')}
          <path d="M-20 -14 Q-26 -14 -30 -18" stroke="#8bc34a" stroke-width="7" fill="none" stroke-linecap="round"/>
          <circle cx="-31" cy="-19" r="7.5" fill="#9ccc65" stroke="#33691e" stroke-width="1.3"/>
          <circle cx="-34" cy="-21" r="1.7" fill="#1b1b1b"/><circle cx="-34.6" cy="-21.6" r=".6" fill="#fff"/>
          <path d="M-37 -16 q2 1.6 4 .3" stroke="#33691e" stroke-width="1" fill="none"/>
          <circle cx="-29" cy="-17" r="1.6" fill="#f48fb1" opacity=".6"/>` },

  /* ===================== SUMMER: Sunburst ===================== */
  { id: 'summer_bucket_hat', season: 'summer', slot: 'head', name: 'Bucket Hat of Maximum Shade', rarity: 'rare', price: 380, power: 10,
    desc: 'Comes with built-in sunglasses. You will wear them on the hat. That is the look.',
    svg: `<path d="M56 50 Q100 62 144 50 L136 40 Q100 50 64 40Z" fill="#ffb74d" stroke="#e65100" stroke-width="2"/>
          <path d="M66 44 Q66 18 100 18 Q134 18 134 44 Q100 52 66 44Z" fill="#ffca28" stroke="#e65100" stroke-width="2"/>
          <path d="M68 34 Q100 42 132 34" stroke="#ff7043" stroke-width="5" fill="none"/>
          <path d="M72 24 Q100 30 128 24" stroke="#4fc3f7" stroke-width="3" fill="none"/>
          <rect x="78" y="28" width="18" height="10" rx="4" fill="#263238"/><rect x="104" y="28" width="18" height="10" rx="4" fill="#263238"/>
          <path d="M96 32 H104" stroke="#263238" stroke-width="2"/>
          <path d="M81 30 l5 0" stroke="#90caf9" stroke-width="1.6"/><path d="M107 30 l5 0" stroke="#90caf9" stroke-width="1.6"/>` },

  { id: 'summer_party_shirt', season: 'summer', slot: 'body', name: 'Loud Tropical Shirt', rarity: 'rare', price: 420, power: 11,
    desc: 'Visible from space. Fish have been known to follow it.',
    svg: `<path d="M64 112 L136 112 L138 176 L62 176Z" fill="#26a69a" stroke="#00695c" stroke-width="2"/>
          <path d="M84 112 L100 134 L116 112" fill="#fff8e1"/>
          <path d="M84 112 L94 124 L86 128Z M116 112 L106 124 L114 128Z" fill="#fff" stroke="#00695c" stroke-width="1"/>
          <path d="M100 134 V176" stroke="#00695c" stroke-width="1.4"/>
          <circle cx="102.5" cy="144" r="1.6" fill="#fff"/><circle cx="102.5" cy="156" r="1.6" fill="#fff"/><circle cx="102.5" cy="168" r="1.6" fill="#fff"/>
          <path d="M70 140 q6 -8 12 -2 q-6 6 -12 2Z M120 160 q8 -6 12 2 q-8 4 -12 -2Z M112 128 q6 -4 10 2 q-6 3 -10 -2Z" fill="#66bb6a"/>
          ${hibiscus(78, 150, 1.5)}${hibiscus(122, 142, 1.3)}${hibiscus(86, 170, 1.1)}${hibiscus(124, 170, 1)}${hibiscus(72, 126, 1)}` },

  { id: 'summer_ice_pop', season: 'summer', slot: 'weapon', name: 'Ice Pop Saber', rarity: 'epic', price: 850, power: 18,
    desc: 'Deals cold damage. Also brain freeze, to you, if you lick it mid-battle.',
    svg: `<rect x="-3" y="-8" width="6" height="28" rx="2.5" fill="#e0c08a" stroke="#a1887f" stroke-width="1"/>
          <path d="M-10 -86 Q-10 -96 0 -96 Q10 -96 10 -86 L10 -60 H-10Z" fill="#ef5350"/>
          <rect x="-10" y="-60" width="20" height="26" fill="#fafafa"/>
          <path d="M-10 -34 H10 V-10 Q10 -4 4 -4 H-4 Q-10 -4 -10 -10Z" fill="#42a5f5"/>
          <path d="M-10 -86 Q-10 -96 0 -96 Q10 -96 10 -86 V-10 Q10 -4 4 -4 H-4 Q-10 -4 -10 -10Z" fill="none" stroke="#5d4037" stroke-width="1.5" opacity=".5"/>
          <path d="M6 -96 q-2 4 3 6 q-3 3 1 6" fill="#fff" opacity=".0"/>
          <path d="M-6 -88 V-66 M-6 -54 V-40" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>
          <path d="M-6 -4 q0 5 2 7 q2 -2 1 -7Z M5 -4 q0 8 2 10 q2 -3 0 -10Z" fill="#42a5f5"/>` },

  { id: 'summer_beach_ball', season: 'summer', slot: 'offhand', name: 'Beach Ball of Bonking', rarity: 'rare', price: 360, power: 10,
    desc: 'Harmless. Bouncy. Somehow always hits the one person holding a drink.',
    svg: `<circle cx="0" cy="-18" r="17" fill="#fff" stroke="#546e7a" stroke-width="1.5"/>
          <path d="M0 -35 Q-22 -18 0 -1 Q-10 -18 0 -35Z" fill="#ef5350"/>
          <path d="M0 -35 Q22 -18 0 -1 Q10 -18 0 -35Z" fill="#42a5f5"/>
          <path d="M0 -35 Q-34 -18 0 -1 Q-22 -18 0 -35Z" fill="#ffca28" opacity=".0"/>
          <path d="M-14 -28 Q-19 -18 -14 -8 Q-17 -18 -14 -28Z" fill="#ffca28"/>
          <path d="M14 -28 Q19 -18 14 -8 Q17 -18 14 -28Z" fill="#66bb6a"/>
          <circle cx="0" cy="-34" r="3" fill="#fff" stroke="#546e7a" stroke-width="1"/>
          <path d="M-9 -27 Q-6 -31 -2 -32" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/>
          <circle cx="0" cy="-18" r="17" fill="none" stroke="#546e7a" stroke-width="1.5"/>` },

  { id: 'summer_flamingo', season: 'summer', slot: 'back', name: 'Flamingo Floatie', rarity: 'epic', price: 900, power: 19,
    desc: 'You are never more than one step from the pool, spiritually.',
    svg: `<g class="sway">
          <ellipse cx="100" cy="150" rx="58" ry="20" fill="none" stroke="#f06292" stroke-width="15"/>
          <ellipse cx="100" cy="150" rx="58" ry="20" fill="none" stroke="#f8bbd0" stroke-width="4" stroke-dasharray="10 14" opacity=".8"/>
          <path d="M150 146 Q162 128 148 110 Q140 96 150 88" stroke="#f06292" stroke-width="9" fill="none" stroke-linecap="round"/>
          <circle cx="152" cy="86" r="8" fill="#f06292"/>
          <path d="M158 84 L170 88 Q166 96 158 90Z" fill="#fff"/><path d="M165 87 L170 88 Q168 94 164 91Z" fill="#263238"/>
          <circle cx="153" cy="83" r="1.7" fill="#263238"/>
          <path d="M146 112 Q144 104 148 98" stroke="#f8bbd0" stroke-width="2" fill="none" stroke-linecap="round"/></g>` },

  { id: 'summer_crab', season: 'summer', slot: 'pet', name: 'Captain Pinch, the Hermit Crab', rarity: 'legendary', price: 2200, power: 31,
    desc: 'Lives in a seashell. Pays no rent. Wears sunglasses at all times, even at night.',
    svg: `<path d="M-4 -4 l-6 4 M2 -4 l-3 4 M-10 -5 l-8 3 M8 -5 l4 5" stroke="#c62828" stroke-width="2" stroke-linecap="round"/>
          <path d="M-4 -30 Q14 -44 28 -26 Q34 -10 22 -4 Q6 2 -4 -8Z" fill="#ffcc80" stroke="#bf7e33" stroke-width="1.5"/>
          <path d="M12 -8 Q24 -10 24 -22 Q22 -32 12 -30 Q4 -28 6 -20 Q8 -14 14 -16 Q18 -18 16 -22" stroke="#bf7e33" stroke-width="1.6" fill="none"/>
          <path d="M-2 -28 L2 -34 M6 -36 L8 -40 M16 -38 L18 -42" stroke="#fff3e0" stroke-width="1.6" stroke-linecap="round"/>
          <ellipse cx="-10" cy="-10" rx="12" ry="8" fill="#ef5350" stroke="#b71c1c" stroke-width="1.4"/>
          <path d="M-14 -16 V-26 M-6 -16 V-27" stroke="#b71c1c" stroke-width="1.6"/>
          <circle cx="-14" cy="-28" r="3" fill="#fff" stroke="#b71c1c"/><circle cx="-6" cy="-29" r="3" fill="#fff" stroke="#b71c1c"/>
          <path d="M-19 -30 H-1 V-26 Q-3 -24 -6 -24 Q-9 -24 -10 -27 Q-11 -24 -14 -24 Q-17 -24 -19 -26Z" fill="#263238"/>
          <path d="M-16 -29 l3 0 M-8 -29.6 l3 0" stroke="#90caf9" stroke-width="1"/>
          <path d="M-20 -12 Q-26 -14 -28 -20" stroke="#ef5350" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M-28 -20 Q-38 -22 -36 -30 Q-32 -34 -28 -28 Q-26 -32 -22 -30 Q-22 -24 -28 -20Z" fill="#ef5350" stroke="#b71c1c" stroke-width="1.2"/>
          <path d="M-14 -5 q4 2 8 0" stroke="#b71c1c" stroke-width="1.2" fill="none"/>` },

  /* ===================== HALLOWEEN: Haunt Night ===================== */
  { id: 'halloween_pumpkin_cap', season: 'halloween', slot: 'head', name: "Jack-o'-Lantern Cap", rarity: 'rare', price: 380, power: 10,
    desc: 'A small pumpkin with a big personality. Glows when you are about to procrastinate.',
    svg: `<ellipse cx="100" cy="36" rx="30" ry="19" fill="#fb8c00" stroke="#bf360c" stroke-width="2"/>
          <path d="M84 20 Q78 36 84 53 M100 17 V55 M116 20 Q122 36 116 53" stroke="#e65100" stroke-width="1.6" fill="none"/>
          <path d="M98 18 Q97 8 103 4" stroke="#5d4037" stroke-width="4" fill="none" stroke-linecap="round"/>
          <path d="M103 10 Q112 4 116 12 Q108 14 103 10Z" fill="#558b2f"/>
          <path d="M98 12 q-8 -6 -12 0 q4 4 0 8" stroke="#558b2f" stroke-width="1.2" fill="none"/>
          <g class="flicker"><path d="M86 30 l5 -7 l5 7Z M104 30 l5 -7 l5 7Z" fill="#ffeb3b"/>
          <path d="M84 40 Q100 52 116 40 L111 42 L108 38 L104 44 L100 39 L96 44 L92 38 L89 42Z" fill="#ffeb3b"/></g>` },

  { id: 'halloween_skeleton_onesie', season: 'halloween', slot: 'body', name: 'Skeleton Onesie', rarity: 'rare', price: 420, power: 11,
    desc: 'Finally, your insides match your outsides. Both are very tired.',
    svg: `<path d="M64 112 L136 112 L138 178 L62 178Z" fill="#212121" stroke="#000" stroke-width="2"/>
          <rect x="97" y="116" width="6" height="40" rx="2" fill="#eeeeee"/>
          ${[122, 131, 140, 149].map((y, i) => `<path d="M97 ${y} Q${84 - i} ${y - 3} ${76 + i * 2} ${y + 5} M103 ${y} Q${116 + i} ${y - 3} ${124 - i * 2} ${y + 5}" stroke="#eeeeee" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('')}
          <path d="M82 162 Q100 154 118 162 Q116 172 108 172 Q100 166 92 172 Q84 172 82 162Z" fill="#eeeeee"/>
          <circle cx="92" cy="165" r="2.2" fill="#212121"/><circle cx="108" cy="165" r="2.2" fill="#212121"/>
          <path d="M70 114 Q100 120 130 114" stroke="#424242" stroke-width="3" fill="none"/>` },

  { id: 'halloween_candlestick', season: 'halloween', slot: 'weapon', name: 'Candlestick of Spooky Vibes', rarity: 'epic', price: 850, power: 18,
    desc: 'The flame never goes out. The candle never gets shorter. Nobody asks why.',
    svg: `<rect x="-3" y="-44" width="6" height="62" rx="2" fill="#c9a227" stroke="#8d6e1a" stroke-width="1"/>
          <circle cx="0" cy="-20" r="5" fill="#d4af37" stroke="#8d6e1a"/><circle cx="0" cy="4" r="4" fill="#d4af37" stroke="#8d6e1a"/>
          <ellipse cx="0" cy="-44" rx="13" ry="4" fill="#d4af37" stroke="#8d6e1a" stroke-width="1.2"/>
          <rect x="-6" y="-78" width="12" height="34" rx="1.5" fill="#efe9d6" stroke="#bdb59a" stroke-width="1"/>
          <path d="M-6 -74 q3 8 0 12 M4 -76 q2 10 -1 16 q-2 4 1 8" stroke="#fffdf3" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <path d="M0 -78 V-82" stroke="#333" stroke-width="1.2"/>
          <g class="flicker"><path d="M0 -98 Q7 -88 3 -82 Q0 -80 -3 -82 Q-7 -88 0 -98Z" fill="#b388ff"/>
          <path d="M0 -92 Q3 -87 1.5 -84 Q0 -83 -1.5 -84 Q-3 -87 0 -92Z" fill="#e1bee7"/></g>
          <circle cx="12" cy="-94" r="1.5" fill="#b388ff" opacity=".6"/><circle cx="-11" cy="-100" r="1.1" fill="#b388ff" opacity=".5"/>` },

  { id: 'halloween_candy_pail', season: 'halloween', slot: 'offhand', name: 'Trick-or-Treat Pail', rarity: 'rare', price: 360, power: 10,
    desc: 'Bottomless. You checked. Twice. With your whole arm.',
    svg: `<path d="M-15 -28 Q0 -48 15 -28" stroke="#212121" stroke-width="2.4" fill="none"/>
          <rect x="-8" y="-34" width="6" height="8" rx="2" fill="#e91e63" transform="rotate(-20 -5 -30)"/>
          <path d="M-11 -30 l-3 -2 M1 -30 l3 -2" stroke="#e91e63" stroke-width="2"/>
          <rect x="2" y="-36" width="7" height="9" rx="2" fill="#7e57c2" transform="rotate(18 5 -32)"/>
          <circle cx="-1" cy="-31" r="4" fill="#ffeb3b" stroke="#f57f17"/>
          <path d="M-17 -28 H17 Q19 -14 14 -3 Q0 3 -14 -3 Q-19 -14 -17 -28Z" fill="#fb8c00" stroke="#bf360c" stroke-width="2"/>
          <path d="M-8 -21 l3 -4 l3 4Z M4 -21 l3 -4 l3 4Z M-8 -12 Q0 -6 9 -12 L6 -11 L3 -14 L0 -10 L-3 -14 L-6 -11Z" fill="#212121"/>` },

  { id: 'halloween_web_cloak', season: 'halloween', slot: 'back', name: 'Spider-Silk Cloak', rarity: 'epic', price: 900, power: 19,
    desc: 'Woven by a very talented spider who asked only for a credit in the cloak. It is on the label.',
    svg: `<g class="sway"><path d="M70 116 L130 116 L150 212 Q138 204 128 214 Q116 204 100 216 Q84 204 72 214 Q62 204 50 212Z" fill="#4a148c" stroke="#1a0033" stroke-width="2"/>
          <g stroke="#e1bee7" stroke-width="1" fill="none" opacity=".45">
            <path d="M100 118 L100 214 M100 118 L60 206 M100 118 L140 206 M100 118 L78 212 M100 118 L122 212"/>
            <path d="M88 144 Q100 140 112 144 M78 168 Q100 160 122 168 M68 192 Q100 182 132 192"/></g>
          <path d="M136 198 V222" stroke="#e1bee7" stroke-width=".8"/>
          <circle cx="136" cy="225" r="3.4" fill="#212121"/><circle cx="136" cy="221" r="2.4" fill="#212121"/>
          <path d="M132 223 l-3 -2 M132 226 l-3 1 M140 223 l3 -2 M140 226 l3 1" stroke="#212121" stroke-width=".9"/>
          <circle cx="135" cy="220.6" r=".6" fill="#ff5252"/><circle cx="137" cy="220.6" r=".6" fill="#ff5252"/></g>` },

  { id: 'halloween_pumpkin_pal', season: 'halloween', slot: 'pet', name: 'Sir Squash, the Walking Pumpkin', rarity: 'legendary', price: 2200, power: 31,
    desc: 'Grew in a cursed patch. Turned out lovely anyway. Very polite. Slightly flammable.',
    svg: `<path d="M-8 -6 L-10 0 L-14 0 M6 -6 L8 0 L12 0" stroke="#5d4037" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <ellipse cx="0" cy="-19" rx="21" ry="15" fill="#fb8c00" stroke="#bf360c" stroke-width="1.8"/>
          <path d="M-10 -33 Q-16 -19 -10 -5 M0 -34 V-4 M10 -33 Q16 -19 10 -5" stroke="#e65100" stroke-width="1.4" fill="none"/>
          <path d="M-20 -20 Q-28 -24 -30 -32 M-30 -32 q-4 -1 -5 2 M-30 -32 q1 -4 -2 -5" stroke="#558b2f" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M20 -18 Q28 -16 30 -10" stroke="#558b2f" stroke-width="2" fill="none" stroke-linecap="round"/>
          <rect x="-8" y="-45" width="15" height="11" rx="1" fill="#212121" transform="rotate(-6 0 -36)"/>
          <rect x="-12" y="-36" width="23" height="3.2" rx="1.2" fill="#212121" transform="rotate(-6 0 -36)"/>
          <rect x="-8" y="-39" width="15" height="2.6" fill="#7e57c2" transform="rotate(-6 0 -36)"/>
          <g class="flicker"><path d="M-11 -22 l4 -6 l4 6Z M3 -22 l4 -6 l4 6Z" fill="#ffeb3b"/>
          <path d="M-10 -14 Q0 -6 10 -14 L7 -13 L4 -16 L0 -12 L-4 -16 L-7 -13Z" fill="#ffeb3b"/></g>` },

  /* ===================== WINTER: Frostfall ===================== */
  { id: 'winter_earmuffs', season: 'winter', slot: 'head', name: 'Fuzzy Earmuffs', rarity: 'rare', price: 380, power: 10,
    desc: 'Blocks out cold winds and most unsolicited advice.',
    svg: `<path d="M57 76 Q54 26 100 26 Q146 26 143 76" stroke="#ec407a" stroke-width="5" fill="none"/>
          <path d="M57 76 Q54 26 100 26 Q146 26 143 76" stroke="#f8bbd0" stroke-width="1.5" fill="none"/>
          ${[56, 144].map((x) => `<circle cx="${x}" cy="80" r="13" fill="#fce4ec" stroke="#f48fb1" stroke-width="2.4" stroke-dasharray="3 2"/>
            <circle cx="${x}" cy="80" r="8" fill="#f8bbd0"/>
            <path d="M${x} 74 V86 M${x - 5} 77 L${x + 5} 83 M${x + 5} 77 L${x - 5} 83" stroke="#fff" stroke-width="1.3"/>`).join('')}` },

  { id: 'winter_sweater', season: 'winter', slot: 'body', name: 'Cozy Snowflake Sweater', rarity: 'rare', price: 420, power: 11,
    desc: 'Hand-knitted by a grandmother of unknown origin. Warmth +10. Sneezing +1.',
    svg: `<path d="M64 112 L136 112 L138 178 L62 178Z" fill="#c62828" stroke="#7f0000" stroke-width="2"/>
          <path d="M86 112 Q100 122 114 112" stroke="#f5f5f5" stroke-width="5" fill="none"/>
          <path d="M64 128 ${Array.from({ length: 9 }, (_, i) => `L${64 + i * 8 + 4} ${i % 2 ? 124 : 132} L${64 + (i + 1) * 8} 128`).join(' ')}" stroke="#f5f5f5" stroke-width="2.4" fill="none"/>
          <path d="M63 164 ${Array.from({ length: 9 }, (_, i) => `L${63 + i * 8.4 + 4} ${i % 2 ? 160 : 168} L${63 + (i + 1) * 8.4} 164`).join(' ')}" stroke="#f5f5f5" stroke-width="2.4" fill="none"/>
          <g stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M100 134 V156 M90.5 139.5 L109.5 150.5 M109.5 139.5 L90.5 150.5"/>
          <path d="M100 134 l-3 3 M100 134 l3 3 M100 156 l-3 -3 M100 156 l3 -3" stroke-width="1.5"/></g>
          <circle cx="76" cy="146" r="2" fill="#fff"/><circle cx="124" cy="146" r="2" fill="#fff"/>
          <path d="M62 172 H138" stroke="#7f0000" stroke-width="4" stroke-dasharray="2 2"/>` },

  { id: 'winter_candy_cane', season: 'winter', slot: 'weapon', name: 'Candy Cane Crook', rarity: 'epic', price: 850, power: 18,
    desc: 'Peppermint-forged. Hooks enemies, doorknobs, and the last cookie from across the table.',
    svg: `<path d="M0 18 V-58 Q0 -80 16 -80 Q30 -80 30 -65" stroke="#fafafa" stroke-width="9" fill="none" stroke-linecap="round"/>
          <path d="M0 18 V-58 Q0 -80 16 -80 Q30 -80 30 -65" stroke="#e53935" stroke-width="9" fill="none" stroke-dasharray="6 7" stroke-linecap="butt"/>
          <path d="M0 18 V-58 Q0 -80 16 -80 Q30 -80 30 -65" stroke="#bdbdbd" stroke-width="9.5" fill="none" stroke-linecap="round" opacity=".25"/>
          <path d="M2 -48 l9 -6 q2 6 -3 8 Z M6 -48 l9 6 q-6 2 -8 -3 Z" fill="#2e7d32"/><circle cx="5" cy="-48" r="2.4" fill="#1b5e20"/>
          <path d="M4 -47 l2 9 M6 -47 l6 8" stroke="#2e7d32" stroke-width="2"/>` },

  { id: 'winter_cocoa', season: 'winter', slot: 'offhand', name: 'Cocoa with Extra Marshmallows', rarity: 'rare', price: 360, power: 10,
    desc: 'The marshmallow-to-cocoa ratio is legally questionable. Restores all HP.',
    svg: `<path d="M-4 -40 q-4 -6 0 -12 M5 -40 q4 -6 0 -12" stroke="#fff" opacity=".55" stroke-width="2" fill="none"/>
          <path d="M11 -18 Q21 -18 21 -11 Q21 -4 11 -4" fill="none" stroke="#b71c1c" stroke-width="3"/>
          <rect x="-11" y="-26" width="22" height="26" rx="4" fill="#e53935" stroke="#b71c1c" stroke-width="2"/>
          <rect x="-9" y="-26" width="18" height="4" fill="#5d4037"/>
          ${[[-7, -29], [-1, -31], [5, -29], [-4, -34], [3, -35], [9, -27]].map(([x, y]) => `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" rx="1.6" fill="#fffaf0" stroke="#d7ccc8" stroke-width=".7"/>`).join('')}
          <g stroke="#fff" stroke-width="1.5" stroke-linecap="round"><path d="M0 -17 V-7 M-4.3 -14.5 L4.3 -9.5 M4.3 -14.5 L-4.3 -9.5"/></g>` },

  { id: 'winter_long_scarf', season: 'winter', slot: 'back', name: 'Scarf of Endless Stripes', rarity: 'epic', price: 900, power: 19,
    desc: 'Nobody has found the other end. Scholars believe it is still being knitted.',
    svg: `<g class="sway">
          <path d="M92 116 Q60 122 48 150 Q36 178 22 210" stroke="#2e7d32" stroke-width="15" fill="none" stroke-linecap="butt"/>
          <path d="M92 116 Q60 122 48 150 Q36 178 22 210" stroke="#f5f5f5" stroke-width="15" fill="none" stroke-dasharray="8 24" stroke-linecap="butt"/>
          <path d="M92 116 Q60 122 48 150 Q36 178 22 210" stroke="#c62828" stroke-width="15" fill="none" stroke-dasharray="8 24" stroke-dashoffset="16" stroke-linecap="butt"/>
          <path d="M15 207 l-3 9 M19 209 l-2 9 M23 211 l-1 9 M27 213 l0 9" stroke="#2e7d32" stroke-width="2" stroke-linecap="round"/></g>` },

  { id: 'winter_snowman', season: 'winter', slot: 'pet', name: 'Sir Frostington, the Snowman', rarity: 'legendary', price: 2200, power: 31,
    desc: 'A perfect gentleman. Avoids radiators, hot cocoa, and anyone who mentions "spring".',
    svg: `<path d="M-9 -30 L-22 -40 M-19 -38 l-3 -5 M9 -30 L22 -38 M19 -36 l4 -4" stroke="#6d4c41" stroke-width="2" fill="none" stroke-linecap="round"/>
          <circle cx="0" cy="-12" r="13" fill="#fafafa" stroke="#b0bec5" stroke-width="1.5"/>
          <circle cx="0" cy="-33" r="9.5" fill="#fafafa" stroke="#b0bec5" stroke-width="1.5"/>
          <circle cx="0" cy="-16" r="1.8" fill="#37474f"/><circle cx="0" cy="-9" r="1.8" fill="#37474f"/>
          <path d="M-9 -26 Q0 -22 9 -26 L9 -23 Q0 -19 -9 -23Z" fill="#c62828"/><path d="M5 -24 l3 10 l3 -1 l-2 -9Z" fill="#c62828"/>
          <circle cx="-4" cy="-35" r="1.4" fill="#212121"/><circle cx="3" cy="-35.5" r="1.4" fill="#212121"/>
          <path d="M-1 -32 L-12 -30 L-1 -30Z" fill="#ff7043"/>
          <path d="M-4 -29 q3 2 6 0" stroke="#37474f" stroke-width="1" fill="none"/>
          <rect x="-8" y="-52" width="15" height="11" rx="1" fill="#212121" transform="rotate(-8 0 -46)"/>
          <rect x="-11" y="-43" width="21" height="3" rx="1" fill="#212121" transform="rotate(-8 0 -42)"/>
          <rect x="-8" y="-45.5" width="15" height="2.4" fill="#c62828" transform="rotate(-8 0 -44)"/>
          <g fill="#e3f2fd"><circle cx="-24" cy="-14" r="1.5"/><circle cx="22" cy="-22" r="1.2"/><circle cx="26" cy="-6" r="1.4"/></g>` },
];
// Long weapons lean a little outward so they never cross the face
SEASONAL_PACK.forEach((i) => { if (i.id === 'summer_ice_pop') i.svg = `<g transform="rotate(8)">${i.svg}</g>`; });
const FIRST = { spring: 'spring_bloom', summer: 'summer_sunburst', halloween: 'halloween_haunt', winter: 'winter_frostfall' };
SEASONAL_PACK.forEach((i) => { i.pack = FIRST[i.season]; });
ITEMS.push(...SEASONAL_PACK);
})();
(() => {
/* Seasonal packs, round 2 (DRAFT). 3 more packs per season.
   Slot pattern per pack: head/body/offhand Rare, weapon/back Epic, pet Legendary. */
const TORSO = 'M64 112 L136 112 L138 176 L62 176Z';
const shirt = (f, s) => `<path d="${TORSO}" fill="${f}" stroke="${s}" stroke-width="2"/>`;
const CAPE = 'M70 116 L130 116 L148 214 L124 208 L100 216 L76 208 L52 214Z';
const cape = (f, s, inner = '') => `<g class="sway"><path d="${CAPE}" fill="${f}" stroke="${s}" stroke-width="2"/>${inner}</g>`;
const C = (x, y, r, f, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${extra}/>`;
const star = (x, y, r, f) => `<path d="M${x} ${y - r} L${x + r * .3} ${y - r * .3} L${x + r} ${y} L${x + r * .3} ${y + r * .3} L${x} ${y + r} L${x - r * .3} ${y + r * .3} L${x - r} ${y} L${x - r * .3} ${y - r * .3}Z" fill="${f}"/>`;
const flake = (x, y, r, c = '#fff', w = 1.4) => `<g stroke="${c}" stroke-width="${w}" stroke-linecap="round"><path d="M${x} ${y - r} V${y + r} M${x - r * .87} ${y - r / 2} L${x + r * .87} ${y + r / 2} M${x + r * .87} ${y - r / 2} L${x - r * .87} ${y + r / 2}"/></g>`;
const R = (rar) => ({ rare: 0, epic: 1, legendary: 2 }[rar]);
const P = { head: ['rare', 380, 10], body: ['rare', 420, 11], offhand: ['rare', 360, 10], weapon: ['epic', 850, 18], back: ['epic', 900, 19], pet: ['legendary', 2200, 31] };
const mk = (pack, season, slot, id, name, desc, svg) => ({ id, season, pack, slot, name, rarity: P[slot][0], price: P[slot][1], power: P[slot][2], desc, svg });

const SEASONAL_PACK_2 = [
/* ======================= SPRING ======================= */
/* --- Rainy Day --- */
mk('spring_rainy', 'spring', 'head', 'spring_rain_hat', 'Rain Hat of Puddle Immunity', 'The brim is longer in the back. The back of your neck has never been drier.',
  `<path d="M54 52 Q100 66 150 50 L140 42 Q100 50 62 42Z" fill="#fdd835" stroke="#f9a825" stroke-width="2"/>
   <path d="M66 44 Q66 20 100 20 Q134 20 134 44 Q100 50 66 44Z" fill="#ffeb3b" stroke="#f9a825" stroke-width="2"/>
   <path d="M70 36 Q100 42 130 36" stroke="#f9a825" stroke-width="1.2" stroke-dasharray="3 2" fill="none"/>
   <path d="M148 56 q-2 4 0 6 q2 -2 0 -6Z M58 56 q-2 4 0 6 q2 -2 0 -6Z" fill="#4fc3f7"/>`),
mk('spring_rainy', 'spring', 'body', 'spring_raincoat', 'Puddle-Proof Raincoat', 'Jump in every puddle. It is basically required at this point.',
  `${shirt('#fdd835', '#f57f17')}<path d="M86 112 L100 124 L114 112" fill="#fff59d" stroke="#f57f17" stroke-width="1.5"/>
   <path d="M100 124 V176" stroke="#f57f17" stroke-width="1.4"/>
   ${[132, 148, 164].map((y) => `<rect x="94" y="${y}" width="12" height="4" rx="2" fill="#6d4c41"/><path d="M96 ${y + 2} H90 M104 ${y + 2} H110" stroke="#5d4037" stroke-width="1.2"/>`).join('')}
   <path d="M70 152 H88 V158 H70Z M112 152 H130 V158 H112Z" fill="#fbc02d" stroke="#f57f17" stroke-width="1"/>`),
mk('spring_rainy', 'spring', 'weapon', 'spring_umbrella', 'Umbrella of Dry Justice', 'Closed, it is a sword. Open, it is a roof. Either way, you win.',
  `<path d="M0 -6 V12 Q0 22 8 22 Q15 22 15 15" stroke="#5d4037" stroke-width="3.4" fill="none" stroke-linecap="round"/>
   <path d="M0 -8 L-7 -70 Q0 -80 7 -70Z" fill="#1e88e5" stroke="#0d47a1" stroke-width="1.5"/>
   <path d="M-2 -14 L-4 -68 M2 -14 L4 -68" stroke="#0d47a1" stroke-width="1" opacity=".6"/>
   <path d="M0 -76 V-92" stroke="#616161" stroke-width="2.4" stroke-linecap="round"/>
   <rect x="-6" y="-44" width="12" height="4" rx="1" fill="#fdd835"/>`),
mk('spring_rainy', 'spring', 'offhand', 'spring_rubber_duck', 'Rubber Duck of Calm', 'Squeeze when stressed. It squeaks back, supportively.',
  `<ellipse cx="2" cy="-10" rx="14" ry="9" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.5"/>
   <path d="M12 -14 Q20 -18 18 -8" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.2"/>
   <circle cx="-6" cy="-23" r="8" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.5"/>
   <path d="M-13 -22 L-21 -20 L-13 -18Z" fill="#ff9800"/>
   ${C(-8, -25, 1.6, '#212121')}<path d="M0 -12 Q6 -8 10 -12" stroke="#f9a825" stroke-width="1.2" fill="none"/>`),
mk('spring_rainy', 'spring', 'back', 'spring_rain_cloud', 'Personal Rain Cloud', 'It follows you everywhere. It means well. It waters your plants.',
  `<g class="sway"><g fill="#b0bec5" stroke="#78909c" stroke-width="1.5">
   <circle cx="32" cy="74" r="12"/><circle cx="48" cy="64" r="15"/><circle cx="64" cy="74" r="12"/></g>
   <rect x="32" y="70" width="32" height="16" fill="#b0bec5"/><path d="M22 84 H74" stroke="#78909c" stroke-width="1.5"/>
   <path d="M34 92 l-2 8 M46 94 l-2 8 M58 92 l-2 8 M40 106 l-2 8 M52 106 l-2 8" stroke="#4fc3f7" stroke-width="2" stroke-linecap="round"/>
   ${C(42, 72, 1.6, '#37474f')}${C(54, 72, 1.6, '#37474f')}<path d="M45 78 q3 2 6 0" stroke="#37474f" stroke-width="1.2" fill="none"/></g>`),
mk('spring_rainy', 'spring', 'pet', 'spring_drizzle', 'Drizzle, the Little Rain Cloud', 'Cries when happy. Cries when sad. Your garden has never looked better.',
  `<path d="M-16 -22 A22 22 0 0 1 20 -22" stroke="#ef5350" stroke-width="2" fill="none" opacity=".8"/>
   <path d="M-13 -22 A19 19 0 0 1 17 -22" stroke="#ffeb3b" stroke-width="2" fill="none" opacity=".8"/>
   <path d="M-10 -22 A16 16 0 0 1 14 -22" stroke="#66bb6a" stroke-width="2" fill="none" opacity=".8"/>
   <g fill="#eceff1" stroke="#90a4ae" stroke-width="1.4"><circle cx="-12" cy="-30" r="10"/><circle cx="3" cy="-37" r="13"/><circle cx="17" cy="-30" r="10"/></g>
   <rect x="-12" y="-34" width="29" height="14" fill="#eceff1"/><path d="M-21 -20 H26" stroke="#90a4ae" stroke-width="1.4"/>
   ${C(-3, -30, 2, '#37474f')}${C(9, -30, 2, '#37474f')}<path d="M0 -25 q3 2.5 6 0" stroke="#37474f" stroke-width="1.2" fill="none"/>
   ${C(-7, -26, 2, '#f48fb1', 'opacity=".6"')}${C(14, -26, 2, '#f48fb1', 'opacity=".6"')}
   <path d="M-8 -16 l-1 6 M4 -15 l-1 6 M14 -16 l-1 6" stroke="#4fc3f7" stroke-width="2" stroke-linecap="round"/>`),

/* --- Egg Hunt --- */
mk('spring_egghunt', 'spring', 'head', 'spring_bunny_ears', 'Bunny Ear Headband', 'Improves hearing by 0%. Improves vibes by 400%.',
  `<ellipse cx="84" cy="8" rx="8" ry="25" fill="#fafafa" stroke="#f48fb1" stroke-width="2" transform="rotate(-12 84 30)"/>
   <ellipse cx="84" cy="10" rx="4" ry="17" fill="#f8bbd0" transform="rotate(-12 84 30)"/>
   <ellipse cx="116" cy="8" rx="8" ry="25" fill="#fafafa" stroke="#f48fb1" stroke-width="2" transform="rotate(14 116 30)"/>
   <ellipse cx="116" cy="10" rx="4" ry="17" fill="#f8bbd0" transform="rotate(14 116 30)"/>
   <path d="M58 62 Q56 30 100 30 Q144 30 142 62" stroke="#f48fb1" stroke-width="5" fill="none"/>`),
mk('spring_egghunt', 'spring', 'body', 'spring_egg_vest', 'Pastel Egg-Dye Vest', 'Stained in every color of the egg rainbow. You regret nothing.',
  `${shirt('#fffde7', '#d7ccc8')}<path d="M64 112 L92 112 L96 176 L62 176Z" fill="#b39ddb" stroke="#7e57c2" stroke-width="1.5"/>
   <path d="M136 112 L108 112 L104 176 L138 176Z" fill="#b39ddb" stroke="#7e57c2" stroke-width="1.5"/>
   <path d="M64 136 l6 -4 l6 4 l6 -4 l6 4 l6 -4 M104 136 l6 -4 l6 4 l6 -4 l6 4 l6 -4" stroke="#fff59d" stroke-width="2.4" fill="none"/>
   <path d="M63 156 l6 -4 l6 4 l6 -4 l6 4 l6 -4 M105 156 l6 -4 l6 4 l6 -4 l6 4 l6 -4" stroke="#a5d6a7" stroke-width="2.4" fill="none"/>
   ${C(76, 122, 3, '#f48fb1')}${C(124, 146, 3.4, '#81d4fa')}${C(80, 168, 2.6, '#ffcc80')}`),
mk('spring_egghunt', 'spring', 'weapon', 'spring_carrot_blade', 'Carrot Cutlass', 'Crunchy. Nutritious. Surprisingly sharp. Rabbits bow before you.',
  `<rect x="-2.5" y="-2" width="5" height="20" rx="2" fill="#7cb342" stroke="#33691e" stroke-width="1"/>
   <path d="M0 -4 Q-14 -8 -16 -16 M0 -4 Q14 -8 16 -16 M0 -4 Q-6 -12 -6 -18 M0 -4 Q6 -12 6 -18" stroke="#43a047" stroke-width="3" fill="none" stroke-linecap="round"/>
   <path d="M-7 -8 Q-6 -50 0 -90 Q6 -50 7 -8Z" fill="#fb8c00" stroke="#e65100" stroke-width="1.5"/>
   <path d="M-5 -24 h4 M2 -36 h3 M-4 -48 h4 M1 -60 h3 M-2 -72 h3" stroke="#e65100" stroke-width="1.2"/>`),
mk('spring_egghunt', 'spring', 'offhand', 'spring_egg_basket', 'Basket of Suspiciously Many Eggs', 'You found 47 eggs. Only 12 were hidden. Nobody can explain the rest.',
  `<path d="M-15 -16 Q0 -40 15 -16" stroke="#8d6e63" stroke-width="3" fill="none"/>
   <ellipse cx="-8" cy="-20" rx="5" ry="6.5" fill="#f48fb1"/><ellipse cx="1" cy="-23" rx="5" ry="6.5" fill="#81d4fa"/><ellipse cx="9" cy="-20" rx="5" ry="6.5" fill="#fff59d"/>
   <path d="M-12 -21 h8 M-3 -24 h8 M5 -19 h8" stroke="#fff" stroke-width="1.2"/>
   <path d="M-17 -17 H17 L12 1 H-12Z" fill="#a1887f" stroke="#6d4c41" stroke-width="1.5"/>
   <path d="M-15 -11 H15 M-13 -5 H13 M-8 -17 L-6 1 M0 -17 V1 M8 -17 L6 1" stroke="#6d4c41" stroke-width="1" opacity=".7"/>
   <path d="M-17 -17 l3 -4 l2 4 l3 -4 l2 4 M8 -17 l3 -4 l2 4 l3 -4" stroke="#66bb6a" stroke-width="1.6" fill="none"/>`),
mk('spring_egghunt', 'spring', 'back', 'spring_egg_pack', 'Giant Egg Backpack', 'Whatever is inside keeps knocking. Best not to open it yet.',
  `<g class="sway"><ellipse cx="100" cy="142" rx="46" ry="58" fill="#ce93d8" stroke="#8e24aa" stroke-width="2"/>
   <path d="M55 126 l9 -8 l9 8 l9 -8 l9 8 l9 -8 l9 8 l9 -8 l9 8 l9 -8 l9 8" stroke="#fff59d" stroke-width="4" fill="none"/>
   <path d="M56 158 H144" stroke="#81d4fa" stroke-width="6"/>
   ${C(70, 100, 3, '#fff')}${C(130, 102, 3, '#fff')}${C(62, 180, 3, '#fff')}${C(138, 178, 3, '#fff')}</g>`),
mk('spring_egghunt', 'spring', 'pet', 'spring_chick', 'Peep, the Fluffiest Chick', 'Still wearing half its eggshell. Refuses to take it off. It is a lifestyle.',
  `<path d="M-6 -2 l-2 3 M-6 -2 l1 3 M4 -2 l-2 3 M4 -2 l1 3" stroke="#ff9800" stroke-width="1.6" stroke-linecap="round"/>
   <path d="M-6 -4 V-2 M4 -4 V-2" stroke="#ff9800" stroke-width="2"/>
   <circle cx="0" cy="-17" r="14" fill="#ffeb3b" stroke="#f9a825" stroke-width="1.5"/>
   <path d="M2 -16 Q12 -14 10 -6 Q4 -8 2 -16Z" fill="#fdd835" stroke="#f9a825" stroke-width="1"/>
   <path d="M-13 -18 L-21 -16 L-13 -14Z" fill="#ff9800"/>${C(-7, -20, 1.8, '#212121')}${C(-6, -15, 2.2, '#f48fb1', 'opacity=".6"')}
   <path d="M-12 -26 L-9 -32 L-5 -27 L-1 -33 L3 -27 L7 -33 L10 -27 L13 -30 L13 -24 Q0 -20 -13 -24Z" fill="#fafafa" stroke="#bdbdbd" stroke-width="1"/>
   <path d="M-2 -33 q2 -5 4 0" stroke="#f9a825" stroke-width="1.4" fill="none"/>`),

/* --- Honey Meadow --- */
mk('spring_honey', 'spring', 'head', 'spring_bee_antennae', 'Bumble Antennae Headband', 'Receives signals from flowers. Mostly they just say "hello".',
  `<path d="M86 34 Q80 18 72 8 M114 34 Q120 18 128 8" stroke="#212121" stroke-width="2.4" fill="none" stroke-linecap="round"/>
   ${C(71, 7, 5, '#ffca28', 'stroke="#212121" stroke-width="1.5"')}${C(129, 7, 5, '#ffca28', 'stroke="#212121" stroke-width="1.5"')}
   <path d="M58 62 Q56 30 100 30 Q144 30 142 62" stroke="#212121" stroke-width="5" fill="none"/>
   <path d="M58 62 Q56 30 100 30 Q144 30 142 62" stroke="#ffca28" stroke-width="5" stroke-dasharray="6 6" fill="none"/>`),
mk('spring_honey', 'spring', 'body', 'spring_bee_sweater', 'Bumblebee Sweater', 'Stripes: horizontal. Aerodynamics: questionable. Cuteness: confirmed.',
  `${shirt('#ffca28', '#f57f17')}
   <path d="M63.5 124 H136.5 L136.8 134 H63.2Z M62.8 146 H137.2 L137.5 156 H62.5Z M62.2 166 H137.8 L138 176 H62Z" fill="#212121"/>
   <path d="M90 112 Q100 120 110 112" stroke="#212121" stroke-width="4" fill="none"/>
   <path d="M96 138 q-4 -4 0 -6 q2 0 4 2 q2 -2 4 -2 q4 2 0 6 l-4 4Z" fill="#e53935"/>`),
mk('spring_honey', 'spring', 'weapon', 'spring_honey_dipper', 'Honey Dipper Scepter', 'Drips liquid gold. Attracts bees, bears, and one very determined toddler.',
  `<rect x="-2.5" y="-70" width="5" height="88" rx="2" fill="#bc8a5f" stroke="#8d6e63" stroke-width="1"/>
   <ellipse cx="0" cy="-82" rx="9" ry="14" fill="#ffb300" stroke="#8d6e63" stroke-width="1.5"/>
   <path d="M-8 -88 H8 M-9 -82 H9 M-8 -76 H8" stroke="#8d6e63" stroke-width="1.6"/>
   <path d="M-4 -70 q0 8 -2 12 q-2 4 1 6 q3 -2 1 -6 M4 -70 q1 5 0 8" stroke="#ffb300" stroke-width="3" fill="none" stroke-linecap="round"/>
   <g transform="translate(14 -96)"><ellipse rx="5" ry="3.6" fill="#ffca28" stroke="#212121"/><path d="M-1 -3.5 V3.5 M2 -3 V3" stroke="#212121" stroke-width="1.4"/>
   <ellipse cx="-1" cy="-5" rx="3" ry="2" fill="#e3f2fd" opacity=".8"/></g>`),
mk('spring_honey', 'spring', 'offhand', 'spring_honey_pot', 'Pot of Very Sticky Honey', 'Once you pick it up, you cannot put it down. Literally. It is very sticky.',
  `<ellipse cx="0" cy="-13" rx="14" ry="13" fill="#d4a056" stroke="#8d6e63" stroke-width="1.5"/>
   <rect x="-10" y="-29" width="20" height="6" rx="2" fill="#c49048" stroke="#8d6e63" stroke-width="1.2"/>
   <path d="M-11 -29 Q-14 -36 -4 -35 Q0 -40 4 -35 Q14 -36 11 -29Z" fill="#e53935" stroke="#b71c1c" stroke-width="1"/>
   <path d="M-9 -23 q0 6 -2 8 q2 2 3 -2 M3 -23 q0 4 1 6" stroke="#ffb300" stroke-width="3" fill="none" stroke-linecap="round"/>
   <text x="0" y="-8" font-size="6" text-anchor="middle" fill="#5d4037" font-family="Georgia,serif" font-weight="bold">HONEY</text>`),
mk('spring_honey', 'spring', 'back', 'spring_bee_wings', 'Bee Wings', 'Technically too small to fly. Nobody told them. They fly anyway.',
  `<g class="sway" opacity=".85">
   <ellipse cx="56" cy="102" rx="30" ry="14" fill="#e3f2fd" stroke="#90caf9" stroke-width="1.5" transform="rotate(-28 56 102)"/>
   <ellipse cx="60" cy="128" rx="20" ry="10" fill="#e3f2fd" stroke="#90caf9" stroke-width="1.5" transform="rotate(18 60 128)"/>
   <ellipse cx="144" cy="102" rx="30" ry="14" fill="#e3f2fd" stroke="#90caf9" stroke-width="1.5" transform="rotate(28 144 102)"/>
   <ellipse cx="140" cy="128" rx="20" ry="10" fill="#e3f2fd" stroke="#90caf9" stroke-width="1.5" transform="rotate(-18 140 128)"/>
   <path d="M40 96 Q56 100 72 106 M128 106 Q144 100 160 96" stroke="#90caf9" stroke-width="1" fill="none"/></g>`),
mk('spring_honey', 'spring', 'pet', 'spring_bumblebee', 'Buzzby, the Bumblebee', 'Works very hard. Naps in flowers. Has achieved the perfect work-life balance.',
  `<path d="M-30 -8 q6 -4 10 0 q6 4 10 0 q6 -4 10 0" stroke="#ffeb3b" stroke-width="1.4" stroke-dasharray="2 3" fill="none" opacity=".7"/>
   <ellipse cx="-2" cy="-44" rx="8" ry="11" fill="#e3f2fd" stroke="#90caf9" stroke-width="1.2" opacity=".85" transform="rotate(-20 -2 -44)"/>
   <ellipse cx="8" cy="-44" rx="7" ry="10" fill="#e3f2fd" stroke="#90caf9" stroke-width="1.2" opacity=".85" transform="rotate(20 8 -44)"/>
   <ellipse cx="2" cy="-27" rx="15" ry="11" fill="#ffca28" stroke="#212121" stroke-width="1.5"/>
   <path d="M2 -38 Q-1 -27 2 -16 M10 -36 Q8 -27 10 -18" stroke="#212121" stroke-width="3.4" fill="none"/>
   <path d="M17 -27 L23 -27" stroke="#212121" stroke-width="2" stroke-linecap="round"/>
   <path d="M-8 -35 Q-12 -44 -16 -46 M-4 -36 Q-4 -46 -8 -50" stroke="#212121" stroke-width="1.2" fill="none"/>
   ${C(-16, -46, 1.6, '#212121')}${C(-8, -50, 1.6, '#212121')}
   ${C(-7, -29, 2, '#212121')}${C(-7.6, -29.6, .7, '#fff')}<path d="M-10 -23 q3 2 5 0" stroke="#212121" stroke-width="1.1" fill="none"/>
   ${C(-3, -24, 2, '#f48fb1', 'opacity=".6"')}`),

/* ======================= SUMMER ======================= */
/* --- Campfire --- */
mk('summer_camp', 'summer', 'head', 'summer_camp_cap', 'Camp Counselor Cap', 'Comes with a whistle you will never use and a song you cannot stop singing.',
  `<path d="M68 50 Q68 22 100 22 Q132 22 132 50Z" fill="#2e7d32" stroke="#1b5e20" stroke-width="2"/>
   <path d="M70 50 Q100 64 130 50 Q100 56 70 50Z" fill="#1b5e20"/>
   <path d="M100 30 L92 44 H108Z" fill="#fff59d"/><path d="M100 24 V26" stroke="#1b5e20" stroke-width="3"/>
   ${C(100, 23, 3, '#1b5e20')}`),
mk('summer_camp', 'summer', 'body', 'summer_flannel', 'Flannel Shirt of Outdoorsiness', 'Smells like campfire. Will always smell like campfire. Forever.',
  `${shirt('#c62828', '#7f0000')}
   <g stroke="#7f0000" stroke-width="3" opacity=".7"><path d="M76 112 V176 M92 112 V176 M108 112 V176 M124 112 V176"/><path d="M64 126 H136 M63 142 H137 M62 158 H138"/></g>
   <g stroke="#212121" stroke-width="1" opacity=".5"><path d="M84 112 V176 M116 112 V176 M63 150 H137"/></g>
   <path d="M86 112 L100 126 L114 112" fill="#8e0000"/><path d="M100 126 V176" stroke="#212121" stroke-width="1.2"/>
   <rect x="108" y="130" width="16" height="12" fill="none" stroke="#212121" stroke-width="1.2"/>`),
mk('summer_camp', 'summer', 'weapon', 'summer_roasting_stick', 'Marshmallow Roasting Stick', 'One marshmallow golden brown. One on fire. This is the way.',
  `<path d="M0 18 L2 -78" stroke="#8d6e63" stroke-width="3.4" stroke-linecap="round"/>
   <path d="M2 -76 L-2 -98 M2 -76 L10 -96" stroke="#757575" stroke-width="1.8" stroke-linecap="round"/>
   <rect x="-7" y="-106" width="10" height="11" rx="3" fill="#ffcc80" stroke="#d7a86e" stroke-width="1"/>
   <rect x="5" y="-104" width="10" height="11" rx="3" fill="#5d4037" stroke="#3e2723" stroke-width="1"/>
   <g class="flicker"><path d="M10 -104 Q4 -112 8 -118 Q10 -112 13 -116 Q18 -110 12 -104Z" fill="#ff9800"/><path d="M10 -105 Q8 -109 10 -112 Q12 -108 12 -105Z" fill="#ffeb3b"/></g>`),
mk('summer_camp', 'summer', 'offhand', 'summer_smore', "The Perfect S'more", 'Graham, chocolate, marshmallow. Three ingredients. Infinite happiness.',
  `<rect x="-14" y="-8" width="28" height="7" rx="1.5" fill="#d7a86e" stroke="#a1887f" stroke-width="1"/>
   <rect x="-12" y="-13" width="24" height="5" fill="#5d4037"/>
   <path d="M-15 -21 H15 Q17 -13 12 -13 Q10 -10 6 -13 H-6 Q-10 -9 -12 -13 Q-17 -13 -15 -21Z" fill="#fffaf0" stroke="#e0d6c8" stroke-width="1"/>
   <rect x="-14" y="-28" width="28" height="7" rx="1.5" fill="#d7a86e" stroke="#a1887f" stroke-width="1"/>
   <path d="M-10 -25 h.1 M-4 -25 h.1 M2 -25 h.1 M8 -25 h.1 M-10 -4 h.1 M-4 -4 h.1 M2 -4 h.1 M8 -4 h.1" stroke="#a1887f" stroke-width="2" stroke-linecap="round"/>`),
mk('summer_camp', 'summer', 'back', 'summer_bedroll', 'Rolled Sleeping Bag', 'Rated for temperatures down to "slightly chilly". Sleep on a rock tonight in style.',
  `<rect x="46" y="98" width="108" height="24" rx="12" fill="#1565c0" stroke="#0d47a1" stroke-width="2"/>
   <path d="M62 98 V122 M138 98 V122" stroke="#5d4037" stroke-width="4"/>
   ${[52, 148].map((x) => `<circle cx="${x}" cy="110" r="11" fill="#1976d2" stroke="#0d47a1" stroke-width="1.5"/>
   <path d="M${x} 110 m-2 0 a2 2 0 1 1 4 0 a4 4 0 1 1 -8 0 a6 6 0 1 1 12 0 a8 8 0 1 1 -16 0" stroke="#e53935" stroke-width="1.3" fill="none"/>`).join('')}`),
mk('summer_camp', 'summer', 'pet', 'summer_raccoon', 'Rummage, the Raccoon', 'Stole your snacks. Left a thank-you note. Stole the pen, too.',
  `<path d="M16 -10 Q30 -14 30 -30 Q28 -40 22 -38" stroke="#9e9e9e" stroke-width="8" fill="none" stroke-linecap="round"/>
   <path d="M18 -12 l4 5 M25 -16 l6 2 M29 -25 l6 -1 M26 -34 l5 -4" stroke="#424242" stroke-width="3"/>
   <ellipse cx="4" cy="-13" rx="16" ry="11" fill="#9e9e9e" stroke="#616161" stroke-width="1.4"/>
   <path d="M-6 -4 V0 M0 -3 V0 M8 -3 V0 M14 -4 V0" stroke="#424242" stroke-width="3.4" stroke-linecap="round"/>
   <path d="M-24 -30 L-24 -40 L-18 -33Z M-10 -32 L-8 -42 L-4 -33Z" fill="#757575" stroke="#616161"/>
   <circle cx="-15" cy="-24" r="10" fill="#9e9e9e" stroke="#616161" stroke-width="1.4"/>
   <path d="M-25 -26 Q-15 -20 -5 -26 L-5 -22 Q-15 -16 -25 -22Z" fill="#212121"/>
   ${C(-19, -24, 1.6, '#fff')}${C(-11, -24, 1.6, '#fff')}
   <ellipse cx="-22" cy="-18" rx="5" ry="3.4" fill="#eeeeee"/>${C(-26, -18, 1.6, '#212121')}`),

/* --- Surf Shack --- */
mk('summer_surf', 'summer', 'head', 'summer_visor', 'Sun Visor of Radness', 'Keeps the sun out of your eyes and the haters out of your life.',
  `<path d="M58 52 Q100 36 142 52" stroke="#00bcd4" stroke-width="7" fill="none"/>
   <path d="M66 52 Q100 68 134 52 Q100 58 66 52Z" fill="#26c6da" stroke="#00838f" stroke-width="1.5"/>
   <path d="M64 48 Q100 36 136 48" stroke="#b2ebf2" stroke-width="1.5" fill="none"/>
   <g transform="translate(134 46)">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * 4).toFixed(1)}" cy="${(Math.sin(a * Math.PI / 180) * 4).toFixed(1)}" r="3.6" fill="#ff4081"/>`).join('')}${C(0, 0, 2, '#ffeb3b')}</g>`),
mk('summer_surf', 'summer', 'body', 'summer_wetsuit', 'Shortie Wetsuit', 'Makes you 20% more aquatic. Takes 45 minutes to put on.',
  `${shirt('#263238', '#000')}<path d="M64 112 L80 112 L72 176 L62 176Z M136 112 L120 112 L128 176 L138 176Z" fill="#00acc1"/>
   <path d="M100 112 V160" stroke="#90a4ae" stroke-width="2" stroke-dasharray="2 2"/>${C(100, 114, 2.4, '#b0bec5')}
   <path d="M84 150 q6 -8 12 0 q6 8 12 0" stroke="#26c6da" stroke-width="3" fill="none"/>`),
mk('summer_surf', 'summer', 'weapon', 'summer_pool_noodle', 'Pool Noodle Lance', 'Deals 0 damage. Deals maximum emotional damage. Bonk.',
  `<path d="M0 18 Q6 -40 2 -100" stroke="#ff4081" stroke-width="11" fill="none" stroke-linecap="round"/>
   <path d="M-4 10 h8 M-3 -10 h8 M-1 -30 h9 M0 -50 h9 M0 -70 h8 M0 -88 h7" stroke="#f50057" stroke-width="1.4" opacity=".6"/>
   <ellipse cx="2" cy="-100" rx="3" ry="1.6" fill="#880e4f"/>
   <path d="M-2 0 Q2 -40 0 -92" stroke="#ff80ab" stroke-width="2" fill="none" opacity=".7"/>`),
mk('summer_surf', 'summer', 'offhand', 'summer_coconut', 'Coconut Drink with Tiny Umbrella', 'The tiny umbrella is load-bearing. Do not remove the tiny umbrella.',
  `<path d="M4 -26 L12 -44" stroke="#ff4081" stroke-width="2"/>
   <path d="M-4 -30 L0 -50" stroke="#8d6e63" stroke-width="1.2"/><path d="M-12 -46 Q0 -58 12 -46 Q6 -48 0 -46 Q-6 -48 -12 -46Z" fill="#ffca28" stroke="#f9a825" stroke-width="1"/>
   <path d="M-14 -24 A14 14 0 0 0 14 -24Z" fill="#795548" stroke="#4e342e" stroke-width="1.5"/>
   <ellipse cx="0" cy="-24" rx="14" ry="3.6" fill="#fafafa" stroke="#4e342e" stroke-width="1.2"/>
   <path d="M-10 -18 l2 2 M-4 -14 l2 2 M4 -16 l2 2 M8 -12 l2 2" stroke="#4e342e" stroke-width="1"/>
   <path d="M-6 -26 l2 -3" stroke="#66bb6a" stroke-width="2"/>`),
mk('summer_surf', 'summer', 'back', 'summer_surfboard', 'Surfboard of Gnarly Vibes', 'You do not know how to surf. The board does. Trust the board.',
  `<g class="sway"><ellipse cx="58" cy="126" rx="13" ry="66" fill="#4dd0e1" stroke="#00838f" stroke-width="2" transform="rotate(-16 58 126)"/>
   <path d="M76 66 L40 186" stroke="#ff7043" stroke-width="5"/><path d="M74 66 L38 186" stroke="#fff" stroke-width="1.6"/>
   <path d="M44 172 l-10 8 l8 2Z" fill="#00838f"/>${hibiscusBack(60, 110)}</g>`),
mk('summer_surf', 'summer', 'pet', 'summer_goldfish', 'Finn, the Goldfish in a Bowl', 'Has a three-second memory. Is delighted to meet you every three seconds.',
  `<circle cx="0" cy="-20" r="19" fill="#b3e5fc" opacity=".55" stroke="#81d4fa" stroke-width="1.5"/>
   <path d="M-17 -12 A19 19 0 0 0 17 -12Z" fill="#4fc3f7" opacity=".35"/>
   <path d="M-12 -4 Q0 0 12 -4" stroke="#a1887f" stroke-width="3" fill="none"/>
   <ellipse cx="-2" cy="-19" rx="8" ry="6" fill="#ff9800" stroke="#e65100" stroke-width="1"/>
   <path d="M6 -19 L14 -25 L13 -13Z" fill="#ffb74d" stroke="#e65100" stroke-width="1"/>
   ${C(-6, -20, 1.4, '#212121')}<path d="M-10 -17 q1.5 1 3 0" stroke="#e65100" stroke-width="1" fill="none"/>
   <circle cx="-10" cy="-30" r="1.6" fill="none" stroke="#fff" stroke-width=".8"/><circle cx="-7" cy="-34" r="1.1" fill="none" stroke="#fff" stroke-width=".8"/>
   <ellipse cx="0" cy="-38" rx="11" ry="2.4" fill="none" stroke="#81d4fa" stroke-width="1.5"/>
   <path d="M-12 -28 Q-14 -20 -10 -12" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>`),

/* --- Firefly Night --- */
mk('summer_fireflies', 'summer', 'head', 'summer_glow_crown', 'Glow-Stick Crown', 'Visible from across the festival. Your friends will never lose you again.',
  `<g fill="none" stroke-linecap="round">
   <path d="M66 50 Q62 30 74 20 M86 38 Q82 18 92 8 M114 38 Q118 18 108 8 M134 50 Q138 30 126 20 M100 36 V4" stroke-width="10" stroke="#fff" opacity=".15"/>
   <path d="M66 50 Q62 30 74 20" stroke="#76ff03" stroke-width="4"/><path d="M86 38 Q82 18 92 8" stroke="#ff4081" stroke-width="4"/>
   <path d="M100 36 V4" stroke="#ffea00" stroke-width="4"/><path d="M114 38 Q118 18 108 8" stroke="#00e5ff" stroke-width="4"/>
   <path d="M134 50 Q138 30 126 20" stroke="#d500f9" stroke-width="4"/>
   <path d="M60 52 Q100 38 140 52" stroke="#76ff03" stroke-width="4"/></g>`),
mk('summer_fireflies', 'summer', 'body', 'summer_stargazer_hoodie', 'Stargazer Hoodie', 'Covered in constellations. Two of them are made up. Nobody has noticed.',
  `${shirt('#283593', '#1a237e')}<path d="M84 112 Q100 124 116 112" stroke="#3949ab" stroke-width="6" fill="none"/>
   <path d="M94 116 V132 M106 116 V132" stroke="#e8eaf6" stroke-width="1.5"/>${C(94, 133, 1.6, '#e8eaf6')}${C(106, 133, 1.6, '#e8eaf6')}
   <path d="M80 148 H120 L116 172 H84Z" fill="#303f9f" stroke="#1a237e" stroke-width="1.5"/>
   <path d="M72 124 L80 134 L74 142 M120 124 L128 130 L124 140 L130 146" stroke="#fff" stroke-width=".8" opacity=".6" fill="none"/>
   ${[[72, 124], [80, 134], [74, 142], [120, 124], [128, 130], [124, 140], [130, 146]].map(([x, y]) => C(x, y, 1.5, '#fff59d')).join('')}`),
mk('summer_fireflies', 'summer', 'weapon', 'summer_sparkler', 'Everlasting Sparkler', 'Write your name in the air. Then write your to-do list. Then do it.',
  `<path d="M0 18 V-66" stroke="#9e9e9e" stroke-width="2.4" stroke-linecap="round"/>
   <path d="M0 -50 V-68" stroke="#616161" stroke-width="4.4" stroke-linecap="round"/>
   <g class="flicker">${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a, i) => {
     const r = i % 2 ? 11 : 16; const x = (Math.cos(a * Math.PI / 180) * r).toFixed(1), y = (-72 + Math.sin(a * Math.PI / 180) * r).toFixed(1);
     return `<path d="M0 -72 L${x} ${y}" stroke="${i % 3 ? '#ffd54f' : '#fff'}" stroke-width="1.5" stroke-linecap="round"/>`; }).join('')}
   ${C(0, -72, 4, '#fff8e1')}</g>`),
mk('summer_fireflies', 'summer', 'offhand', 'summer_firefly_jar', 'Jar of Friendly Fireflies', 'They are just visiting. The lid has holes. They leave whenever they like. They never leave.',
  `<rect x="-11" y="-30" width="22" height="30" rx="4" fill="#e1f5fe" opacity=".35" stroke="#90a4ae" stroke-width="1.5"/>
   <rect x="-12" y="-35" width="24" height="6" rx="1.5" fill="#bdbdbd" stroke="#757575" stroke-width="1"/>
   <path d="M-6 -32 h.1 M0 -32 h.1 M6 -32 h.1" stroke="#424242" stroke-width="1.6" stroke-linecap="round"/>
   <g class="flicker">${[[-4, -20], [5, -14], [-2, -8], [4, -24]].map(([x, y]) => `${C(x, y, 4, '#eeff41', 'opacity=".25"')}${C(x, y, 1.8, '#eeff41')}`).join('')}</g>`),
mk('summer_fireflies', 'summer', 'back', 'summer_lantern_garland', 'Paper Lantern Garland', 'A party follows you wherever you go. It is very tiring, honestly.',
  `<g class="sway"><path d="M72 114 Q30 96 26 136 Q24 166 40 196 M128 114 Q170 96 174 136 Q176 166 160 196" stroke="#5d4037" stroke-width="1.2" fill="none"/>
   ${[[44, 104, '#ff7043'], [27, 132, '#ffca28'], [30, 164, '#ec407a'], [156, 104, '#26c6da'], [173, 132, '#9ccc65'], [170, 164, '#ab47bc']].map(([x, y, c]) =>
     `<path d="M${x} ${y} v3" stroke="#5d4037" stroke-width="1"/><ellipse cx="${x}" cy="${y + 11}" rx="8" ry="9" fill="${c}" stroke="#5d4037" stroke-width="1"/>
      <path d="M${x - 7} ${y + 7} H${x + 7} M${x - 7} ${y + 15} H${x + 7}" stroke="#5d4037" stroke-width=".6" opacity=".6"/>`).join('')}</g>`),
mk('summer_fireflies', 'summer', 'pet', 'summer_firefly', 'Glimmer, the Firefly', 'Lights up when excited. Is always excited. Works great as a night light.',
  `<circle cx="14" cy="-30" r="11" fill="#eeff41" opacity=".18"/>
   <ellipse cx="0" cy="-40" rx="7" ry="10" fill="#e3f2fd" stroke="#90caf9" stroke-width="1" opacity=".8" transform="rotate(-25 0 -40)"/>
   <ellipse cx="8" cy="-40" rx="6" ry="9" fill="#e3f2fd" stroke="#90caf9" stroke-width="1" opacity=".8" transform="rotate(25 8 -40)"/>
   <ellipse cx="3" cy="-30" rx="9" ry="6.5" fill="#5d4037" stroke="#3e2723" stroke-width="1"/>
   <g class="flicker">${C(14, -29, 6.5, '#eeff41', 'stroke="#c6ff00" stroke-width="1"')}</g>
   <circle cx="-8" cy="-31" r="6" fill="#ffab91" stroke="#5d4037" stroke-width="1"/>
   <path d="M-11 -36 Q-15 -44 -19 -45 M-7 -37 Q-8 -45 -11 -48" stroke="#5d4037" stroke-width="1" fill="none"/>
   ${C(-10, -32, 1.5, '#212121')}<path d="M-13 -28 q2 1.6 4 0" stroke="#5d4037" stroke-width="1" fill="none"/>
   ${[[-22, -20], [-30, -14], [-36, -6]].map(([x, y], i) => C(x, y, 1.6 - i * .3, '#eeff41', 'opacity=".6"')).join('')}`),

/* ======================= HALLOWEEN ======================= */
/* --- Witching Hour --- */
mk('halloween_witch', 'halloween', 'head', 'halloween_witch_hat', 'Crooked Witch Hat', 'The bend at the top is where all the wisdom leaked out.',
  `<ellipse cx="100" cy="50" rx="56" ry="9" fill="#212121" stroke="#000" stroke-width="1.5"/>
   <path d="M74 48 Q82 20 94 8 Q104 0 122 -4 Q112 6 110 14 Q114 30 126 48Z" fill="#311b92" stroke="#1a0033" stroke-width="2"/>
   <path d="M76 40 Q100 46 124 40 L125 46 Q100 52 75 46Z" fill="#7e57c2"/>
   <rect x="94" y="39" width="12" height="9" fill="none" stroke="#ffd54f" stroke-width="2"/>
   ${star(120, -5, 3, '#ffd54f')}`),
mk('halloween_witch', 'halloween', 'body', 'halloween_witch_robe', "Witch's Patchwork Robe", 'Every patch is from a different spell that went wrong. It is a long robe.',
  `${shirt('#4a148c', '#1a0033')}
   <rect x="70" y="120" width="14" height="12" fill="#2e7d32" stroke="#1a0033" stroke-width="1" stroke-dasharray="2 1.5" transform="rotate(-6 77 126)"/>
   <rect x="114" y="150" width="15" height="13" fill="#ef6c00" stroke="#1a0033" stroke-width="1" stroke-dasharray="2 1.5" transform="rotate(8 121 156)"/>
   ${star(120, 126, 5, '#ffd54f')}${star(78, 164, 3.4, '#ffd54f')}
   <path d="M63 146 Q100 154 137 146" stroke="#a1887f" stroke-width="3.4" fill="none"/>
   <path d="M98 150 l-4 12 M102 150 l4 12" stroke="#a1887f" stroke-width="2.4"/>`),
mk('halloween_witch', 'halloween', 'weapon', 'halloween_hex_wand', 'Hex Wand', 'Casts exactly one spell: turning chores into slightly smaller chores.',
  `<path d="M0 18 Q3 -20 -1 -40 Q-4 -58 3 -76" stroke="#3e2723" stroke-width="4.4" fill="none" stroke-linecap="round"/>
   <path d="M-2 -30 l-4 -3 M1 -54 l4 -3" stroke="#3e2723" stroke-width="2" stroke-linecap="round"/>
   <g class="flicker">${C(4, -82, 8, '#69f0ae', 'opacity=".25"')}${star(4, -82, 7, '#69f0ae')}${C(4, -82, 2.4, '#e8f5e9')}</g>
   ${star(16, -92, 2.4, '#b9f6ca')}${star(12, -68, 1.8, '#b9f6ca')}`),
mk('halloween_witch', 'halloween', 'offhand', 'halloween_cauldron', 'Pocket Cauldron', 'Brews one potion at a time. Today it is soup. It is always soup.',
  `<path d="M-10 0 l-3 4 M10 0 l3 4" stroke="#263238" stroke-width="2.4" stroke-linecap="round"/>
   <path d="M-17 -20 Q-19 0 0 2 Q19 0 17 -20Z" fill="#263238" stroke="#000" stroke-width="1.5"/>
   <ellipse cx="0" cy="-20" rx="18" ry="4.4" fill="#37474f" stroke="#000" stroke-width="1.2"/>
   <ellipse cx="0" cy="-20" rx="14" ry="2.8" fill="#76ff03"/>
   ${C(-5, -26, 3, '#b2ff59', 'opacity=".8"')}${C(4, -31, 2.2, '#b2ff59', 'opacity=".7"')}${C(8, -24, 1.8, '#b2ff59', 'opacity=".8"')}`),
mk('halloween_witch', 'halloween', 'back', 'halloween_moon_cloak', 'Crescent Moon Cloak', 'Woven from midnight itself. Dry-clean only. Midnight is very delicate.',
  cape('#1a237e', '#0d1442', `<path d="M92 150 A20 20 0 1 0 114 178 A15 15 0 1 1 92 150Z" fill="#fff59d"/>
   ${star(70, 136, 4, '#fff59d')}${star(130, 132, 3, '#fff59d')}${star(134, 190, 4, '#fff59d')}${star(66, 190, 3, '#fff59d')}`)),
mk('halloween_witch', 'halloween', 'pet', 'halloween_black_cat', 'Hex, the Black Cat', 'Crosses your path on purpose. It is not bad luck. It just wants attention.',
  `<path d="M14 -6 Q30 -8 28 -26 Q26 -36 32 -40" stroke="#212121" stroke-width="5" fill="none" stroke-linecap="round"/>
   <path d="M-10 -2 Q-14 -22 -2 -26 Q14 -28 16 -10 Q16 -2 10 0 H-8Z" fill="#212121"/>
   <path d="M-6 0 V-6 M2 0 V-6" stroke="#000" stroke-width="3" stroke-linecap="round"/>
   <path d="M-22 -34 L-20 -46 L-13 -38Z M-6 -38 L-2 -48 L2 -36Z" fill="#212121"/>
   <path d="M-19 -40 L-18 -44 L-15 -40Z M-3 -40 L-1 -44 L0 -39Z" fill="#f48fb1"/>
   <circle cx="-11" cy="-30" r="11" fill="#212121"/>
   <ellipse cx="-16" cy="-31" rx="2.4" ry="3" fill="#ffeb3b"/><ellipse cx="-7" cy="-31" rx="2.4" ry="3" fill="#ffeb3b"/>
   <path d="M-16 -32.6 V-29.4 M-7 -32.6 V-29.4" stroke="#212121" stroke-width="1.2"/>
   <path d="M-13 -25 l1.4 1.2 l1.4 -1.2" stroke="#f48fb1" stroke-width="1" fill="none"/>
   <path d="M-20 -20 Q-10 -16 -2 -20" stroke="#7e57c2" stroke-width="3" fill="none"/>${C(-11, -17, 2, '#ffd54f')}`),

/* --- Monster Lab --- */
mk('halloween_lab', 'halloween', 'head', 'halloween_mummy_wraps', 'Mummy Head Wraps', 'Very ancient. Very dusty. Smells faintly of old pharaoh.',
  `<g fill="#f5f0e1" stroke="#c8bfa8" stroke-width="1.2">
   <path d="M58 60 Q60 34 86 30 L140 44 L142 54 Q120 46 90 42 Q70 44 60 64Z"/>
   <path d="M62 44 Q80 26 110 28 Q134 32 142 48 L136 52 Q120 40 100 38 Q76 38 64 52Z"/>
   <path d="M72 32 Q100 20 128 32 L124 38 Q100 30 76 38Z"/></g>
   <path d="M140 52 Q150 60 148 74 L144 74 Q146 62 138 56Z" fill="#f5f0e1" stroke="#c8bfa8" stroke-width="1"/>`),
mk('halloween_lab', 'halloween', 'body', 'halloween_mummy_body', 'Mummy Bandage Wrap', 'Three thousand years old. Still more put-together than your laundry pile.',
  `${shirt('#eee7d5', '#c8bfa8')}
   <g stroke="#c8bfa8" stroke-width="1.6" fill="none"><path d="M64 122 L136 116 M63 136 L137 144 M63 152 L137 146 M62 166 L138 172"/>
   <path d="M70 112 L92 176 M112 112 L128 176"/></g>
   <path d="M130 170 Q140 184 134 196" stroke="#eee7d5" stroke-width="5" fill="none"/>`),
mk('halloween_lab', 'halloween', 'weapon', 'halloween_tesla_rod', 'Lightning Rod of Mad Science', 'IT IS ALIVE! ...It is a stick with a ball on it. But it is ALIVE!',
  `<path d="M0 18 V-68" stroke="#90a4ae" stroke-width="4.4" stroke-linecap="round"/>
   <path d="M-5 -20 L5 -24 L-5 -28 L5 -32 L-5 -36 L5 -40 L-5 -44 L5 -48 L-5 -52 L5 -56" stroke="#d84315" stroke-width="1.8" fill="none"/>
   <circle cx="0" cy="-78" r="9" fill="#cfd8dc" stroke="#607d8b" stroke-width="1.5"/><path d="M-4 -82 q3 -3 6 -2" stroke="#fff" stroke-width="2" fill="none"/>
   <g class="flicker"><path d="M8 -84 L16 -88 L12 -92 L22 -98 M-8 -84 L-12 -92 L-8 -94 L-14 -102 M0 -88 L2 -96 L-2 -98 L2 -108" stroke="#40c4ff" stroke-width="1.8" fill="none" stroke-linejoin="round"/></g>`),
mk('halloween_lab', 'halloween', 'offhand', 'halloween_eyeball_jar', 'Jar of Googly Eyeballs', 'They follow you around the room. All of them. At once.',
  `<rect x="-12" y="-30" width="24" height="30" rx="4" fill="#aed581" opacity=".55" stroke="#689f38" stroke-width="1.5"/>
   <rect x="-9" y="-36" width="18" height="7" rx="2" fill="#a1887f" stroke="#6d4c41" stroke-width="1"/>
   ${[[-5, -22, 1], [5, -17, -1], [-3, -9, 0], [5, -27, 1]].map(([x, y, d]) => `${C(x, y, 4.4, '#fafafa', 'stroke="#bdbdbd" stroke-width=".6"')}${C(x + d * 1.4, y, 2, '#1e88e5')}${C(x + d * 1.4, y, .9, '#000')}`).join('')}`),
mk('halloween_lab', 'halloween', 'back', 'halloween_coffin_pack', 'Coffin Backpack', 'Surprisingly roomy. Do not ask about the previous owner.',
  `<path d="M76 100 L124 100 L138 128 L126 214 L74 214 L62 128Z" fill="#5d4037" stroke="#3e2723" stroke-width="2"/>
   <path d="M80 106 L120 106 L131 129 L121 208 L79 208 L69 129Z" fill="none" stroke="#8d6e63" stroke-width="1.2"/>
   <rect x="88" y="176" width="24" height="12" rx="2" fill="#bcaaa4"/>
   <text x="100" y="185.5" font-size="8.5" text-anchor="middle" fill="#3e2723" font-family="Georgia,serif" font-weight="bold">R.I.P.</text>`),
mk('halloween_lab', 'halloween', 'pet', 'halloween_stitch_pup', 'Stitches, the Patchwork Pup', 'Built from the best parts of nine good dogs. Ten times the tail wags.',
  `<path d="M16 -18 Q26 -24 24 -34" stroke="#9ccc65" stroke-width="4" fill="none" stroke-linecap="round"/>
   <ellipse cx="4" cy="-14" rx="16" ry="10" fill="#9ccc65" stroke="#558b2f" stroke-width="1.4"/>
   <path d="M4 -22 V-6 M8 -20 l-3 2 M8 -16 l-3 2 M8 -12 l-3 2" stroke="#33691e" stroke-width="1"/>
   <path d="M-6 -6 V0 M2 -5 V0 M10 -5 V0 M16 -6 V0" stroke="#558b2f" stroke-width="3.4" stroke-linecap="round"/>
   <rect x="-10" y="-22" width="3" height="4" fill="#9e9e9e"/><rect x="-24" y="-22" width="3" height="4" fill="#9e9e9e"/>
   <circle cx="-15" cy="-28" r="10" fill="#aed581" stroke="#558b2f" stroke-width="1.4"/>
   <path d="M-10 -36 Q-2 -34 -4 -24 Q-8 -28 -10 -36Z" fill="#8bc34a" stroke="#558b2f" stroke-width="1"/>
   <path d="M-20 -34 l8 2 M-18 -36 v4 M-15 -35 v4" stroke="#33691e" stroke-width="1"/>
   ${C(-19, -29, 1.8, '#212121')}${C(-12, -29, 1.8, '#212121')}<ellipse cx="-22" cy="-24" rx="3" ry="2.2" fill="#33691e"/>
   <path d="M-18 -21 q1 4 3 4 q2 0 1 -4" fill="#ef5350"/>`),

/* --- Vampire Soirée --- */
mk('halloween_vampire', 'halloween', 'head', 'halloween_opera_hat', "The Count's Opera Hat", 'Very tall. Very dramatic. Tips itself at people automatically.',
  `<g transform="rotate(-8 100 48)"><ellipse cx="100" cy="48" rx="34" ry="6" fill="#212121"/>
   <path d="M80 48 L82 6 Q100 2 118 6 L120 48Z" fill="#212121" stroke="#000" stroke-width="1.5"/>
   <rect x="80.6" y="36" width="38.8" height="7" fill="#b71c1c"/>
   <path d="M92 38 q4 -4 8 0 q4 -4 8 0 l-3 3 l-5 -1 l-5 1Z" fill="#000"/>
   <path d="M86 10 Q86 30 88 44" stroke="#424242" stroke-width="2" fill="none"/></g>`),
mk('halloween_vampire', 'halloween', 'body', 'halloween_vampire_vest', 'Velvet Vampire Vest', 'Centuries old, perfectly pressed. Has never once seen a sunrise.',
  `${shirt('#fafafa', '#bdbdbd')}
   <path d="M64 112 L90 112 L96 176 L62 176Z M136 112 L110 112 L104 176 L138 176Z" fill="#880e4f" stroke="#4a0026" stroke-width="1.5"/>
   <path d="M92 116 Q100 122 108 116 Q110 128 100 132 Q90 128 92 116Z M94 130 Q100 142 106 130 Q106 142 100 146 Q94 142 94 130Z" fill="#fff" stroke="#bdbdbd" stroke-width="1"/>
   ${C(100, 124, 2.8, '#e53935', 'stroke="#ffd54f" stroke-width="1"')}
   ${C(91, 152, 1.8, '#ffd54f')}${C(92, 164, 1.8, '#ffd54f')}${C(109, 152, 1.8, '#ffd54f')}${C(108, 164, 1.8, '#ffd54f')}`),
mk('halloween_vampire', 'halloween', 'weapon', 'halloween_garlic_flail', 'Garlic Flail', 'Keeps vampires away. Also everyone else. Pack mints.',
  `<rect x="-3" y="-30" width="6" height="48" rx="2" fill="#6d4c41" stroke="#3e2723" stroke-width="1"/>
   <path d="M0 -30 Q6 -46 8 -56 Q10 -66 14 -74" stroke="#9e9e9e" stroke-width="2.4" fill="none" stroke-dasharray="3 1.6"/>
<g transform="translate(8 0)"><path d="M6 -74 Q-6 -78 -6 -88 Q-4 -98 6 -102 Q16 -98 18 -88 Q18 -78 6 -74Z" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.4"/>
   <path d="M6 -74 Q0 -86 6 -102 M6 -74 Q12 -86 6 -102" stroke="#e0e0e0" stroke-width="1.2" fill="none"/>
   <path d="M6 -102 Q4 -106 7 -110" stroke="#aed581" stroke-width="2" fill="none"/></g>`),
mk('halloween_vampire', 'halloween', 'offhand', 'halloween_goblet', 'Goblet of Definitely Tomato Juice', 'It is tomato juice. Stop asking. It is TOMATO JUICE.',
  `<path d="M-6 0 H6 L3 -4 H-3Z" fill="#c9a227"/><rect x="-1.6" y="-14" width="3.2" height="11" fill="#c9a227"/>
   <path d="M-12 -34 H12 Q12 -16 0 -14 Q-12 -16 -12 -34Z" fill="#d4af37" stroke="#8d6e1a" stroke-width="1.5"/>
   <ellipse cx="0" cy="-33" rx="11" ry="2.6" fill="#c62828"/>
   <rect x="-7" y="-27" width="14" height="6" rx="1" fill="#fff8e1"/>
   <text x="0" y="-22.6" font-size="4.6" text-anchor="middle" fill="#c62828" font-family="Georgia,serif" font-weight="bold">TOMATO</text>`),
mk('halloween_vampire', 'halloween', 'back', 'halloween_vampire_cape', 'High-Collar Vampire Cape', 'The collar does all the work. You just have to stand there looking mysterious.',
  `<g class="sway"><path d="${CAPE}" fill="#212121" stroke="#000" stroke-width="2"/>
   <path d="M76 120 L126 120 L140 206 L100 212 L60 206Z" fill="#b71c1c"/>
   <path d="M70 118 L48 64 L88 104Z M130 118 L152 64 L112 104Z" fill="#212121" stroke="#000" stroke-width="1.5"/>
   <path d="M72 114 L54 72 L84 104Z M128 114 L146 72 L116 104Z" fill="#b71c1c"/></g>`),
mk('halloween_vampire', 'halloween', 'pet', 'halloween_vampire_bunny', 'Count Nibbles, the Vampire Bunny', 'Only drinks carrot juice. Sleeps all day in a tiny coffin-shaped hutch.',
  `<ellipse cx="4" cy="-12" rx="15" ry="11" fill="#b39ddb" stroke="#7e57c2" stroke-width="1.4"/>${C(19, -14, 4, '#ede7f6')}
   <path d="M-4 -20 L-14 -2 L20 -4 L10 -22Z" fill="#212121"/><path d="M-2 -18 L-10 -4 L16 -6 L8 -20Z" fill="#b71c1c"/>
   <ellipse cx="-17" cy="-44" rx="4" ry="12" fill="#b39ddb" stroke="#7e57c2" stroke-width="1.3" transform="rotate(-14 -17 -34)"/>
   <ellipse cx="-8" cy="-45" rx="4" ry="12" fill="#b39ddb" stroke="#7e57c2" stroke-width="1.3" transform="rotate(10 -8 -34)"/>
   <ellipse cx="-8" cy="-44" rx="1.8" ry="8" fill="#f48fb1" transform="rotate(10 -8 -34)"/>
   <circle cx="-13" cy="-26" r="10" fill="#b39ddb" stroke="#7e57c2" stroke-width="1.4"/>
   ${C(-17, -28, 1.8, '#c62828')}${C(-10, -28, 1.8, '#c62828')}
   <path d="M-16 -21 l1 3 l1 -3 M-12 -21 l1 3 l1 -3" fill="#fff" stroke="#fff" stroke-width=".8"/>
   <ellipse cx="-14" cy="-23" rx="1.6" ry="1.2" fill="#f48fb1"/>
   <path d="M-6 -2 V0 M8 -2 V0" stroke="#7e57c2" stroke-width="3.4" stroke-linecap="round"/>`),

/* ======================= WINTER ======================= */
/* --- Ice Rink --- */
mk('winter_skate', 'winter', 'head', 'winter_snow_tiara', 'Snowflake Tiara', 'No two are alike. This one is especially smug about it.',
  `<path d="M60 54 Q100 30 140 54" stroke="#cfd8dc" stroke-width="4" fill="none"/>
   <path d="M76 44 L80 34 L86 42 M114 42 L120 34 L124 44" stroke="#cfd8dc" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
   ${flake(100, 26, 11, '#e1f5fe', 2.4)}${flake(100, 26, 11, '#4fc3f7', 1)}
   ${C(80, 34, 2.4, '#81d4fa')}${C(120, 34, 2.4, '#81d4fa')}${C(100, 26, 2.2, '#fff')}`),
mk('winter_skate', 'winter', 'body', 'winter_skater_jacket', "Figure Skater's Jacket", 'Sparkles when you spin. You will spin constantly now.',
  `${shirt('#4fc3f7', '#0277bd')}<path d="M100 114 V176" stroke="#e1f5fe" stroke-width="2"/>
   <path d="M64 112 Q100 126 136 112 L136 118 Q100 132 64 118Z" fill="#fafafa"/>
   <path d="M62 170 H138 V178 H62Z" fill="#fafafa"/>
   ${[[76, 134], [122, 140], [84, 156], [116, 162], [72, 150]].map(([x, y]) => star(x, y, 2.6, '#fff')).join('')}`),
mk('winter_skate', 'winter', 'weapon', 'winter_icicle_lance', 'Icicle Lance', 'Harvested from the longest icicle on the tallest roof. The roof is fine. Probably.',
  `<rect x="-3" y="-4" width="6" height="22" rx="2" fill="#90a4ae"/>
   <path d="M-10 -6 H10 L8 -2 H-8Z" fill="#b0bec5"/>
   <path d="M-6 -6 L6 -6 L1 -104 L-1 -104Z" fill="#b3e5fc" stroke="#4fc3f7" stroke-width="1.2"/>
   <path d="M0 -6 L0 -100" stroke="#e1f5fe" stroke-width="1.5"/><path d="M-3 -30 L-6 -38 L-2 -40 M3 -56 L7 -62 L3 -64" stroke="#81d4fa" stroke-width="1.2" fill="#e1f5fe"/>`),
mk('winter_skate', 'winter', 'offhand', 'winter_snow_globe', 'Snow Globe of a Tiny Town', 'Shake it and a tiny blizzard cancels tiny school. Tiny children cheer.',
  `<path d="M-12 0 H12 L9 -8 H-9Z" fill="#8d6e63" stroke="#5d4037" stroke-width="1"/>
   <circle cx="0" cy="-21" r="14" fill="#e1f5fe" opacity=".55" stroke="#90caf9" stroke-width="1.5"/>
   <path d="M-6 -12 V-20 L-2 -24 L2 -20 V-12Z" fill="#ef5350"/><path d="M4 -12 L8 -22 L12 -12Z" fill="#2e7d32"/>
   <path d="M-12 -12 H12" stroke="#fff" stroke-width="2.4"/>
   ${[[-7, -28], [3, -31], [8, -25], [-3, -22], [6, -16]].map(([x, y]) => C(x, y, 1, '#fff')).join('')}
   <path d="M-8 -30 Q-10 -24 -8 -18" stroke="#fff" stroke-width="1.5" fill="none" opacity=".8"/>`),
mk('winter_skate', 'winter', 'back', 'winter_frost_ribbons', 'Frost Ribbon Streamers', 'Twirl once and everyone nearby feels a gentle, dramatic breeze.',
  `<g class="sway" fill="none" stroke-linecap="round">
   <path d="M74 118 Q50 140 60 166 Q70 190 48 214" stroke="#81d4fa" stroke-width="6"/>
   <path d="M126 118 Q150 140 140 166 Q130 190 152 214" stroke="#81d4fa" stroke-width="6"/>
   <path d="M80 120 Q64 150 76 176 Q84 198 70 222" stroke="#e1f5fe" stroke-width="4"/>
   <path d="M120 120 Q136 150 124 176 Q116 198 130 222" stroke="#e1f5fe" stroke-width="4"/>
   ${flake(56, 150, 5, '#fff', 1.4)}${flake(146, 186, 5, '#fff', 1.4)}${flake(62, 204, 4, '#fff', 1.2)}</g>`),
mk('winter_skate', 'winter', 'pet', 'winter_penguin', 'Skates, the Penguin', 'Born to glide. Has never once fallen over. Will not stop bringing it up.',
  `<path d="M-10 0 H-1 M4 0 H13" stroke="#b0bec5" stroke-width="2" stroke-linecap="round"/>
   <path d="M-9 -4 V0 M-3 -4 V0 M5 -4 V0 M11 -4 V0" stroke="#546e7a" stroke-width="1.5"/>
   <path d="M-10 -5 H-1 V-8 H-10Z M4 -5 H13 V-8 H4Z" fill="#fafafa" stroke="#90a4ae" stroke-width="1"/>
   <ellipse cx="2" cy="-24" rx="14" ry="18" fill="#263238"/>
   <ellipse cx="-1" cy="-20" rx="9" ry="13" fill="#fafafa"/>
   <path d="M12 -28 Q20 -20 16 -12" stroke="#263238" stroke-width="5" fill="none" stroke-linecap="round"/>
   <path d="M-11 -30 L-19 -28 L-11 -26Z" fill="#ff9800"/>${C(-5, -32, 1.8, '#212121')}${C(-5.6, -32.6, .6, '#fff')}
   <path d="M-9 -16 Q2 -12 13 -16 L13 -12 Q2 -8 -9 -12Z" fill="#e53935"/><path d="M8 -13 l4 9 l3 -2 l-3 -8Z" fill="#e53935"/>`),

/* --- Gingerbread Bakery --- */
mk('winter_ginger', 'winter', 'head', 'winter_ginger_crown', 'Gingerbread Crown', 'Delicious and regal. Do not wear it near hungry relatives.',
  `<path d="M66 52 L66 24 L78 36 L90 18 L100 32 L110 18 L122 36 L134 24 L134 52Z" fill="#b5651d" stroke="#7b3f00" stroke-width="2"/>
   <path d="M68 46 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4 l4 4 l4 -4" stroke="#fff" stroke-width="2" fill="none"/>
   ${C(66, 24, 3.4, '#e53935')}${C(90, 18, 3.4, '#43a047')}${C(110, 18, 3.4, '#fdd835')}${C(134, 24, 3.4, '#8e24aa')}${C(100, 36, 3.4, '#1e88e5')}`),
mk('winter_ginger', 'winter', 'body', 'winter_baker_apron', 'Frosting-Stained Apron', 'Every stain is a memory. Most of the memories are of eating frosting.',
  `${shirt('#8d6e63', '#5d4037')}<path d="M78 120 H122 L126 176 H74Z" fill="#fafafa" stroke="#bdbdbd" stroke-width="1.5"/>
   <path d="M78 120 L70 112 M122 120 L130 112" stroke="#fafafa" stroke-width="3"/>
   <rect x="90" y="150" width="20" height="14" rx="2" fill="#f5f5f5" stroke="#bdbdbd" stroke-width="1"/>
   <path d="M102 150 L106 138" stroke="#9e9e9e" stroke-width="1.6"/><ellipse cx="107" cy="136" rx="3" ry="4" fill="none" stroke="#9e9e9e" stroke-width="1.2"/>
   <path d="M84 130 q4 -4 8 0 q-4 4 -8 0Z" fill="#f48fb1"/><path d="M110 128 q3 -3 6 0 q-3 4 -6 0Z" fill="#81d4fa"/><path d="M82 168 q4 -3 8 1 q-5 3 -8 -1Z" fill="#a5d6a7"/>`),
mk('winter_ginger', 'winter', 'weapon', 'winter_rolling_pin', 'Rolling Pin of Reckoning', 'Flattens dough. Flattens enemies. Flattens your to-do list.',
  `<rect x="-3" y="-4" width="6" height="20" rx="3" fill="#a1887f" stroke="#6d4c41" stroke-width="1"/>
   <rect x="-8" y="-66" width="16" height="62" rx="6" fill="#d7a86e" stroke="#8d6e63" stroke-width="1.5"/>
   <rect x="-3" y="-84" width="6" height="18" rx="3" fill="#a1887f" stroke="#6d4c41" stroke-width="1"/>
   <path d="M-4 -60 V-10" stroke="#f3d3a4" stroke-width="2" stroke-linecap="round"/>
   ${C(12, -40, 1.6, '#fff', 'opacity=".8"')}${C(14, -30, 1.1, '#fff', 'opacity=".7"')}${C(11, -50, 1.2, '#fff', 'opacity=".6"')}`),
mk('winter_ginger', 'winter', 'offhand', 'winter_cookie_shield', 'Gingerbread Cookie Shield', 'Blocks attacks. Then you eat the shield. Then you are defenseless but happy.',
  `<path d="M0 -40 a7 7 0 0 1 7 7 a7 7 0 0 1 -3 6 h10 a4 4 0 0 1 0 8 h-8 l4 14 a4 4 0 0 1 -7 3 l-3 -8 l-3 8 a4 4 0 0 1 -7 -3 l4 -14 h-8 a4 4 0 0 1 0 -8 h10 a7 7 0 0 1 -3 -6 a7 7 0 0 1 7 -7Z" fill="#b5651d" stroke="#7b3f00" stroke-width="1.5"/>
   <path d="M-10 -22 h-2 M10 -22 h2 M-5 -4 l-1 3 M5 -4 l1 3" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
   ${C(-2.5, -34, 1.2, '#fff')}${C(2.5, -34, 1.2, '#fff')}<path d="M-3 -30 q3 2 6 0" stroke="#fff" stroke-width="1.2" fill="none"/>
   ${C(0, -20, 1.8, '#e53935')}${C(0, -14, 1.8, '#43a047')}`),
mk('winter_ginger', 'winter', 'back', 'winter_gumdrop_pack', 'Gumdrop Backpack', 'Full of snacks. Made of snacks. An ethical dilemma you carry everywhere.',
  `<rect x="58" y="108" width="84" height="84" rx="16" fill="#f8bbd0" stroke="#c2185b" stroke-width="2"/>
   ${[[66, 104, '#e53935'], [82, 98, '#43a047'], [118, 98, '#fdd835'], [134, 104, '#8e24aa']].map(([x, y, c]) => `<path d="M${x - 8} ${y + 8} Q${x - 8} ${y - 6} ${x} ${y - 6} Q${x + 8} ${y - 6} ${x + 8} ${y + 8}Z" fill="${c}" stroke="#00000033"/><path d="M${x - 4} ${y} q2 -3 4 -2" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>`).join('')}
   <path d="M60 150 H140" stroke="#fff" stroke-width="4" stroke-dasharray="6 5"/>`),
mk('winter_ginger', 'winter', 'pet', 'winter_ginger_pup', 'Ginger, the Gingerbread Pup', 'One ear was nibbled in a kitchen incident. Very brave. Smells amazing.',
  `<path d="M16 -18 Q24 -22 24 -30" stroke="#b5651d" stroke-width="4.4" fill="none" stroke-linecap="round"/>
   <ellipse cx="4" cy="-14" rx="16" ry="9" fill="#b5651d" stroke="#7b3f00" stroke-width="1.4"/>
   <path d="M-6 -6 V0 M2 -5 V0 M10 -5 V0 M16 -6 V0" stroke="#b5651d" stroke-width="4" stroke-linecap="round"/>
   <path d="M-8 -18 q3 2 0 4 q-3 2 0 4 M14 -18 q-3 2 0 4 q3 2 0 4" stroke="#fff" stroke-width="1.4" fill="none"/>
   ${C(0, -14, 2, '#e53935')}${C(7, -14, 2, '#43a047')}
   <circle cx="-15" cy="-27" r="10" fill="#b5651d" stroke="#7b3f00" stroke-width="1.4"/>
   <path d="M-8 -34 Q-1 -34 -2 -24 Q-6 -26 -8 -34Z" fill="#a0521a" stroke="#7b3f00" stroke-width="1"/>
   <path d="M-22 -33 Q-26 -36 -24 -26 Q-21 -28 -22 -33Z" fill="#a0521a" stroke="#7b3f00" stroke-width="1"/>
   <path d="M-25 -30 l1.4 -1 l1 1.4" stroke="#7b3f00" stroke-width="1" fill="none"/>
   ${C(-18, -28, 1.6, '#fff')}${C(-11, -28, 1.6, '#fff')}<ellipse cx="-21" cy="-23" rx="2.4" ry="1.8" fill="#3e2723"/>
   <path d="M-19 -20 q3 2 6 0" stroke="#fff" stroke-width="1.2" fill="none"/>`),

/* --- Cozy Cabin --- */
mk('winter_cabin', 'winter', 'head', 'winter_trapper_hat', 'Trapper Hat', 'Ear flaps down: maximum warmth. Ear flaps up: maximum style. Choose wisely.',
  `<path d="M60 56 Q60 22 100 22 Q140 22 140 56Z" fill="#6d4c41" stroke="#4e342e" stroke-width="2"/>
   <path d="M62 50 Q100 40 138 50 L140 60 Q100 50 60 60Z" fill="#efebe9" stroke="#bcaaa4" stroke-width="1.5"/>
   <path d="M58 56 Q50 76 56 98 Q64 100 68 92 Q66 72 70 58Z M142 56 Q150 76 144 98 Q136 100 132 92 Q134 72 130 58Z" fill="#efebe9" stroke="#bcaaa4" stroke-width="1.5"/>
   <path d="M60 60 q-2 3 0 6 M140 60 q2 3 0 6" stroke="#bcaaa4" stroke-width="1" fill="none"/>`),
mk('winter_cabin', 'winter', 'body', 'winter_quilt_poncho', 'Patchwork Quilt Poncho', 'Technically a blanket with a hole in it. Socially acceptable. Barely.',
  `<path d="M62 112 L138 112 L146 180 L54 180Z" fill="#fff3e0" stroke="#8d6e63" stroke-width="2"/>
   ${[[64, 114, '#e57373'], [88, 114, '#81c784'], [112, 114, '#64b5f6'], [60, 136, '#ffd54f'], [84, 136, '#ba68c8'], [108, 136, '#e57373'], [130, 136, '#81c784'], [58, 158, '#64b5f6'], [82, 158, '#ffd54f'], [106, 158, '#ba68c8'], [128, 158, '#64b5f6']].map(([x, y, c]) =>
     `<rect x="${x}" y="${y}" width="20" height="18" fill="${c}" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 1.6"/>`).join('')}
   <path d="M56 180 v6 M62 180 v6 M68 180 v6 M74 180 v6 M80 180 v6 M120 180 v6 M126 180 v6 M132 180 v6 M138 180 v6 M144 180 v6" stroke="#8d6e63" stroke-width="1.6"/>`),
mk('winter_cabin', 'winter', 'weapon', 'winter_toasting_fork', 'Toasting Fork', 'For the fireplace. It holds toast. The toast is the real weapon.',
  `<rect x="-3" y="-8" width="6" height="26" rx="2" fill="#8d6e63" stroke="#5d4037" stroke-width="1"/>
   <path d="M0 -8 V-74" stroke="#616161" stroke-width="2.6"/>
   <path d="M-7 -74 H7 M-7 -74 V-96 M0 -74 V-98 M7 -74 V-96" stroke="#616161" stroke-width="2" stroke-linecap="round"/>
   <path d="M-11 -92 Q-12 -104 -4 -104 Q0 -110 4 -104 Q12 -104 11 -92 L11 -80 H-11Z" fill="#d7a86e" stroke="#8d6e63" stroke-width="1.5"/>
   <path d="M-8 -90 Q-8 -100 -2 -100 Q0 -104 2 -100 Q8 -100 8 -90 V-83 H-8Z" fill="#ffe0b2"/>`),
mk('winter_cabin', 'winter', 'offhand', 'winter_book_stack', 'Stack of Cozy Books', 'You will read them someday. Today they are a very nice hat for your hand.',
  `<rect x="-14" y="-8" width="28" height="8" rx="1" fill="#1e88e5" stroke="#0d47a1" stroke-width="1"/><path d="M-12 -4 H10" stroke="#fff" stroke-width=".8" opacity=".6"/>
   <rect x="-12" y="-16" width="24" height="8" rx="1" fill="#43a047" stroke="#1b5e20" stroke-width="1" transform="rotate(-4 0 -12)"/>
   <rect x="-13" y="-24" width="26" height="8" rx="1" fill="#e53935" stroke="#b71c1c" stroke-width="1" transform="rotate(3 0 -20)"/>
   <path d="M6 -24 V-16" stroke="#ffd54f" stroke-width="2"/>
   <path d="M-3 -26 q-3 -6 0 -12 M3 -26 q3 -6 0 -12" stroke="#fff" stroke-width="1.4" fill="none" opacity=".5"/>
   <path d="M-6 -30 H6 V-25 H-6Z" fill="#fff" stroke="#bdbdbd" stroke-width="1"/><path d="M6 -29 q4 0 4 2 q0 2 -4 2" stroke="#bdbdbd" stroke-width="1" fill="none"/>`),
mk('winter_cabin', 'winter', 'back', 'winter_knit_cape', 'Knitted Blanket Cape', 'Someone knitted this for a whole winter. It shows. It is perfect.',
  cape('#f5e6d3', '#a1887f', `<path d="M72 136 H128 M68 160 H132 M62 186 H138" stroke="#c62828" stroke-width="6"/>
   <path d="M86 120 q-4 8 0 16 q4 8 0 16 q-4 8 0 16 q4 8 0 16 q-4 8 0 16 M114 120 q4 8 0 16 q-4 8 0 16 q4 8 0 16 q-4 8 0 16 q4 8 0 16" stroke="#d7ccc8" stroke-width="3" fill="none"/>
   ${[56, 76, 100, 124, 144].map((x) => `<path d="M${x} 212 l-2 8 M${x} 212 l2 8" stroke="#c62828" stroke-width="2"/>`).join('')}`)),
mk('winter_cabin', 'winter', 'pet', 'winter_moose', 'Maple, the Moose Calf', 'Antlers still growing. Confidence already fully grown. Enormous nose.',
  `<ellipse cx="6" cy="-18" rx="17" ry="10" fill="#6d4c41" stroke="#3e2723" stroke-width="1.4"/>
   <path d="M-6 -10 V0 M2 -9 V0 M12 -9 V0 M20 -10 V0" stroke="#5d4037" stroke-width="3.4" stroke-linecap="round"/>
   <path d="M22 -22 l4 -2" stroke="#5d4037" stroke-width="3" stroke-linecap="round"/>
   <path d="M-10 -22 Q-14 -28 -16 -32" stroke="#6d4c41" stroke-width="8" stroke-linecap="round"/>
   <path d="M-20 -44 Q-22 -50 -18 -52 M-20 -44 Q-26 -48 -28 -46 M-10 -44 Q-8 -50 -4 -50" stroke="#d7ccc8" stroke-width="2.4" fill="none" stroke-linecap="round"/>
   <ellipse cx="-17" cy="-36" rx="8" ry="8" fill="#795548" stroke="#3e2723" stroke-width="1.4"/>
   <ellipse cx="-25" cy="-31" rx="7" ry="5.4" fill="#8d6e63" stroke="#3e2723" stroke-width="1.2"/>
   ${C(-28, -31, 1, '#3e2723')}${C(-24, -30, 1, '#3e2723')}${C(-17, -39, 1.6, '#212121')}${C(-17.6, -39.6, .6, '#fff')}
   <path d="M-10 -40 l6 -2 l-4 4Z" fill="#6d4c41"/>
   <path d="M-14 -26 Q-6 -22 0 -26 L0 -22 Q-6 -18 -14 -22Z" fill="#c62828"/>`),
];

// Summer surfboard decal helper (hibiscus for the back slot, absolute coords)
function hibiscusBack(x, y) { return `<g transform="translate(${x} ${y}) rotate(-16)">${[0, 72, 144, 216, 288].map((a) => `<circle cx="${(Math.cos(a * Math.PI / 180) * 4).toFixed(1)}" cy="${(Math.sin(a * Math.PI / 180) * 4).toFixed(1)}" r="3.6" fill="#ff7043"/>`).join('')}<circle r="2" fill="#ffeb3b"/></g>`; }

// Pack list: every season has 4 packs. The round-1 items get their pack ids here.
const PACKS = [
  { id: 'spring_bloom', season: 'spring', name: 'Bloom Festival' }, { id: 'spring_rainy', season: 'spring', name: 'Rainy Day' },
  { id: 'spring_egghunt', season: 'spring', name: 'Egg Hunt' }, { id: 'spring_honey', season: 'spring', name: 'Honey Meadow' },
  { id: 'summer_sunburst', season: 'summer', name: 'Sunburst' }, { id: 'summer_camp', season: 'summer', name: 'Campfire' },
  { id: 'summer_surf', season: 'summer', name: 'Surf Shack' }, { id: 'summer_fireflies', season: 'summer', name: 'Firefly Night' },
  { id: 'halloween_haunt', season: 'halloween', name: 'Haunt Night' }, { id: 'halloween_witch', season: 'halloween', name: 'Witching Hour' },
  { id: 'halloween_lab', season: 'halloween', name: 'Monster Lab' }, { id: 'halloween_vampire', season: 'halloween', name: 'Vampire Soirée' },
  { id: 'winter_frostfall', season: 'winter', name: 'Frostfall' }, { id: 'winter_skate', season: 'winter', name: 'Ice Rink' },
  { id: 'winter_ginger', season: 'winter', name: 'Gingerbread Bakery' }, { id: 'winter_cabin', season: 'winter', name: 'Cozy Cabin' },
];
// Long weapons lean a little outward from the hand so they never cross the face
const TILT = { spring_umbrella: 8, spring_honey_dipper: 8, summer_roasting_stick: 8, summer_sparkler: 10, halloween_tesla_rod: 10,
  winter_icicle_lance: 8, winter_rolling_pin: 8, winter_toasting_fork: 9 };
SEASONAL_PACK_2.forEach((i) => { if (TILT[i.id]) i.svg = `<g transform="rotate(${TILT[i.id]})">${i.svg}</g>`; });
SEASONAL_PACKS.push(...PACKS);
ITEMS.push(...SEASONAL_PACK_2);
})();
