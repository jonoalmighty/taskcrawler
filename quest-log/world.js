/* ==========================================================
   world.js: reasons to come back every day
   ----------------------------------------------------------
   1. WANDERING MONSTERS: most days a monster shows up on the
      Quests tab ("complete 2 quests in 24h"). Beat it for gold
      and a chest. If time runs out it just wanders off.
   2. THE DESCENT: each day you complete a quest you go one floor
      deeper. Every 5th floor is a treasure room, every 10th a
      mini-boss. Missed days never push you back up.
   3. COMPANION: an egg that hatches and grows as you complete
      quests. Tap it to pet it. It gets sleepy if you're away,
      but it never dies.

   app.js calls worldOnQuestDone(), worldOnQuestUndone() and
   renderWorld().
   ========================================================== */

/* ---------- 1. Wandering monsters ---------- */
const MONSTERS = [
  { key: 'sock_wraith',   name: 'Sock Wraith',         icon: '🧦', line: 'It has stolen exactly one sock from every pair you own.' },
  { key: 'inbox_imp',     name: 'Inbox Imp',           icon: '📨', line: 'It multiplies every time you look away.' },
  { key: 'dust_swarm',    name: 'Dust Bunny Swarm',    icon: '🐇', line: 'Fluffy. Numerous. Weaponized.' },
  { key: 'snooze_goblin', name: 'Snooze Goblin',       icon: '😴', line: 'It hits the snooze button for you. Repeatedly.' },
  { key: 'dish_golem',    name: 'Dish Golem',          icon: '🍽️', line: 'Built entirely from plates you meant to wash.' },
  { key: 'notif_wisp',    name: 'Notification Wisp',   icon: '🔔', line: 'Ding. Ding. Ding. Ding.' },
  { key: 'clutter_kobold', name: 'Clutter Kobold',     icon: '📦', line: 'It guards a hoard of things you "might need someday".' },
  { key: 'couch_gremlin', name: 'Couch Gremlin',       icon: '🛋️', line: '"Just five more minutes," it whispers.' },
  { key: 'doomscroll_bat', name: 'Doomscroll Bat',     icon: '🦇', line: 'It feeds on the hours after midnight.' },
  { key: 'late_fee',      name: 'Late Fee Lurker',     icon: '🧾', line: 'It can smell an unpaid bill from three rooms away.' },
  { key: 'procras_slime', name: 'Procrastination Slime', icon: '🟢', line: 'Slow, sticky, and always "tomorrow".' },
  { key: 'laundry_mimic', name: 'Laundry Mimic',       icon: '🧺', line: 'That is not a laundry basket.' },
];
const monsterByKey = (k) => MONSTERS.find((m) => m.key === k);
// How tough today's monster is: quests needed -> reward
const MONSTER_TIERS = { 1: { gold: 15, chest: 'common' }, 2: { gold: 30, chest: 'rare' }, 3: { gold: 60, chest: 'epic' } };
const MONSTER_SPAWN_CHANCE = 0.7; // per day
const MONSTER_LIFE = 24 * 3600 * 1000;

function maybeSpawnMonster() {
  const today = dayKey();
  if (state.monster || state.monsterDay === today) return false;
  state.monsterDay = today; // one roll per day
  const chance = Math.max(MONSTER_SPAWN_CHANCE, typeof bonuses === 'function' ? bonuses().monsterChance : 0); // Monster Migration week
  if (Math.random() >= chance) return true;
  const m = MONSTERS[Math.floor(Math.random() * MONSTERS.length)];
  const r = Math.random();
  const need = r < 0.35 ? 1 : r < 0.85 ? 2 : 3;
  state.monster = { id: uid(), key: m.key, need, progress: 0, spawnedAt: Date.now(), expires: Date.now() + MONSTER_LIFE };
  return true;
}

function expireMonster() {
  const mo = state.monster;
  if (!mo || Date.now() < mo.expires) return false;
  const m = monsterByKey(mo.key);
  state.monster = null;
  if (m) toast(`💨 The ${m.name} got bored and wandered off. Maybe next time.`);
  return true;
}

function hitMonster(x, y) {
  const mo = state.monster;
  const m = mo && monsterByKey(mo.key);
  if (!m) return null;
  mo.progress += 1;
  if (mo.progress < mo.need) {
    setTimeout(() => floatText(`⚔️ Hit the ${m.name}!`, x - 40, y - 90, 'monster'), 900);
    return mo.id;
  }
  // Defeated!
  const base = MONSTER_TIERS[mo.need] || MONSTER_TIERS[1];
  const tier = { ...base, gold: Math.round(base.gold * (1 + (typeof bonuses === 'function' ? bonuses().monsterGoldPct : 0) / 100)) };
  state.monster = null;
  state.hero.gold += tier.gold;
  state.chests.push({ id: uid(), rarity: tier.chest, at: Date.now() });
  state.counters.monstersSlain += 1;
  queuePopup({
    kind: 'item', tier: CHEST_TIERS[tier.chest].popTier,
    banner: 'MONSTER SLAIN', icon: m.icon, name: m.name,
    desc: `Defeated in ${mo.need} quest${mo.need > 1 ? 's' : ''}.`,
    quip: pick(MONSTER_QUIPS),
    reward: `+${tier.gold} 🪙 · ${CHEST_TIERS[tier.chest].label} chest`,
    button: 'Loot it',
  });
  return null;
}
const MONSTER_QUIPS = [
  'It never stood a chance against your to-do list.',
  'The System notes: one fewer nuisance in the dungeon. Several thousand remain.',
  'It drops its loot and a strongly worded complaint.',
  'Victory! The corridor smells slightly less of defeat.',
];

function fmtLeft(ms) {
  const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function renderEncounter() {
  const el = $('#encounter');
  if (!el) return;
  const mo = state.monster;
  const m = mo && monsterByKey(mo.key);
  el.hidden = !m;
  if (!m) return;
  const pips = Array.from({ length: mo.need }, (_, i) => `<span class="enc-pip ${i < mo.progress ? 'hit' : ''}"></span>`).join('');
  el.innerHTML = `
    <div class="enc-icon" aria-hidden="true">${m.icon}</div>
    <div class="enc-body">
      <div class="enc-title">A <b>${esc(m.name)}</b> blocks the corridor!</div>
      <div class="enc-line">${esc(m.line)}</div>
      <div class="enc-task">Complete <b>${mo.need - mo.progress}</b> more quest${mo.need - mo.progress === 1 ? '' : 's'} to defeat it
        <span class="enc-pips" aria-label="${mo.progress} of ${mo.need}">${pips}</span></div>
      <div class="enc-time">⏳ Wanders off in ${fmtLeft(mo.expires - Date.now())} · Reward: ${CHEST_TIERS[MONSTER_TIERS[mo.need].chest].label} chest</div>
    </div>`;
}

/* ---------- 2. The Descent (dungeon floors) ---------- */
const ZONES = [
  'The Cellar of Chores', 'The Fungal Filing Cabinets', 'The Laundry Catacombs', 'The Inbox Abyss',
  'The Caverns of Clutter', 'The Procrastination Peaks', 'The Halls of Unread Books', 'The Endless Deep',
];
const zoneFor = (floor) => ZONES[Math.min(ZONES.length - 1, Math.floor(Math.max(0, floor - 1) / 10))];
// The mini-boss guarding the bottom of a zone (floors 10, 20, 30…), sprites from boss-art.js
const miniBossFor = (f) => MINI_BOSSES[Math.floor(Math.max(0, f - 1) / 10) % MINI_BOSSES.length];
const floorKind = (f) => (f > 0 && f % 10 === 0 ? 'boss' : f > 0 && f % 5 === 0 ? 'treasure' : 'room');

function descend(x, y) {
  const d = state.dungeon, today = dayKey();
  if (d.lastDay === today) return false;
  d.lastDay = today;
  d.floor += 1;
  const f = d.floor, kind = floorKind(f);
  setTimeout(() => floatText(`⬇️ Floor ${f}`, x + 10, y - 120, 'floor'), 1100);
  if (kind === 'boss') {
    state.chests.push({ id: uid(), rarity: 'epic', at: Date.now() });
    state.hero.gold += 100;
    const mb = miniBossFor(f);
    queuePopup({ kind: 'boss', tier: 'legendary', banner: `FLOOR ${f}: MINI-BOSS SLAIN`, iconHtml: miniArtSVG(mb.key, 2),
      name: mb.name, desc: `The guardian of ${zoneFor(f)} has fallen. The stairs to floor ${f + 1} are yours.`,
      quip: 'It guarded the stairs for centuries. You took about a day.', reward: '+100 🪙 · Epic chest', button: 'Descend' });
  } else if (kind === 'treasure') {
    state.chests.push({ id: uid(), rarity: 'rare', at: Date.now() });
    state.hero.gold += 40;
    queuePopup({ kind: 'item', tier: 'rare', banner: `FLOOR ${f}: TREASURE ROOM`, icon: '💰',
      name: 'A forgotten treasure room', desc: `Floor ${f} of ${zoneFor(f)}.`,
      quip: 'Nobody else was coming down here. Their loss.', reward: '+40 🪙 · Rare chest', button: 'Grab it' });
  } else if ((f - 1) % 10 === 0 && f > 1) {
    setTimeout(() => toast(`🗺️ New zone: ${zoneFor(f)}`), 1600);
  }
  return true;
}

function renderDescent() {
  const el = $('#descent');
  if (!el) return;
  const f = state.dungeon.floor;
  const descendedToday = state.dungeon.lastDay === dayKey();
  const from = Math.max(1, f - 2), to = Math.max(f + 4, 7);
  const icon = { boss: '💀', treasure: '💰', room: '🚪' };
  const rows = [];
  for (let n = from; n <= to; n++) {
    const kind = floorKind(n);
    const cls = n < f ? 'past' : n === f ? 'here' : 'ahead';
    rows.push(`<li class="floor ${cls} kind-${kind}">
      <span class="floor-node">${n === f ? `<span class="floor-hero">${avatarSVG(state.avatar, { ...state.equip, pet: null, weapon: null, offhand: null }, { view: '34 -6 132 132' })}</span>`
        : n < f ? '✓' : kind === 'boss' ? `<span class="floor-mini">${miniArtSVG(miniBossFor(n).key)}</span>` : icon[kind]}</span>
      <span class="floor-label">Floor ${n}${kind === 'boss' ? ` · Mini-boss: ${miniBossFor(n).name}` : kind === 'treasure' ? ' · Treasure room' : ''}</span>
    </li>`);
  }
  el.innerHTML = `
    <div class="descent-head">
      <div><div class="descent-zone">${esc(zoneFor(Math.max(1, f)))}</div>
      <div class="descent-floor">${f ? `Floor ${f}` : 'At the entrance'}</div></div>
      <div class="descent-status ${descendedToday ? 'done' : ''}">${descendedToday ? '✓ Descended today' : '⬇️ Complete a quest today to go deeper'}</div>
    </div>
    <ol class="floors">${rows.join('')}</ol>
    <p class="hint">One floor per day you complete a quest. Every 5th floor holds treasure, every 10th a mini-boss. Missed days never send you back up.</p>`;
}

/* ---------- 3. Companion ---------- */
const PET_STAGES = [
  { name: 'Egg',       at: 0 },
  { name: 'Hatchling', at: 10 },
  { name: 'Young',     at: 40 },
  { name: 'Grown',     at: 120 },
];
const PET_FOOD = { trivial: 1, easy: 1, medium: 2, hard: 3, deadly: 4 };
const stageFor = (food) => PET_STAGES.reduce((s, st, i) => (food >= st.at ? i : s), 0);
// Your companion is the pet you have equipped (each one grows on its own,
// in state.petGrowth). With no pet equipped, it's Gloomling.
const activePetItem = () => { const it = itemById(state.equip.pet); return it && it.slot === 'pet' ? it : null; };
const petFoodNow = () => { const it = activePetItem(); return it ? (state.petGrowth[it.id] || 0) : state.companion.food; };
const petStage = () => { const it = activePetItem(); return it ? petStageOf(it.id) : Math.max(state.companion.grown || 0, stageFor(state.companion.food)); };
const petName = () => activePetItem()?.name || state.companion.name;
const PET_ZZZ = '<text x="206" y="186" font-size="9" font-weight="700" fill="#9fd8ff" font-family="monospace">z</text><text x="212" y="179" font-size="7" font-weight="700" fill="#9fd8ff" font-family="monospace">z</text>';
function petArt(stage, mood) {
  const it = activePetItem();
  if (!it) return petSVG(stage, mood);
  const z = Math.max(0.62, PET_STAGE_SCALE[stage]); // zoom in on smaller stages
  const w = 60 * z, h = 54 * z;
  return `<svg class="pet-svg pet-item-art" viewBox="${190 - w / 2} ${226 - h} ${w} ${h + 2}" aria-hidden="true"><ellipse cx="190" cy="223" rx="16" ry="2.5" fill="#000" opacity=".3"/>${placeItem(it, stage)}${mood === 'sleepy' ? PET_ZZZ : ''}</svg>`;
}
function petMood() {
  const c = state.companion;
  if (petStage() === 0) return 'egg';
  const hours = c.lastFed ? (Date.now() - c.lastFed) / 3.6e6 : 999;
  return hours < 48 ? 'happy' : 'sleepy';
}
const PET_LINES = {
  egg: ['It wobbles when you finish a quest.', 'Something inside is listening for productivity.', 'Warm. Suspiciously warm.'],
  happy: ['It does a little hop.', 'It purrs like a tiny furnace.', 'It looks at you like you hung the moon.', 'It tries to carry your quest log. It is too small.', 'Chirp!'],
  sleepy: ['It yawns. It missed you.', 'It is curled up, waiting for you to finish a quest.', 'Zzz… it twitches, dreaming of loot.'],
};

// Feeds whichever pet is your companion right now. Returns its id (or null for Gloomling).
function feedPet(food) {
  const c = state.companion, it = activePetItem();
  const before = petStage();
  if (it) state.petGrowth[it.id] = (state.petGrowth[it.id] || 0) + food;
  else c.food += food;
  c.lastFed = Date.now();
  const after = it ? petStageOf(it.id) : stageFor(c.food);
  if (after > before) {
    if (!it) c.grown = after;
    state.counters.petsGrown = Math.max(state.counters.petsGrown || 0, after);
    const st = PET_STAGES[after];
    queuePopup({ kind: 'item', tier: after === 3 ? 'mythic' : 'gold',
      banner: after === 1 ? 'YOUR EGG HATCHED!' : 'YOUR COMPANION GREW!',
      iconHtml: `<div class="pet-pop">${petArt(after, 'happy')}</div>`,
      name: `${petName()}: ${st.name}`,
      desc: after === 3 ? 'Fully grown. It will follow you to the bottom of the dungeon.' : `Next stage at ${PET_STAGES[after + 1].at} snacks.`,
      quip: after === 1 ? 'It looks at you, then at your to-do list, then back at you.' : 'All those finished quests went straight to its wings.',
      button: 'Aww' });
  }
  return it ? it.id : null;
}

// An original little creature, drawn per stage
function petSVG(stage, mood = 'happy') {
  const body = '#5fc9b3', belly = '#d4f3e8', line = '#173b33', wing = '#3a9d8a';
  const sleepy = mood === 'sleepy';
  const eyes = (cx, cy, r) => sleepy
    ? `<path d="M${cx - r - 5} ${cy} q${r} ${r * .7} ${r * 2} 0 M${cx + 5 - r} ${cy} q${r} ${r * .7} ${r * 2} 0" stroke="${line}" stroke-width="2.4" fill="none" stroke-linecap="round" transform="translate(${-r * 0.6} 0)"/>`
    : `<circle cx="${cx - r * 1.4}" cy="${cy}" r="${r}" fill="${line}"/><circle cx="${cx + r * 1.4}" cy="${cy}" r="${r}" fill="${line}"/>
       <circle cx="${cx - r * 1.1}" cy="${cy - r * .4}" r="${r * .38}" fill="#fff"/><circle cx="${cx + r * 1.7}" cy="${cy - r * .4}" r="${r * .38}" fill="#fff"/>`;
  const zzz = sleepy ? `<text x="72" y="26" font-size="13" font-weight="700" fill="#9fd8ff" font-family="monospace">z</text><text x="80" y="16" font-size="10" font-weight="700" fill="#9fd8ff" font-family="monospace">z</text>` : '';
  const cheeks = sleepy ? '' : `<ellipse cx="38" cy="66" rx="4" ry="2.4" fill="#ff9fb0" opacity=".7"/><ellipse cx="62" cy="66" rx="4" ry="2.4" fill="#ff9fb0" opacity=".7"/>`;
  let art;
  if (stage === 0) {
    art = `<ellipse cx="50" cy="58" rx="24" ry="30" fill="#efe6d2" stroke="${line}" stroke-width="3"/>
      <circle cx="42" cy="46" r="5" fill="${body}"/><circle cx="58" cy="62" r="6" fill="${body}"/><circle cx="44" cy="72" r="4" fill="${body}"/>
      ${state.companion.food >= 6 ? `<path d="M38 40 L44 46 L40 50 L47 55" stroke="${line}" stroke-width="2" fill="none"/>` : ''}`;
  } else if (stage === 1) {
    art = `<path d="M26 70 L32 62 L38 70 L44 62 L50 70 L56 62 L62 70 L68 62 L74 70 L72 86 Q50 94 28 86Z" fill="#efe6d2" stroke="${line}" stroke-width="2.5"/>
      <circle cx="50" cy="56" r="21" fill="${body}" stroke="${line}" stroke-width="3"/>
      <path d="M40 38 L42 30 L46 37 M54 37 L58 30 L60 38" stroke="${line}" stroke-width="2.5" fill="${body}"/>
      ${eyes(50, 54, 3.6)}${cheeks}
      <path d="M46 64 q4 3 8 0" stroke="${line}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  } else {
    const big = stage === 3;
    const s = big ? 1.15 : 1;
    art = `<g transform="translate(50 60) scale(${s}) translate(-50 -60)">
      <path d="M68 72 Q88 76 86 60 Q84 70 72 66" fill="${body}" stroke="${line}" stroke-width="2.5"/>
      <path d="M32 50 Q${big ? 6 : 14} ${big ? 30 : 38} ${big ? 14 : 20} 62 Q24 56 34 60Z" fill="${wing}" stroke="${line}" stroke-width="2.5"/>
      <path d="M68 50 Q${big ? 94 : 86} ${big ? 30 : 38} ${big ? 86 : 80} 62 Q76 56 66 60Z" fill="${wing}" stroke="${line}" stroke-width="2.5"/>
      <ellipse cx="50" cy="62" rx="22" ry="24" fill="${body}" stroke="${line}" stroke-width="3"/>
      <ellipse cx="50" cy="70" rx="13" ry="13" fill="${belly}"/>
      <path d="M38 40 L${big ? 32 : 36} ${big ? 22 : 28} L44 38 M56 38 L${big ? 68 : 64} ${big ? 22 : 28} L62 40" stroke="${line}" stroke-width="2.5" fill="#f2c14e"/>
      ${eyes(50, 52, 3.8)}${cheeks}
      <path d="M45 60 q5 4 10 0" stroke="${line}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <ellipse cx="40" cy="85" rx="6" ry="3.5" fill="${body}" stroke="${line}" stroke-width="2"/>
      <ellipse cx="60" cy="85" rx="6" ry="3.5" fill="${body}" stroke="${line}" stroke-width="2"/>
    </g>`;
  }
  return `<svg class="pet-svg" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="93" rx="26" ry="4" fill="#000" opacity=".3"/>${art}${zzz}</svg>`;
}

function renderCompanion() {
  const el = $('#companion');
  if (!el) return;
  const st = petStage(), mood = petMood(), food = petFoodNow(), it = activePetItem();
  const next = PET_STAGES[st + 1];
  const prev = PET_STAGES[st].at;
  const pct = next ? Math.min(100, ((food - prev) / (next.at - prev)) * 100) : 100;
  el.innerHTML = `
    <button type="button" class="pet-art ${mood}" data-action="pet-tap" aria-label="Pet ${esc(petName())}">${petArt(st, mood)}</button>
    <div class="pet-info">
      <div class="pet-name-row"><b class="pet-name">${esc(petName())}</b> <span class="pet-stage">${PET_STAGES[st].name}</span>
        ${it ? '' : '<button type="button" class="pet-rename" data-action="pet-rename" aria-label="Rename companion">✏️</button>'}</div>
      <div class="pet-mood">${mood === 'egg' ? '🥚 Waiting to hatch' : mood === 'happy' ? '💚 Happy and well fed' : '💤 Sleepy: finish a quest to wake it'}</div>
      <div class="pet-bar"><span style="width:${pct}%"></span></div>
      <div class="pet-next">${next ? `${food} / ${next.at} snacks to ${next.name.toLowerCase()}` : `Fully grown · ${food} snacks eaten`}</div>
      <div class="hint pet-hint">Every quest feeds it (harder quests feed more). Tap it to say hi.
        ${it ? 'Each pet you own grows on its own; swap pets on the Pet slot below.' : 'Pets from the shop hatch from eggs too: equip one and it becomes your companion.'}</div>
    </div>`;
}

function petTap(btn) {
  const mood = petMood();
  btn.classList.remove('bounce'); void btn.offsetWidth; btn.classList.add('bounce');
  const r = btn.getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height / 3, { count: 10, colors: ['#ff7bd5', '#ff9fb0', '#fff'], power: 4 });
  floatText(mood === 'sleepy' ? '💤' : mood === 'egg' ? '🥚' : '💚', r.left + r.width / 2 - 10, r.top + 10, '');
  toast(pick(PET_LINES[mood]));
  if (state.settings.sound) {
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audioCtx.currentTime + 0.02;
      tone(audioCtx, { freq: 880, start: t0, len: 0.08, type: 'sine', vol: 0.07, slideTo: 1320 });
      tone(audioCtx, { freq: 1175, start: t0 + 0.1, len: 0.1, type: 'sine', vol: 0.06, slideTo: 1568 });
    } catch (err) { /* no audio */ }
  }
}

function renamePet() {
  const name = (prompt('Name your companion:', state.companion.name) || '').trim().slice(0, 20);
  if (!name) return;
  if (typeof isRudeName === 'function' && isRudeName(name)) { toast("That name isn't allowed in the dungeon."); return; }
  state.companion.name = name;
  save(); renderCompanion();
}

/* ---------- Hooks used by app.js ---------- */
// After a quest is completed. Returns info to store in q.earned (for undo).
function worldOnQuestDone(q, x, y) {
  const monsterId = hitMonster(x, y);
  descend(x, y);
  const bon = typeof bonuses === 'function' ? bonuses() : { petFood: 0, petFoodMult: 1 };
  const food = ((PET_FOOD[q.difficulty] || 1) + bon.petFood) * bon.petFoodMult; // + pet gear, Druid, Feast Days week
  const pet = feedPet(food);
  return { monster: monsterId, food, pet };
}

// After a quest is un-checked: undo the monster hit and the snack
function worldOnQuestUndone(earned) {
  if (!earned) return;
  if (earned.monster && state.monster && state.monster.id === earned.monster) {
    state.monster.progress = Math.max(0, state.monster.progress - 1);
  }
  if (earned.food) {
    if (earned.pet) state.petGrowth[earned.pet] = Math.max(0, (state.petGrowth[earned.pet] || 0) - earned.food);
    else state.companion.food = Math.max(0, state.companion.food - earned.food);
  }
}

function renderWorld() {
  renderEncounter();
  renderDescent();
  renderCompanion();
}

// Every 30 seconds (and when the app comes back): new day = new monster, time up = it leaves
function worldTick() {
  if (!state.hero.locked) return;
  let changed = expireMonster();
  changed = maybeSpawnMonster() || changed;
  if (changed) save();
  renderEncounter();
  if (currentView === 'dungeon') renderDescent();
}
setInterval(worldTick, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') worldTick(); });

document.addEventListener('click', (e) => {
  const tap = e.target.closest('[data-action="pet-tap"]');
  if (tap) petTap(tap);
  else if (e.target.closest('[data-action="pet-rename"]')) renamePet();
});

worldTick();
renderWorld();
