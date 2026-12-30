/* ==========================================================
   skills.js: making your hero's build matter
   ----------------------------------------------------------
   1. GEAR PERKS: every item still gives +gold% (its power), and
      each slot adds a second bonus (XP, boss bounty, crit range,
      chest chance, combo time, companion snacks).
   2. CLASS ABILITY: one special power per class, once a day.
   3. SKILL TREE: 1 skill point per level, spent in six branches
      (one per ability score). Higher ranks need a higher score.

   bonuses() adds it all up; app.js / play.js / world.js /
   bosses.js read from it.
   ========================================================== */

/* ---------- 1. Gear perks (by slot) ---------- */
function gearPerk(item) {
  const p = item.power || 0;
  switch (item.slot) {
    case 'head':    { const v = Math.ceil(p / 2); return { key: 'xpPct', value: v, text: `📈 +${v}% XP` }; }
    case 'body':    return { key: 'bossPct', value: p, text: `💀 +${p}% boss bounty` };
    case 'weapon':  { const v = p >= 30 ? 2 : p >= 10 ? 1 : 0;
                      return v ? { key: 'critRange', value: v, text: `🎯 Crits on ${20 - v}–20` } : null; }
    case 'offhand': { const v = Math.ceil(p / 4); return { key: 'chestPts', value: v, text: `🎁 +${v}% chest chance` }; }
    case 'back':    { const v = Math.min(10, Math.ceil(p / 4)); return { key: 'comboMin', value: v, text: `🔗 +${v} min combo time` }; }
    case 'pet':     { const v = p >= 20 ? 2 : 1; return { key: 'petFood', value: v, text: `🍖 +${v} companion snack${v > 1 ? 's' : ''}` }; }
    default: return null;
  }
}
// "⚡ +6% gold · 📈 +3% XP": used on shop cards and item pop-ups
function itemStatsText(item) {
  const perk = gearPerk(item);
  return `⚡ +${item.power}% gold${perk ? ` · ${perk.text}` : ''}`;
}

/* ---------- 3. Skill tree data (used by bonuses below) ---------- */
const SKILL_TREE = {
  STR: { name: 'Might',         key: 'bossPct',    ranks: [15, 30, 50], fmt: (v) => `+${v}% boss bounty (XP & gold for slaying the weekly boss)` },
  DEX: { name: 'Finesse',       key: 'chestPts',   ranks: [4, 8, 12],   fmt: (v) => `+${v}% chance of a loot chest` },
  CON: { name: 'Endurance',     key: 'dailyXpPct', ranks: [15, 30, 50], fmt: (v) => `+${v}% XP from repeating quests` },
  INT: { name: 'Insight',       key: 'xpPct',      ranks: [5, 10, 15],  fmt: (v) => `+${v}% XP from every quest` },
  WIS: { name: 'Fortune',       key: 'goldPct',    ranks: [5, 10, 20],  fmt: (v) => `+${v}% gold from every quest` },
  CHA: { name: 'Silver Tongue', key: 'shopPct',    ranks: [5, 10, 15],  fmt: (v) => `${v}% off everything in the shop` },
};
const SKILL_COST = [1, 2, 3];          // points for rank 1, 2, 3
const SKILL_NEEDS = [12, 15, 20];      // ability score needed for rank 1, 2, 3
const RESPEC_COST = 100;

const skillPointsTotal = () => Math.max(0, state.hero.level - 1);
const skillPointsSpent = () => Object.values(state.skills).reduce((s, r) => s + SKILL_COST.slice(0, r).reduce((a, b) => a + b, 0), 0);
const skillPointsFree = () => skillPointsTotal() - skillPointsSpent();

/* ---------- Class passives & racial traits (always on) ---------- */
// add: bonus keys to add (statXp is per ability score)
const CLASS_PASSIVES = {
  Fighter:   { name: 'Battle Hardened',  desc: '+15% XP from Hard and Deadly quests.',              add: { hardXpPct: 15 } },
  Wizard:    { name: 'Arcane Scholar',   desc: '+20% XP from Intelligence quests.',                  add: { statXp: { INT: 20 } } },
  Rogue:     { name: 'Sticky Fingers',   desc: '+10% gold from every quest.',                        add: { goldPct: 10 } },
  Cleric:    { name: 'Blessed Body',     desc: '+20% XP from Constitution quests.',                  add: { statXp: { CON: 20 } } },
  Ranger:    { name: 'Tracker',          desc: '+6% chance of a loot chest.',                        add: { chestPts: 6 } },
  Paladin:   { name: 'Oathkeeper',       desc: 'Beating a deadline pays +50% XP instead of +25%.',   add: { deadlineXpPct: 25 } },
  Bard:      { name: 'Silver Voice',     desc: '10% off everything in the shop.',                    add: { shopPct: 10 } },
  Barbarian: { name: 'Brute Force',      desc: '+20% XP from Strength quests.',                      add: { statXp: { STR: 20 } } },
  Druid:     { name: 'Beast Friend',     desc: 'Your companion eats +1 snack every quest.',          add: { petFood: 1 } },
  Monk:      { name: 'Discipline',       desc: '+20% XP from repeating quests.',                     add: { dailyXpPct: 20 } },
  Sorcerer:  { name: 'Wild Surge',       desc: 'Critical hits on 19–20 (wider with a good weapon).', add: { critRange: 1 } },
  Warlock:   { name: 'Dark Bargain',     desc: '+25% boss bounty (XP & gold for slaying the boss).', add: { bossPct: 25 } },
};
const RACE_TRAITS = {
  human:     { name: 'Versatile',       desc: '+5% XP from every quest.',                  add: { xpPct: 5 } },
  elf:       { name: 'Keen Senses',     desc: '+3% chance of a loot chest.',               add: { chestPts: 3 } },
  dwarf:     { name: 'Stonehide',       desc: '+10% XP from Hard and Deadly quests.',      add: { hardXpPct: 10 } },
  halfling:  { name: 'Lucky',           desc: 'Roll a natural 1? You reroll it once.',     add: { lucky: 1 } },
  gnome:     { name: 'Tinkerer',        desc: '5% off everything in the shop.',            add: { shopPct: 5 } },
  orc:       { name: 'Relentless',      desc: '+10% XP from Strength quests.',             add: { statXp: { STR: 10 } } },
  goblin:    { name: 'Pocket Change',   desc: '+5% gold from every quest.',                add: { goldPct: 5 } },
  demonkin:  { name: 'Infernal Drive',  desc: 'Beating a deadline pays +15% more XP.',     add: { deadlineXpPct: 15 } },
  dragonkin: { name: 'Hoard Hunger',    desc: '+20% boss bounty.',                         add: { bossPct: 20 } },
  catfolk:   { name: "Cat's Grace",     desc: '+3 minutes of combo time.',                 add: { comboMin: 3 } },
};
// The Creator class (creator.js decides who may have it) gets every class's passive at once
CLASS_PASSIVES.Creator = { name: 'Architect of the Dungeon', desc: 'Every class passive at once: ' +
    CLASSES.map((c) => CLASS_PASSIVES[c].name).join(', ') + '.',
  add: CLASSES.reduce((all, c) => {
    for (const [k, v] of Object.entries(CLASS_PASSIVES[c].add)) {
      if (k === 'statXp') { all.statXp ||= {}; for (const [s, p] of Object.entries(v)) all.statXp[s] = (all.statXp[s] || 0) + p; }
      else all[k] = (all[k] || 0) + v;
    }
    return all;
  }, {}) };
const myPassive = () => CLASS_PASSIVES[state.hero.cls] || null;
const myTrait = () => RACE_TRAITS[state.avatar.race] || RACE_TRAITS.human;
function addBonus(b, add) {
  for (const [k, v] of Object.entries(add || {})) {
    if (k === 'statXp') for (const [s, p] of Object.entries(v)) b.statXp[s] += p;
    else b[k] += v;
  }
}

/* ---------- Everything added up ---------- */
// week: false = leave out this week's omen (for "your build" summaries)
function bonuses({ week = true } = {}) {
  const b = { xpPct: 0, goldPct: 0, bossPct: 0, critRange: 0, chestPts: 0, comboMin: 0, petFood: 0, dailyXpPct: 0, shopPct: 0,
    hardXpPct: 0, deadlineXpPct: 0, lucky: 0, statXp: { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 },
    deadlyXpPct: 0, earlyXpPct: 0, monsterChance: 0, monsterGoldPct: 0, petFoodMult: 1 }; // (weekly omens, focus.js)
  if (week && typeof weekMod === 'function') addBonus(b, weekMod().add);
  addBonus(b, myPassive()?.add);
  addBonus(b, myTrait().add);
  for (const id of Object.values(state.equip || {})) {
    const item = id && itemById(id);
    const perk = item && gearPerk(item);
    if (perk) b[perk.key] += perk.value;
  }
  for (const [stat, rank] of Object.entries(state.skills || {})) {
    const t = SKILL_TREE[stat];
    if (t && rank > 0) b[t.key] += t.ranks[rank - 1];
  }
  b.critRange = Math.min(2, b.critRange);
  b.comboMin = Math.min(15, b.comboMin);
  b.shopPct = Math.min(30, b.shopPct);
  return b;
}
const priceOf = (item) => Math.max(1, Math.round(item.price * (1 - bonuses().shopPct / 100)));

/* ---------- 2. Class abilities ---------- */
// buff: kept until used (uses = how many quests it lasts). Instant ones act right away.
const ABILITIES = {
  Fighter:   { icon: '⚔️', name: 'Action Surge',     desc: 'Your next 2 quests earn +50% XP and gold.', buff: { xp: 1.5, gold: 1.5, uses: 2 } },
  Wizard:    { icon: '🔮', name: 'Arcane Surge',     desc: 'Your next quest earns double XP.', buff: { xp: 2, uses: 1 } },
  Rogue:     { icon: '🗡️', name: 'Vanish',           desc: 'Your most urgent deadline slips back 24 hours, no questions asked.', instant: 'vanish' },
  Cleric:    { icon: '✨', name: 'Sanctuary',        desc: 'Shield your streak: it survives one missed day.', instant: 'shield' },
  Ranger:    { icon: '🏹', name: "Hunter's Mark",    desc: 'Your next quest is guaranteed to drop a loot chest.', buff: { chest: true, uses: 1 } },
  Paladin:   { icon: '🛡️', name: 'Divine Smite',     desc: 'Your next quest is an automatic critical hit (double rewards).', buff: { crit: true, uses: 1 } },
  Bard:      { icon: '🎻', name: 'Inspiration',      desc: 'Your next quest earns double gold.', buff: { gold: 2, uses: 1 } },
  Barbarian: { icon: '🪓', name: 'Rage',             desc: 'Your next 3 quests earn +30% XP.', buff: { xp: 1.3, uses: 3 } },
  Druid:     { icon: '🌿', name: "Nature's Bounty",  desc: 'Your companion gets a feast: +8 snacks.', instant: 'feast' },
  Monk:      { icon: '👊', name: 'Flurry of Blows',  desc: 'Start a combo: your next quest (within 10 min) counts as ×3.', instant: 'flurry' },
  Sorcerer:  { icon: '🌀', name: 'Wild Magic',       desc: 'Your next quest rolls with advantage (two d20s, keep the higher).', buff: { adv: true, uses: 1 } },
  Warlock:   { icon: '👁️', name: 'Eldritch Pact',    desc: 'Gold from the void: +10 gold per hero level, right now.', instant: 'pact' },
};
const isCreatorCls = () => state.hero.cls === 'Creator';
// The Creator has all 12; everyone else has their class's one
const myAbilityKeys = () => (isCreatorCls() ? CLASSES : [state.hero.cls]);
const myAbility = (cls) => ABILITIES[cls] || ABILITIES[state.hero.cls] || ABILITIES.Fighter;
const abilityReady = (cls) => (isCreatorCls() ? state.ability.used?.[cls || CLASSES[0]] !== dayKey() : state.ability.day !== dayKey());
const creatorReadyCount = () => CLASSES.filter((c) => abilityReady(c)).length;

function soonestDeadlineQuest() {
  return state.quests.filter((q) => !q.done && q.due && !repeatOf(q))
    .sort((a, b) => a.due - b.due)[0] || null;
}

function useAbility(cls) {
  if (!isCreatorCls()) cls = state.hero.cls;
  else if (!ABILITIES[cls]) return;
  if (!abilityReady(cls)) return;
  const ab = myAbility(cls);
  let msg = '';
  switch (ab.instant) {
    case 'vanish': {
      const q = soonestDeadlineQuest();
      if (!q) { toast('No deadlines to dodge right now. Save it for later.'); return; }
      q.due = Number(q.due) + 24 * 3.6e6;
      msg = `"${q.title}" is now due a day later. Nobody saw a thing.`;
      break;
    }
    case 'shield':
      if (state.streakShield) { toast('Your streak is already shielded.'); return; }
      state.streakShield = true;
      msg = 'Your streak is shielded. Miss a day and it will hold.';
      break;
    case 'feast':
      feedPet(8);
      msg = `${petName()} feasts! (+8 snacks)`;
      break;
    case 'flurry':
      state.combo = { n: Math.max(state.combo.n, 2), last: Date.now() };
      msg = 'Combo started! Finish a quest within 10 minutes.';
      break;
    case 'pact': {
      const g = state.hero.level * 10;
      state.hero.gold += g;
      msg = `The void pays out: +${g} 🪙`;
      break;
    }
    default: {
      // A second buff while one is waiting (Creator only) stacks onto it
      const old = state.ability.buff, nb = { cls, ...ab.buff };
      state.ability.buff = old ? { cls, uses: Math.max(old.uses, nb.uses),
        xp: Math.min(2, (old.xp || 1) * (nb.xp || 1)), gold: Math.min(2, (old.gold || 1) * (nb.gold || 1)),
        chest: old.chest || nb.chest, crit: old.crit || nb.crit, adv: old.adv || nb.adv } : nb;
      msg = `${ab.name} is ready: ${ab.desc}`;
    }
  }
  if (isCreatorCls()) state.ability.used = { ...(state.ability.used || {}), [cls]: dayKey() };
  else state.ability.day = dayKey();
  state.counters.abilitiesUsed += 1;
  abilityFx();
  toast(`${ab.icon} ${msg}`);
  checkAchievements();
  save(); render();
  if (ab.instant === 'flurry' && typeof renderCombo === 'function') renderCombo(true);
  if (ab.instant === 'pact') bumpChip('#hud-gold');
}

function abilityFx() {
  const el = $('#ability-bar');
  if (!el) return;
  const r = el.getBoundingClientRect();
  burst(r.left + 40, r.top + r.height / 2, { count: 50, colors: ['#9fd8ff', '#b57bff', '#fff'], power: 9 });
  navigator.vibrate?.([20, 40, 20]);
  if (!state.settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + 0.02;
    [523, 659, 784, 1047].forEach((f, i) => tone(audioCtx, { freq: f, start: t0 + i * 0.07, len: 0.25, type: 'triangle', vol: 0.07 }));
    tone(audioCtx, { freq: 220, start: t0, len: 0.5, type: 'sawtooth', vol: 0.03, slideTo: 880, filter: 1800 });
  } catch (err) { /* no audio */ }
}

// Called by completeQuest() BEFORE the roll. Takes one use of the active buff.
function takeBuff() {
  const b = state.ability.buff;
  if (!b) return null;
  const used = { ...b };
  b.uses -= 1;
  if (b.uses <= 0) state.ability.buff = null;
  return used;
}
// Un-checking the quest gives the use back
function giveBackBuff(cls) {
  const def = ABILITIES[cls];
  if (!def || !def.buff) return;
  const b = state.ability.buff;
  if (b && b.cls === cls) b.uses += 1;
  else if (!b) state.ability.buff = { cls, ...def.buff, uses: 1 };
}

function renderAbility() {
  const el = $('#ability-bar');
  if (!el) return;
  if (isCreatorCls()) return renderCreatorAbilities(el);
  const ab = myAbility();
  const buff = state.ability.buff;
  const ready = abilityReady();
  let status, action = '';
  if (buff) {
    const def = ABILITIES[buff.cls] || ab;
    status = `<b>${def.name}</b> is active${buff.uses > 1 ? ` (${buff.uses} quests left)` : ': it kicks in on your next quest'}.`;
  } else if (ready) {
    status = ab.desc;
    action = `<button type="button" class="btn btn-gold ability-use" data-action="use-ability">Use</button>`;
  } else {
    status = `Used today. Ready again tomorrow.`;
  }
  el.className = `ability-bar ${buff ? 'active' : ready ? 'ready' : 'spent'}`;
  el.innerHTML = `
    <span class="ability-icon" aria-hidden="true">${ab.icon}</span>
    <span class="ability-text"><span class="ability-name">${state.hero.cls} ability · ${ab.name}</span>
      <span class="ability-desc">${status}</span></span>${action}`;
}

// The Creator's bar: all 12 class abilities, each once a day
function renderCreatorAbilities(el) {
  const buff = state.ability.buff, left = creatorReadyCount();
  const status = buff ? `<b>${ABILITIES[buff.cls].name}</b> is active${buff.uses > 1 ? ` (${buff.uses} quests left)` : ': it kicks in on your next quest'}.`
    : left ? `Every class's power, once a day each. ${left} of ${CLASSES.length} ready.` : 'All used today. Ready again tomorrow.';
  el.className = `ability-bar creator-abilities ${buff ? 'active' : left ? 'ready' : 'spent'}`;
  el.innerHTML = `
    <span class="ability-text"><span class="ability-name">✦ Creator abilities</span><span class="ability-desc">${status}</span></span>
    <div class="creator-ab-grid">${CLASSES.map((c) => {
      const a = ABILITIES[c], ready = abilityReady(c);
      return `<button type="button" class="creator-ab ${ready ? '' : 'used'}" data-action="use-ability" data-cls="${c}" ${ready ? '' : 'disabled'}
        title="${c}: ${a.name}. ${a.desc}" aria-label="${c} ability ${a.name}${ready ? '' : ' (used today)'}"><span>${a.icon}</span><small>${a.name}</small></button>`;
    }).join('')}</div>`;
}

/* ---------- 3. Skill tree UI ---------- */
function buySkill(stat, rank) {
  const t = SKILL_TREE[stat];
  const cur = state.skills[stat] || 0;
  if (!t || rank !== cur + 1 || rank > 3) return;
  const cost = SKILL_COST[rank - 1];
  if (skillPointsFree() < cost) { toast(`You need ${cost} skill point${cost > 1 ? 's' : ''}. Level up to earn more.`); return; }
  const score = statScore(state.stats[stat]);
  if (score < SKILL_NEEDS[rank - 1]) { toast(`Needs ${stat} ${SKILL_NEEDS[rank - 1]}. Complete more ${STATS[stat].name} quests.`); return; }
  state.skills[stat] = rank;
  playSound('buy');
  toast(`🌟 ${t.name} rank ${rank}: ${t.fmt(t.ranks[rank - 1])}`);
  checkAchievements();
  save(); render();
}

function respecSkills() {
  if (!skillPointsSpent()) return;
  if (state.hero.gold < RESPEC_COST) { toast(`Resetting costs ${RESPEC_COST} 🪙.`); return; }
  if (!confirm(`Reset all skills for ${RESPEC_COST} gold? You get every point back.`)) return;
  state.hero.gold -= RESPEC_COST;
  state.skills = { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 };
  save(); render();
}

function renderSkillTree() {
  const el = $('#skill-tree');
  if (!el) return;
  const free = skillPointsFree();
  const rows = Object.entries(SKILL_TREE).map(([stat, t]) => {
    const rank = state.skills[stat] || 0;
    const score = statScore(state.stats[stat]);
    const nodes = t.ranks.map((v, i) => {
      const r = i + 1;
      const owned = rank >= r;
      const next = rank + 1 === r;
      const meets = score >= SKILL_NEEDS[i];
      const afford = free >= SKILL_COST[i];
      const cls = owned ? 'owned' : next && meets && afford ? 'buyable' : next ? 'next' : 'locked';
      const why = owned ? 'Learned' : !meets ? `Needs ${stat} ${SKILL_NEEDS[i]}` : `${SKILL_COST[i]} pt${SKILL_COST[i] > 1 ? 's' : ''}`;
      return `<button type="button" class="skill-node ${cls}" data-action="buy-skill" data-stat="${stat}" data-rank="${r}"
          ${owned || !next ? 'disabled' : ''} aria-label="${t.name} rank ${r}: ${t.fmt(v)}. ${why}">
          <span class="skill-rank">${'I'.repeat(r)}</span><span class="skill-val">${t.fmt(v).split(' ')[0]}</span><span class="skill-why">${why}</span>
        </button>`;
    }).join('<span class="skill-link" aria-hidden="true"></span>');
    return `
      <div class="skill-branch" style="--stat-color:${STATS[stat].color}">
        <div class="skill-head"><span>${STATS[stat].icon} <b>${t.name}</b> <span class="skill-stat">${stat} ${score}</span></span></div>
        <div class="skill-sub">${rank ? t.fmt(t.ranks[rank - 1]) : 'Not learned yet'}</div>
        <div class="skill-nodes">${nodes}</div>
      </div>`;
  }).join('');
  el.innerHTML = `
    <div class="skill-points"><span>🌟 <b>${free}</b> skill point${free === 1 ? '' : 's'} to spend</span>
      ${skillPointsSpent() ? `<button type="button" class="btn skill-respec" data-action="respec-skills">↺ Reset (${RESPEC_COST} 🪙)</button>` : ''}</div>
    <p class="hint">You earn 1 point each level. Higher ranks need a higher ability score, so do quests of that type.</p>
    ${rows}`;
}

/* ---------- Gear bonus summary (Hero + Shop) ---------- */
function bonusSummary() {
  const b = bonuses({ week: false });
  const parts = [];
  if (b.xpPct) parts.push(`📈 +${b.xpPct}% XP`);
  if (b.goldPct) parts.push(`💰 +${b.goldPct}% gold`);
  if (b.bossPct) parts.push(`💀 +${b.bossPct}% boss bounty`);
  if (b.critRange) parts.push(`🎯 crits on ${20 - b.critRange}+`);
  if (b.chestPts) parts.push(`🎁 +${b.chestPts}% chests`);
  if (b.comboMin) parts.push(`🔗 +${b.comboMin}m combo`);
  if (b.petFood) parts.push(`🍖 +${b.petFood} snack${b.petFood > 1 ? "s" : ""}`);
  if (b.dailyXpPct) parts.push(`🔁 +${b.dailyXpPct}% repeat XP`);
  if (b.shopPct) parts.push(`🏷️ ${b.shopPct}% off`);
  if (b.hardXpPct) parts.push(`⚔️ +${b.hardXpPct}% hard-quest XP`);
  if (b.deadlineXpPct) parts.push(`⏱ +${b.deadlineXpPct}% deadline XP`);
  for (const [s, v] of Object.entries(b.statXp)) if (v) parts.push(`${STATS[s].icon} +${v}% ${s} XP`);
  if (b.lucky) parts.push('🍀 lucky rerolls');
  return parts.join(' · ');
}
function renderBonusSummary() {
  const s = bonusSummary();
  for (const el of document.querySelectorAll('.bonus-summary')) { el.textContent = s; el.hidden = !s; }
}

function renderTraits() {
  const el = $('#traits');
  if (!el) return;
  const p = myPassive(), r = myTrait(), ab = myAbility();
  const race = RACES[state.avatar.race] || RACES.human;
  el.innerHTML = (isCreatorCls()
    ? `<div class="trait"><span class="trait-icon">✦</span><div><div class="trait-kind">Creator abilities · each once a day</div>
      <b>All ${CLASSES.length} class abilities</b><div class="trait-desc">${CLASSES.map((c) => `${ABILITIES[c].icon} ${ABILITIES[c].name}`).join(' · ')}</div></div></div>`
    : `<div class="trait"><span class="trait-icon">${ab.icon}</span><div><div class="trait-kind">${esc(state.hero.cls)} ability · once a day</div>
      <b>${ab.name}</b><div class="trait-desc">${ab.desc}</div></div></div>`) + `
    ${p ? `<div class="trait"><span class="trait-icon">⭐</span><div><div class="trait-kind">${esc(state.hero.cls)} passive · always on</div>
      <b>${p.name}</b><div class="trait-desc">${p.desc}</div></div></div>` : ''}
    <div class="trait"><span class="trait-icon">${race.icon}</span><div><div class="trait-kind">${race.label} trait · always on</div>
      <b>${r.name}</b><div class="trait-desc">${r.desc}</div></div></div>`;
}

function renderSkills() {
  renderTraits();
  renderAbility();
  renderSkillTree();
  renderBonusSummary();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const a = t.dataset.action;
  if (a === 'use-ability') useAbility(t.dataset.cls);
  else if (a === 'buy-skill') buySkill(t.dataset.stat, Number(t.dataset.rank));
  else if (a === 'respec-skills') respecSkills();
});

render(); // shop prices and gear text now include skills and perks
