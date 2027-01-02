'use strict';
/* ==========================================================
   TASKCRAWLER — app.js (the main game engine)
   Script load order (see index.html):
     avatar.js  → hero art + shop catalog
     bosses.js  → weekly boss battles
     app.js     → everything else + startup  (this file)

   Sections:
     1. GAME DATA     – stats, difficulties, achievements, quips
     2. STATE         – your save file (localStorage)
     3. GAME RULES    – XP, levels, dice, streaks, gear bonus
     4. THREAT LEVELS – deadline danger meter
     5. ACTIONS       – complete/add/delete things, shop, avatar
     6. RENDERING     – turning state into HTML
     7. EFFECTS       – popups, particles, floating text, sounds
     8. WIRING        – event listeners & startup
   Core pattern: change `state` → save() → render().
   ========================================================== */

// The version shown at the bottom of Settings (and sent with bug reports).
// Bump it whenever you upload a new version, e.g. 1.1.0 → 1.1.1 for fixes, 1.2.0 for new features.
const APP_VERSION = '0.72'; // beta

// Remember the last few errors so a bug report can include them
window.RECENT_ERRORS = [];
const rememberError = (text) => { RECENT_ERRORS.push(`${new Date().toISOString()} ${text}`.slice(0, 400)); if (RECENT_ERRORS.length > 20) RECENT_ERRORS.shift(); };
window.addEventListener('error', (e) => rememberError(`${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => rememberError(`Promise: ${e.reason && (e.reason.message || e.reason)}`));

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ==========================================================
   1. GAME DATA
   ========================================================== */
const STATS = {
  STR: { name: 'Strength',     icon: '💪', color: '#e5533d', hint: 'exercise, physical work' },
  DEX: { name: 'Dexterity',    icon: '🗝️', color: '#5cbf60', hint: 'chores, errands, crafts' },
  CON: { name: 'Constitution', icon: '🛡️', color: '#ff9f43', hint: 'health, sleep, food' },
  INT: { name: 'Intelligence', icon: '📜', color: '#42a5f5', hint: 'study, work, reading' },
  WIS: { name: 'Wisdom',       icon: '🔮', color: '#b57bff', hint: 'mindfulness, money, planning' },
  CHA: { name: 'Charisma',     icon: '🎭', color: '#ec5f9a', hint: 'social, family, creative' },
};

const DIFFICULTIES = {
  trivial: { label: 'Trivial', xp: 5,   gold: 2 },
  easy:    { label: 'Easy',    xp: 10,  gold: 4 },
  medium:  { label: 'Medium',  xp: 25,  gold: 8 },
  hard:    { label: 'Hard',    xp: 50,  gold: 15 },
  deadly:  { label: 'Deadly',  xp: 100, gold: 30 },
};

/* Fair play: a new quest can't be struck the moment it's made, so making a
   pile of quests and ticking them straight away earns nothing extra.
   Minutes to wait after creating a quest (or raising its difficulty). */
const READY_DELAY = { trivial: 1, easy: 2, medium: 5, hard: 10, deadly: 15 };
// Minutes a chunk takes, read from its label: "15 min", "1 hour", "30m"…
function chunkMinutes(label) {
  const m = String(label || '').match(/(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/i);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  return Math.min(240, /^h/i.test(m[2]) ? n * 60 : n);
}
// When the quest (or its next chunk) can be struck
function questReadyAt(q) {
  let at = (q.diffAt || q.createdAt || 0) + (READY_DELAY[q.difficulty] || 0) * 6e4;
  const gap = q.steps > 1 && q.stepAt ? chunkMinutes(q.chunk) : 0; // only timed chunks ("15 min") have a wait between them
  if (gap) at = Math.max(at, q.stepAt + gap * 6e4);
  return at;
}
const readyIn = (q) => Math.max(0, questReadyAt(q) - Date.now());

/* Deadline penalties (Settings → Comfort & focus: Normal, Gentle = half, or Off)
   1. Late fee: when a deadline passes, a gold fee by difficulty (never more than 10% of your gold).
   2. Late rewards: finishing late pays -25% XP and gold (-50% once it's 3+ days late).
   3. Deadline curse: while quests sit overdue, every quest pays -5% XP per overdue quest (max -20%).
   Rescheduling or finishing an overdue quest lifts its curse. */
const LATE_FEE = { trivial: 2, easy: 5, medium: 10, hard: 20, deadly: 40 };
const penaltyScale = () => ({ normal: 1, gentle: 0.5, off: 0 }[state.settings.penalties] ?? 1);
const isOverdue = (q) => !q.done && !q.daily && q.due && q.due <= Date.now();
// Deadlines that passed before penalties existed (older saves) are let off
const penalized = (q) => isOverdue(q) && q.due > (state.penaltyFrom || 0);
function lateFactor(q) {
  const k = penaltyScale();
  if (!k || !q.due || q.due <= (state.penaltyFrom || 0)) return 1;
  const days = (Date.now() - q.due) / 864e5;
  return 1 - (days >= 3 ? 0.5 : 0.25) * k;
}
function curseInfo(except) {
  const n = state.quests.filter((q) => q !== except && penalized(q)).length;
  return { n, pct: Math.round(Math.min(20, 5 * n) * penaltyScale()) };
}
// Runs every second (updateThreats): charge each newly overdue quest its late fee, once
function chargeLateFees() {
  const k = penaltyScale();
  const due = state.quests.filter((q) => penalized(q) && !q.feeAt);
  if (!due.length) return;
  let total = 0;
  for (const q of due) {
    q.feeAt = Date.now();
    const fee = Math.min(Math.round(LATE_FEE[q.difficulty] * k), Math.floor(state.hero.gold * 0.1));
    q.fee = fee > 0 ? fee : undefined;
    state.hero.gold -= Math.max(0, fee);
    total += Math.max(0, fee);
  }
  state.counters.lateFees = (state.counters.lateFees || 0) + total;
  save(); render();
  if (!k) return;
  const names = due.length === 1 ? `"${due[0].title}"` : `${due.length} quests`;
  toast(total
    ? (state.settings.gentle ? `💸 ${names} went past due: ${total} gold late fee. Finish or reschedule to lift the curse.`
                             : `💸 ${names} slipped past the deadline! The Tax Goblin took ${total} gold, and a curse settles on your log.`)
    : `⚠️ ${names} went past due. Your purse was empty, so no fee, but the deadline curse is on.`);
}
const fmtWait = (ms) => { const m = Math.ceil(ms / 6e4); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

const CLASSES = ['Fighter', 'Wizard', 'Rogue', 'Cleric', 'Ranger', 'Paladin',
                 'Bard', 'Barbarian', 'Druid', 'Monk', 'Sorcerer', 'Warlock'];

const LOOT = {
  bronze:    { label: 'Bronze Loot Box',    gold: 10 },
  silver:    { label: 'Silver Loot Box',    gold: 25 },
  gold:      { label: 'Gold Loot Box',      gold: 50 },
  legendary: { label: 'Legendary Loot Box', gold: 150 },
};

const ACHIEVEMENTS = [
  { id: 'first_blood', icon: '🗡️', tier: 'bronze', name: 'First Blood',
    desc: 'Complete your first quest.',
    quip: 'You did a thing. One whole thing. The dungeon is... mildly impressed.',
    test: (s) => s.counters.questsDone >= 1 },
  { id: 'first_chest', icon: '🎁', tier: 'bronze', name: 'Finders Keepers',
    desc: 'Open your first loot chest.',
    quip: 'It was not a mimic. This time.',
    test: (s) => s.counters.chestsOpened >= 1 },
  { id: 'legend_chest', icon: '👑', tier: 'legendary', name: 'Jackpot of the Deep',
    desc: 'Open a Legendary chest.',
    quip: 'The dungeon checks its pockets. Something is definitely missing.',
    test: (s) => s.counters.legendaryChests >= 1 },
  { id: 'combo_5', icon: '🔥', tier: 'gold', name: 'Chain Reaction',
    desc: 'Reach a ×5 combo.',
    quip: 'Five quests, no breaks. Your to-do list is filing a complaint.',
    test: (s) => s.counters.bestCombo >= 5 },
  { id: 'monster_5', icon: '🗡️', tier: 'silver', name: 'Pest Control',
    desc: 'Defeat 5 wandering monsters.',
    quip: 'The Sock Wraith union has filed a formal complaint.',
    test: (s) => s.counters.monstersSlain >= 5 },
  { id: 'floor_10', icon: '🕳️', tier: 'gold', name: 'Into the Depths',
    desc: 'Reach floor 10 of the Descent.',
    quip: 'Ten floors down. The wifi is terrible but the loot is great.',
    test: (s) => s.dungeon.floor >= 10 },
  { id: 'floor_30', icon: '🌋', tier: 'legendary', name: 'Deep Delver',
    desc: 'Reach floor 30 of the Descent.',
    quip: 'Thirty days of showing up. The dungeon is starting to respect you.',
    test: (s) => s.dungeon.floor >= 30 },
  { id: 'pet_hatch', icon: '🐣', tier: 'bronze', name: 'It\'s Alive!',
    desc: 'Hatch your companion\'s egg.',
    quip: 'Congratulations, you are now responsible for a small dungeon creature.',
    test: (s) => s.companion.grown >= 1 || (s.counters.petsGrown || 0) >= 1 },
  { id: 'pet_grown', icon: '🐉', tier: 'gold', name: 'Fully Grown',
    desc: 'Raise your companion to its final stage.',
    quip: 'It still sleeps on your quest log. It is now much heavier.',
    test: (s) => s.companion.grown >= 3 || (s.counters.petsGrown || 0) >= 3 },
  { id: 'ability_10', icon: '🌀', tier: 'silver', name: 'Signature Move',
    desc: 'Use your class ability 10 times.',
    quip: 'You have a move now. You will not stop talking about it.',
    test: (s) => s.counters.abilitiesUsed >= 10 },
  { id: 'skill_max', icon: '🌟', tier: 'gold', name: 'Specialist',
    desc: 'Max out any branch of the skill tree.',
    quip: 'You are now extremely good at exactly one thing. Classic adventurer.',
    test: (s) => Object.values(s.skills).some((r) => r >= 3) },
  { id: 'focus_5', icon: '🕯️', tier: 'silver', name: 'Torchbearer',
    desc: 'Finish 5 focus expeditions.',
    quip: 'You stared at one thing for a long time. In this economy? Impressive.',
    test: (s) => s.counters.expeditions >= 5 },
  { id: 'focus_600', icon: '🧘', tier: 'legendary', name: 'The Deep Focus',
    desc: 'Spend 10 hours on focus expeditions.',
    quip: 'Ten hours in the corridor. The torches know your name now.',
    test: (s) => s.counters.focusMinutes >= 600 },
  { id: 'raid_1', icon: '🛡️', tier: 'gold', name: 'Raid Night',
    desc: 'Defeat a raid boss with your party.',
    quip: 'Nothing bonds a party like hitting something enormous together.',
    test: (s) => s.counters.raidsWon >= 1 },
  { id: 'league_gold', icon: '🥇', tier: 'gold', name: 'Gold Standard',
    desc: 'Reach the Gold League.',
    quip: 'You are now officially better than the goblins in Silver.',
    test: (s) => s.league.best >= 2 },
  { id: 'quests_10', icon: '👺', tier: 'silver', name: 'Productive Little Goblin',
    desc: 'Complete 10 quests.',
    quip: 'Ten tasks down. Your ancestors are watching. Most of them are confused, but watching.',
    test: (s) => s.counters.questsDone >= 10 },
  { id: 'quests_50', icon: '⚒️', tier: 'gold', name: 'Grind Lord',
    desc: 'Complete 50 quests.',
    quip: 'Fifty quests. At this point your to-do list is afraid of YOU.',
    test: (s) => s.counters.questsDone >= 50 },
  { id: 'quests_100', icon: '👑', tier: 'legendary', name: 'Centurion of Chores',
    desc: 'Complete 100 quests.',
    quip: 'One hundred. The System has run out of sarcasm and is now just quietly proud. Do not tell anyone.',
    test: (s) => s.counters.questsDone >= 100 },
  { id: 'nat_20', icon: '🎯', tier: 'silver', name: 'Nat 20!',
    desc: 'Roll a Nat 20 when completing a quest.',
    quip: 'The dice gods smiled upon you. Do not get used to it.',
    test: (s) => s.counters.crits >= 1 },
  { id: 'nat_1', icon: '💀', tier: 'bronze', name: 'Critical Fumble',
    desc: 'Roll a Nat 1 when completing a quest.',
    quip: 'You finished the task and STILL failed the roll. Genuinely impressive. Here is a consolation prize.',
    test: (s) => s.counters.fumbles >= 1 },
  { id: 'dragonslayer', icon: '🐉', tier: 'gold', name: 'Dragonslayer',
    desc: 'Complete a Deadly quest.',
    quip: 'You looked the big scary task in the eye and hit it until it stopped moving.',
    test: (s) => s.counters.deadlyDone >= 1 },
  { id: 'clutch', icon: '⏱️', tier: 'silver', name: 'Clutch Play',
    desc: 'Finish a quest with less than 1 hour before its deadline.',
    quip: 'Cutting it close is a lifestyle, and you are THRIVING. Barely.',
    test: (s) => s.counters.clutch >= 1 },
  { id: 'on_time_10', icon: '🕰️', tier: 'gold', name: 'Punctual Menace',
    desc: 'Beat 10 deadlines.',
    quip: 'Ten deadlines, beaten. Clocks now flinch when you walk by.',
    test: (s) => s.counters.onTime >= 10 },
  { id: 'goal_1', icon: '🏹', tier: 'silver', name: 'Goal Getter',
    desc: 'Conquer your first campaign goal.',
    quip: 'You set a goal AND finished it? Do you know how rare that is down here?',
    test: (s) => s.counters.goalsDone >= 1 },
  { id: 'goal_5', icon: '🏰', tier: 'gold', name: 'Siege Master',
    desc: 'Conquer 5 campaign goals.',
    quip: 'Five goals toppled. Somewhere, a motivational poster just shed a single tear.',
    test: (s) => s.counters.goalsDone >= 5 },
  { id: 'boss_1', icon: '⚔️', tier: 'gold', name: 'Giant Slayer',
    desc: 'Defeat a weekly boss.',
    quip: 'The boss is down. The crowd goes wild. (There is no crowd. It is just the System. But it is cheering.)',
    test: (s) => s.counters.bossesDefeated >= 1 },
  { id: 'boss_4', icon: '🗡️', tier: 'legendary', name: 'Boss Rush',
    desc: 'Defeat 4 weekly bosses.',
    quip: 'Four bosses. The other bosses have started taking the stairs to avoid you.',
    test: (s) => s.counters.bossesDefeated >= 4 },
  { id: 'level_5', icon: '⭐', tier: 'silver', name: 'Mid-Floor Menace',
    desc: 'Reach level 5.',
    quip: 'Level 5. You are now dangerous enough to mildly inconvenience a boss.',
    test: (s) => s.hero.level >= 5 },
  { id: 'level_10', icon: '🌟', tier: 'legendary', name: 'Boss Material',
    desc: 'Reach level 10.',
    quip: 'Level 10. The monsters have started a support group about you.',
    test: (s) => s.hero.level >= 10 },
  { id: 'streak_3', icon: '🔥', tier: 'bronze', name: 'On a Roll',
    desc: 'Complete quests 3 days in a row.',
    quip: 'Three days straight. Consistency: the rarest loot of all.',
    test: (s) => s.counters.bestStreak >= 3 },
  { id: 'streak_7', icon: '☄️', tier: 'gold', name: 'A Week Without Dying',
    desc: 'Complete quests 7 days in a row.',
    quip: 'Seven days. Most crawlers do not survive seven days. You did chores through it.',
    test: (s) => s.counters.bestStreak >= 7 },
  { id: 'gold_100', icon: '💰', tier: 'bronze', name: 'Hoard (Starter Size)',
    desc: 'Hold 100 gold at once.',
    quip: '100 gold. Not exactly a dragon hoard. More of a lizard hoard.',
    test: (s) => s.hero.gold >= 100 },
  { id: 'shopper', icon: '🛍️', tier: 'bronze', name: 'Retail Therapy',
    desc: 'Buy your first piece of gear.',
    quip: 'Your first purchase. The shopkeeper is already planning his retirement.',
    test: (s) => s.counters.purchases >= 1 },
  { id: 'fully_kitted', icon: '🧥', tier: 'gold', name: 'Fully Kitted',
    desc: 'Equip something in all six gear slots.',
    quip: 'Head to toe in loot. And a pet. You are a walking inventory screen.',
    test: (s) => Object.values(s.equip).filter(Boolean).length === 6 },
  { id: 'legendary_gear', icon: '✨', tier: 'legendary', name: 'Main Character Energy',
    desc: 'Own a Legendary item.',
    quip: 'Legendary gear. The lighting in every room now follows you around.',
    test: (s) => s.inventory.some((id) => itemById(id)?.rarity === 'legendary') },
  { id: 'relic_hunter', icon: '💀', tier: 'gold', name: 'Relic Hunter',
    desc: 'Get a Boss Relic from a defeated boss.',
    quip: 'You looted a boss. The boss would like it back. The boss is not in a position to argue.',
    test: (s) => s.inventory.some((id) => itemById(id)?.bossOnly) },
  { id: 'relic_set', icon: '👑', tier: 'legendary', name: 'Full Relic Set',
    desc: 'Collect all six Boss Relics.',
    quip: 'Every relic, every slot. You are now the thing bosses tell scary stories about.',
    test: (s) => ITEMS.filter((i) => i.bossOnly).every((i) => s.inventory.includes(i.id)) },
  { id: 'well_rounded', icon: '🎲', tier: 'gold', name: 'Well-Rounded',
    desc: 'Train all six stats at least once.',
    quip: 'Strong, smart, charming AND hydrated? Leave some stats for the rest of us.',
    test: (s) => Object.values(s.stats).every((v) => v > 0) },
  { id: 'night_owl', icon: '🦉', tier: 'bronze', name: 'Sleep Is for NPCs',
    desc: 'Complete a quest between midnight and 4 AM.',
    quip: 'It is the middle of the night. Go to bed. ...After you claim your loot.',
    test: (s) => s.counters.nightOwl === true },
];

const QUIPS = {
  questAdded: [
    'New quest logged. The dungeon notes your optimism.',
    'Quest accepted. No refunds.',
    'Logged. The System will be watching. Closely.',
    'Quest added. Try not to die. Metaphorically.',
  ],
  deadlineAdded: [
    'Deadline set. The threat meter is now watching you. So is the System.',
    'A deadline! How brave. The clock has been notified and it is smiling.',
  ],
  goalAdded: [
    'Campaign begun. Long-term planning? Who ARE you?',
    'Goal registered. The System has placed a small bet against you. Prove it wrong.',
  ],
  abandoned: [
    'Quest abandoned. The System judges you silently. ...Not that silently.',
    'Deleted. We will never speak of this again.',
  ],
  late: [
    'Late, but done. The System grudgingly accepts your offering.',
    'Overdue completion logged. Better late than eaten by the deadline.',
  ],
  levelUp: [
    'Your stats have increased. Your ego, regrettably, has also increased.',
    'Congratulations! You are now slightly harder to kill.',
    'Level up! The monsters on this floor have been notified and are upset.',
  ],
  goalDone: [
    'A campaign goal, conquered. Bards will sing of this. Badly, but they will sing.',
    'You actually did it. The System had to double-check the math.',
    'Goal complete. Somewhere a tavern just named a sandwich after you.',
  ],
  shopkeeper: [
    'Mordrin the Mildly Honest says: "Welcome, welcome! Everything is on sale. Nothing is refundable."',
    'Mordrin the Mildly Honest says: "That helmet? Barely used. The previous owner? Do not ask."',
    'Mordrin the Mildly Honest says: "Gold first. Questions never."',
    'Mordrin the Mildly Honest says: "Better gear means more gold. More gold means more gear. It is called the economy."',
  ],
};

/* ==========================================================
   2. STATE
   ========================================================== */
const SAVE_KEY = 'questlog.save.v1';
const EMPTY_EQUIP = { head: null, body: null, weapon: null, offhand: null, back: null, pet: null };

function freshState() {
  return {
    hero: { name: 'Crawler', cls: 'Fighter', level: 1, xp: 0, gold: 0, locked: false }, // locked = name & class chosen for good
    stats: { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 },
    quests: [],
    goals: [],
    achievements: {},
    goalTrophies: [],
    avatar: { ...DEFAULT_LOOK },
    equip: { ...EMPTY_EQUIP },
    inventory: [],
    boss: null,
    bossHistory: [],
    chests: [],                 // unopened loot chests (play.js)
    combo: { n: 0, last: 0 },   // combo meter (play.js)
    monster: null, monsterDay: null,                      // wandering monster (world.js)
    dungeon: { floor: 0, lastDay: null },                 // the Descent (world.js)
    companion: { name: 'Gloomling', food: 0, lastFed: 0, grown: 0 }, // growing pet (world.js)
    skills: { STR: 0, DEX: 0, CON: 0, INT: 0, WIS: 0, CHA: 0 },  // skill tree ranks (skills.js)
    ability: { day: null, buff: null },                   // daily class ability (skills.js)
    streakShield: false,                                   // Cleric's Sanctuary
    freezes: 1,
    penaltyFrom: Date.now(),                               // deadline penalties only count deadlines after this                                            // streak freezes (kind.js): each covers one missed day
    lowDay: null,                                          // "low-energy day" switched on (day key)
    petGrowth: {},                                         // snacks eaten by each pet you own (world.js)
    focus: null,                                           // running focus expedition (focus.js)
    seenWeekMod: null,                                     // last week whose omen was announced (focus.js)
    league: { week: null, xp: 0, tier: 0, best: 0, pending: null, last: null }, // weekly league (social.js)
    raid: { code: null, week: null, dmg: 0, claimed: null },                     // party raid (social.js)
    counters: {
      questsDone: 0, goalsDone: 0, deadlyDone: 0, crits: 0, fumbles: 0,
      totalXp: 0, streak: 0, bestStreak: 0, lastActiveDay: null, nightOwl: false,
      onTime: 0, late: 0, clutch: 0, purchases: 0, bossesDefeated: 0,
      chestsOpened: 0, legendaryChests: 0, bestCombo: 0, monstersSlain: 0, abilitiesUsed: 0, petsGrown: 0, expeditions: 0, focusMinutes: 0, raidsWon: 0,
    },
    settings: { sound: true, useCustomBody: true, remind: '60', nudges: true, leaderboard: true, voice: true,
                calm: false, gentle: false, topThree: false, timeCheck: '0', restDays: [], penalties: 'normal' },
    welcomed: false,
    updatedAt: 0, // when this save last changed (used by account sync in cloud.js)
  };
}

// Fill in any fields missing from a save (e.g. one made by an older version of the app)
function mergeSave(saved) {
  const d = freshState();
  return {
    ...d, ...saved,
    hero: { ...d.hero, ...saved.hero },
    stats: { ...d.stats, ...saved.stats },
    avatar: { ...d.avatar, ...saved.avatar },
    equip: { ...d.equip, ...saved.equip },
    counters: { ...d.counters, ...saved.counters },
    dungeon: { ...d.dungeon, ...saved.dungeon },
    companion: { ...d.companion, ...saved.companion },
    skills: { ...d.skills, ...saved.skills },
    ability: { ...d.ability, ...saved.ability },
    league: { ...d.league, ...saved.league },
    raid: { ...d.raid, ...saved.raid },
    settings: { ...d.settings, ...saved.settings },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return mergeSave(JSON.parse(raw));
  } catch (err) {
    console.warn('Save file was corrupted; starting fresh.', err);
  }
  return freshState();
}

/* ----- Android home-screen widget ----------
   Only exists inside the Android app (built with Capacitor, see the
   quest-log-android folder). In a normal browser NativeWidget is null
   and none of this does anything. On every save we send the widget a
   tiny summary: next 3 quests + the weekly boss. */
const NativeWidget = (() => {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.QuestWidget) || (cap.registerPlugin && cap.registerPlugin('QuestWidget')) || null;
})();

function widgetData() {
  const dueKey = (q) => (q.due && !q.daily ? q.due : Number.MAX_SAFE_INTEGER); // same order as the Quests tab
  const active = state.quests.filter((q) => !q.done).sort((a, b) => dueKey(a) - dueKey(b));
  const b = state.boss;
  let boss = null;
  if (b) {
    const def = bossDef(b.key);
    boss = {
      name: def.name, icon: def.icon, color: def.color, title: b.title, status: b.status,
      left: b.steps.filter((st) => !st.done).length, total: b.steps.length,
      hp: Math.round(bossHpPct(b)), ends: weekEnd().getTime(),
    };
  }
  return {
    hero: state.hero.name, level: state.hero.level, gold: state.hero.gold, active: active.length,
    quests: active.slice(0, 3).map((q) => ({ title: q.title, due: q.due && !q.daily ? q.due : 0, daily: !!q.daily, repeat: repeatOf(q) || '' })),
    boss, at: Date.now(),
  };
}

// Asks the phone's launcher to drop the widget on the home screen
// Ask the launcher to add the widget. Many phones (Samsung, Xiaomi, OnePlus,
// Huawei...) show their own pop-up, some silently ignore the request, and some
// don't allow it at all. So afterwards we CHECK whether a widget really
// appeared, and if not, show how to add it by hand.
async function widgetCount() {
  try { return (await NativeWidget.count()).count; } catch (err) { return -1; } // -1 = older app build
}
function showWidgetHelp(reason) {
  const help = $('#widget-help');
  help.hidden = false;
  $('#widget-help-reason').textContent = reason || '';
  help.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
async function pinWidget() {
  if (!NativeWidget) { showWidgetHelp(); return; }
  pushWidget();
  const before = await widgetCount();
  let r;
  try { r = await NativeWidget.pin(); } catch (err) { r = { ok: false }; }
  if (!r || r.ok === false) { showWidgetHelp('Your phone doesn\'t let apps add widgets themselves, so here\'s how to add it:'); return; }
  toast('Tap "Add" in the pop-up! (On some phones, drag the widget onto the screen.)');
  if (before < 0) return;
  // Give the person 12 seconds to confirm, then check
  setTimeout(async () => {
    if ((await widgetCount()) > before) { toast('📌 Widget added! Your quests are now on your home screen.'); $('#widget-help').hidden = true; }
    else showWidgetHelp('No widget appeared? Some phones block this button. Add it by hand instead:');
  }, 12000);
}

let widgetTimer = null;
function pushWidget() {
  if (typeof pushWatch === 'function') pushWatch(); // the Wear OS watch (watch.js)
  if (!NativeWidget) return;
  clearTimeout(widgetTimer); // many saves in a row → send just once
  widgetTimer = setTimeout(() => {
    try { Promise.resolve(NativeWidget.update({ json: JSON.stringify(widgetData()) })).catch(() => {}); } catch (err) { /* widget is optional */ }
  }, 400);
}

// touch:false = store without counting it as a new change
// (used when a save arrives FROM your account, so it isn't sent straight back)
function save({ touch = true } = {}) {
  if (touch) state.updatedAt = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  pushWidget();
  if (typeof scheduleReminders === 'function') scheduleReminders(); // reminders.js: re-plan deadline alerts
  if (touch && typeof cloudQueuePush === 'function') cloudQueuePush(); // cloud.js: sync to your account
}

let state = loadState();

/* ==========================================================
   3. GAME RULES
   ========================================================== */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dayKey = (date = new Date()) => date.toLocaleDateString('en-CA'); // "2026-12-28"
const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
const twoDaysAgoKey = () => { const d = new Date(); d.setDate(d.getDate() - 2); return dayKey(d); };

/* Repeating quests. A quest with daily: true repeats; `repeat` says how often.
   (Old saves only have daily: true, so a missing `repeat` means daily.)
   A finished repeating quest comes back once a new period starts:
   daily = next day, weekly = next Monday, monthly = the 1st. */
const REPEATS = {
  daily:   { label: 'Daily',   icon: '↻',  back: 'tomorrow' },
  weekly:  { label: 'Weekly',  icon: '📅', back: 'on Monday' },
  monthly: { label: 'Monthly', icon: '🗓️', back: 'on the 1st' },
};
const repeatOf = (q) => (q.daily ? (REPEATS[q.repeat] ? q.repeat : 'daily') : null);
const parseDay = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
// Which period a date falls in: "2026-12-30" (day), Monday's date (week) or "2026-12" (month)
function periodKey(repeat, date = new Date()) {
  if (repeat === 'weekly') return weekKey(date);
  if (repeat === 'monthly') return dayKey(date).slice(0, 7);
  return dayKey(date);
}

const rollDie = (sides) => 1 + Math.floor(Math.random() * sides);
const xpToNext = (level) => 100 + (level - 1) * 50;
const statScore = (points) => Math.min(30, 10 + Math.floor(points / 3));
const statMod = (score) => Math.floor((score - 10) / 2);
const fmtMod = (m) => (m >= 0 ? `+${m}` : `${m}`);

// Gear score = total power of equipped items. Each point = +1% gold earned.
const gearScore = () => Object.values(state.equip).reduce((sum, id) => sum + (itemById(id)?.power || 0), 0);
const goldMult = () => 1 + (gearScore() + (typeof bonuses === 'function' ? bonuses().goldPct : 0)) / 100; // + Fortune skill (skills.js)

// Days missed since you were last active, not counting today or your planned rest days
function missedDays() {
  const c = state.counters;
  if (!c.lastActiveDay) return Infinity;
  const rest = state.settings.restDays || [];
  let n = 0;
  const d = parseDay(c.lastActiveDay);
  d.setDate(d.getDate() + 1);
  for (let i = 0; i < 400 && dayKey(d) < dayKey(); i++, d.setDate(d.getDate() + 1)) {
    if (!rest.includes(d.getDay())) n++;
  }
  return n;
}
// Missed days the streak can survive: streak freezes, plus the Cleric's Sanctuary for one day
const streakCover = () => (state.freezes || 0) + (state.streakShield ? 1 : 0);

function currentStreak() {
  const c = state.counters;
  if (c.lastActiveDay === dayKey()) return c.streak;
  return missedDays() <= streakCover() ? c.streak : 0;
}

function bumpStreak() {
  const c = state.counters;
  const today = dayKey();
  if (c.lastActiveDay === today) return;
  let missed = missedDays();
  const kept = missed <= streakCover();
  if (kept && missed > 0) {
    const used = [];
    if (state.streakShield && missed > 0) { state.streakShield = false; missed--; used.push('✨ Sanctuary'); }
    if (missed > 0) { state.freezes -= missed; used.push(`🧊 ${missed} streak freeze${missed > 1 ? 's' : ''}`); }
    setTimeout(() => toast(`${used.join(' and ')} kept your streak alive. Missing a day doesn't undo your progress.`), 1400);
  }
  c.streak = kept ? c.streak + 1 : 1;
  c.lastActiveDay = today;
  c.bestStreak = Math.max(c.bestStreak, c.streak);
  // Every 7 days in a row earns a streak freeze (you can hold 3)
  if (c.streak % 7 === 0 && (state.freezes || 0) < 3) {
    state.freezes = (state.freezes || 0) + 1;
    setTimeout(() => toast(`🧊 ${c.streak}-day streak! You earned a streak freeze: it covers one missed day.`), 2200);
  }
}

function resetDailies() {
  let changed = false;
  for (const q of state.quests) {
    const r = repeatOf(q);
    if (r && q.done && (!q.doneDay || periodKey(r, parseDay(q.doneDay)) !== periodKey(r))) {
      q.done = false;
      delete q.cleared; delete q.claimed; delete q.stepsDone; delete q.stepAt;
      changed = true;
    }
  }
  return changed;
}

function grantRewards({ xp = 0, gold = 0, stat = null, statPoints = 1 }) {
  const h = state.hero;
  h.xp += xp;
  h.gold += gold;
  state.counters.totalXp += xp;
  if (xp > 0 && typeof leagueAddXp === 'function') leagueAddXp(xp); // weekly league (social.js)
  if (stat) state.stats[stat] += statPoints;

  while (h.xp >= xpToNext(h.level)) {
    h.xp -= xpToNext(h.level);
    h.level += 1;
    queuePopup({
      kind: 'levelup', tier: 'gold',
      banner: 'LEVEL UP!', icon: '⚔️',
      name: `Level ${h.level}`,
      desc: `${h.name} the ${h.cls} grows stronger.`,
      quip: pick(QUIPS.levelUp),
      reward: `Next level in ${xpToNext(h.level)} XP`,
      button: 'Onward',
    });
  }
}

function checkAchievements() {
  let found = true;
  while (found) {
    found = false;
    for (const a of ACHIEVEMENTS) {
      if (!state.achievements[a.id] && a.test(state)) {
        state.achievements[a.id] = Date.now();
        const loot = LOOT[a.tier];
        state.hero.gold += loot.gold;
        queuePopup({
          kind: 'achievement', tier: a.tier,
          banner: 'NEW ACHIEVEMENT!', icon: a.icon,
          name: a.name, desc: a.desc, quip: a.quip,
          reward: `🎁 ${loot.label} opened: +${loot.gold} 🪙`,
        });
        found = true;
      }
    }
  }
}

/* ==========================================================
   4. THREAT LEVELS — the deadline danger meter
   Threat goes from 0 (calm) to 1 (critical) as the deadline nears.
   It uses a LOG curve over one week, so it creeps up slowly when
   the deadline is days away and races up in the final hours:
     7+ days → 0%   ·  1 day → ~37%  ·  6 hrs → ~62%  ·  1 hr → ~86%
   ========================================================== */
const THREAT_TIERS = [
  { max: 0.25, label: 'CALM',      icon: '🟢', color: '#5cbf60' },
  { max: 0.45, label: 'WARY',      icon: '👀', color: '#c6d64a' },
  { max: 0.65, label: 'DANGEROUS', icon: '⚠️', color: '#ffb02e' },
  { max: 0.85, label: 'DEADLY',    icon: '🔥', color: '#ff6b3d' },
  { max: 1.01, label: 'CRITICAL',  icon: '💀', color: '#ff3b3b' },
];
const WEEK_HOURS = 168;

function threatOf(due, now = Date.now()) {
  const ms = due - now;
  if (ms <= 0) return state.settings.gentle
    ? { value: 1, tier: 5, label: 'PAST DUE', icon: '🌱', color: '#c98a4a', overdue: true, ms }
    : { value: 1, tier: 5, label: 'OVERDUE', icon: '☠️', color: '#d50000', overdue: true, ms };
  const hours = ms / 3.6e6;
  const value = Math.min(1, Math.max(0, 1 - Math.log1p(hours) / Math.log1p(WEEK_HOURS)));
  const tier = THREAT_TIERS.findIndex((t) => value < t.max);
  return { value, tier, ...THREAT_TIERS[tier], overdue: false, ms };
}

function fmtCountdown(ms) {
  const late = ms < 0;
  ms = Math.abs(ms);
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24;
  const m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
  const str = d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${String(s).padStart(2, '0')}s`;
  return late ? `${str} overdue` : `${str} left`;
}

// The pulse gets FASTER as the threat rises: 1.8s when calm → 0.4s when critical
const pulseFor = (t) => (1.8 - t.value * 1.4).toFixed(2);

function threatHTML(due, { qid = '', prefix = 'THREAT' } = {}) {
  const t = threatOf(due);
  return `
    <div class="threat" data-due="${due}" data-prefix="${prefix}" ${qid ? `data-qid="${qid}"` : ''} data-tier="${t.tier}"
      style="--threat:${t.value};--threat-color:${t.color};--pulse:${pulseFor(t)}s">
      <div class="threat-bar"><div class="threat-mask"></div><div class="threat-marker">${t.icon}</div></div>
      <div class="threat-info"><span class="threat-label">${prefix}: ${t.label}</span><span class="threat-time">⏳ ${fmtCountdown(t.ms)}</span></div>
    </div>`;
}

// Runs every second: nudges every meter forward WITHOUT re-rendering the page
// (re-rendering would restart all the other animations).
const lastTier = new Map();
function updateReadyTags() {
  let unlocked = false;
  for (const el of $$('.forming-tag[data-ready]')) {
    const ms = Number(el.dataset.ready) - Date.now();
    if (ms <= 0) { unlocked = true; continue; }
    el.querySelector('span').textContent = fmtWait(ms);
  }
  if (unlocked) renderQuests();
}

function updateThreats() {
  updateReadyTags();
  if (state.hero.locked) chargeLateFees();
  for (const el of $$('.threat[data-due]')) {
    const t = threatOf(Number(el.dataset.due));
    el.style.setProperty('--threat', t.value);
    el.style.setProperty('--threat-color', t.color);
    el.style.setProperty('--pulse', `${pulseFor(t)}s`);
    el.dataset.tier = t.tier;
    el.querySelector('.threat-marker').textContent = t.icon;
    el.querySelector('.threat-label').textContent = `${el.dataset.prefix}: ${t.label}`;
    el.querySelector('.threat-time').textContent = `⏳ ${fmtCountdown(t.ms)}`;
    const card = el.closest('.card');
    if (card) card.dataset.threat = t.tier;

    // Announce when a quest's threat level goes UP while you're looking
    const qid = el.dataset.qid;
    if (qid) {
      const prev = lastTier.get(qid);
      if (prev !== undefined && t.tier > prev) {
        const q = state.quests.find((x) => x.id === qid);
        if (q) {
          toast(t.overdue ? (state.settings.gentle ? `"${q.title}" is past its deadline. That's okay: do it when you can, or reschedule it.`
                                                   : `"${q.title}" is now OVERDUE. The deadline has claimed another victim.`)
                          : `Threat level rising! "${q.title}" is now ${t.label}.`);
          playSound('alarm');
          navigator.vibrate?.([80, 60, 80]);
        }
      }
      lastTier.set(qid, t.tier);
    }
  }
  // Week rolled over while the app was open?
  if (state.boss && state.boss.week !== weekKey() && checkBossWeek()) { save(); render(); }
}

/* ==========================================================
   5. ACTIONS
   ========================================================== */
function addQuest({ title, stat, difficulty, repeat, due, steps, chunk, stepNames }, { quiet = false } = {}) {
  const daily = !!REPEATS[repeat]; // daily: true = it repeats (any schedule)
  state.quests.unshift({ id: uid(), title, stat, difficulty, daily, repeat: daily ? repeat : undefined,
                         due: daily ? null : due, done: false, createdAt: Date.now(),
                         steps: steps > 1 ? steps : undefined, chunk: steps > 1 && chunk ? chunk : undefined,
                         stepNames: steps > 1 && stepNames && stepNames.length ? stepNames : undefined });
  if (quiet) return;
  save(); render();
  toast(pick(due && !daily ? QUIPS.deadlineAdded : QUIPS.questAdded));
}

function addGoal({ title, target, unit, stat }) {
  state.goals.unshift({ id: uid(), title, target, unit, stat, progress: 0, best: 0, done: false, createdAt: Date.now() });
  save(); render();
  toast(pick(QUIPS.goalAdded));
}

async function completeQuest(id, cardEl, checkEl) {
  const q = state.quests.find((x) => x.id === id);
  if (!q || q.done || cardEl.classList.contains('completing')) return false;

  const r = checkEl.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top;

  // Fair play: too soon after making the quest (or after the last chunk)
  const wait = readyIn(q);
  if (wait > 0) {
    cardEl.classList.remove('shake'); void cardEl.offsetWidth; cardEl.classList.add('shake');
    navigator.vibrate?.(40);
    toast(q.steps > 1 && q.stepAt
      ? `⏳ Next chunk unlocks in ${fmtWait(wait)}. Take the break: you earned it.`
      : `⏳ This quest is still forming. It can be struck in ${fmtWait(wait)}. (New quests can't pay out instantly.)`);
    return false;
  }

  // Un-checked and checked again: the same rewards come back, with no new roll
  if (q.claimed) { restoreQuest(q, x, y); return true; }

  // A chunk of a step-by-step quest (all but the last): a small share, no dice
  if (q.steps > 1 && (q.stepsDone || 0) < q.steps - 1) { chunkQuest(q, cardEl, x, y); return true; }
  const share = q.steps > 1 ? 1 / q.steps : 1; // the last chunk pays its share, with the usual dice roll

  cardEl.classList.add('completing');
  playSound('blip');
  burst(x, y + r.height / 2, { count: 18, colors: [STATS[q.stat].color, '#f2c14e'], power: 5 });

  const buff = takeBuff(); // today's class ability, if one is waiting (skills.js)
  const bon = bonuses();   // gear perks + skill tree (skills.js)
  let roll = await rollD20Animated();
  if (roll === 1 && bon.lucky) { // Halfling luck: a natural 1 is rerolled once
    roll = rollDie(20);
    setTimeout(() => floatText(`🍀 Lucky! Rerolled: ${roll}`, x - 60, y - 160, 'gold'), 300);
  }
  if (buff?.adv) { // Wild Magic: roll again, keep the higher
    const second = rollDie(20);
    setTimeout(() => floatText(`🌀 Advantage: ${roll} & ${second}`, x - 60, y - 140, 'combo'), 300);
    roll = Math.max(roll, second);
  }
  const crit = roll >= 20 - bon.critRange || !!buff?.crit;
  if (crit && roll !== 20) setTimeout(() => floatText(buff?.crit ? '🛡️ Divine Smite!' : `🎯 Critical on a ${roll}!`, x - 50, y - 110, 'crit'), 250);
  const diff = DIFFICULTIES[q.difficulty];
  const mult = crit ? 2 : 1;
  let xp = Math.max(1, Math.round(diff.xp * share)) * mult;
  let gold = Math.max(1, Math.round(diff.gold * share * mult * goldMult() * (buff?.gold || 1)));

  const c = state.counters;
  // Deadline bonus: beat the clock = +25% XP
  if (q.due && !q.daily) {
    const t = threatOf(q.due);
    if (t.overdue) {
      q.onTime = false;
      c.late += 1;
      const lf = lateFactor(q); // deadline penalty: late quests pay less
      if (lf < 1) {
        xp = Math.max(1, Math.round(xp * lf)); gold = Math.max(1, Math.round(gold * lf));
        setTimeout(() => floatText(`🐢 Late: -${Math.round((1 - lf) * 100)}%`, x + 30, y - 40, 'dmg'), 400);
      }
      setTimeout(() => toast(state.settings.gentle ? 'Done is done. Late still counts. 💛' : pick(QUIPS.late)), 600);
    } else if (q.resched) {
      q.onTime = true; // moved deadline: no penalty, but no beat-the-clock bonus either
      c.onTime += 1;
    } else {
      q.onTime = true;
      c.onTime += 1;
      if (t.ms < 3.6e6) c.clutch += 1;
      const bonus = Math.max(1, Math.round(xp * (0.25 + bon.deadlineXpPct / 100))); // + Paladin / Demonkin
      xp += bonus;
      setTimeout(() => floatText('⏱ Beat the clock!', x, y - 30, 'gold'), 350);
    }
  }

  // Combo: quests finished within 10 minutes of each other earn bonus XP (play.js)
  const combo = comboStep();
  if (combo > 1) {
    xp += Math.max(1, Math.round(xp * comboBonus(combo)));
    setTimeout(() => { floatText(`COMBO ×${combo}!`, x - 30, y - 60, 'combo'); playComboSound(combo); }, 500);
  }
  // Gear, skills and class ability bonuses to XP
  const curse = curseInfo(q).pct; // other quests left overdue weigh on this one
  if (curse) setTimeout(() => floatText(`🩸 Curse -${curse}%`, x + 30, y - 70, 'dmg'), 550);
  const xpPct = -curse + bon.xpPct + (repeatOf(q) ? bon.dailyXpPct : 0) + bon.statXp[q.stat]
    + (q.difficulty === 'hard' || q.difficulty === 'deadly' ? bon.hardXpPct : 0) // gear, skills, class passive, race trait
    + (q.difficulty === 'deadly' ? bon.deadlyXpPct : 0) + (new Date().getHours() < 9 ? bon.earlyXpPct : 0); // weekly omen
  xp = Math.round(xp * (1 + xpPct / 100) * (buff?.xp || 1));
  // Low-energy day: the first 3 quests pay +50% XP (kind.js)
  if (typeof lowDayBonus === 'function' && lowDayBonus()) {
    xp = Math.round(xp * 1.5);
    setTimeout(() => floatText('🫶 Low-energy bonus', x + 20, y - 120, 'gold'), 450);
  }
  if (buff) setTimeout(() => floatText(`${ABILITIES[buff.cls].icon} ${ABILITIES[buff.cls].name}!`, x - 40, y - 90, 'ability'), 650);
  // Loot chest drop (play.js)
  const chest = dropChest(q, crit ? 20 : roll, { bonus: bon.chestPts / 100, force: !!buff?.chest });
  if (chest) {
    setTimeout(() => {
      floatText(`🎁 ${CHEST_TIERS[chest.rarity].label} chest!`, x - 20, y + 40, `chest-${chest.rarity}`);
      toast(`🎁 A ${CHEST_TIERS[chest.rarity].label} chest dropped! Open it at the top of your quests.`);
    }, 750);
  }

  q.done = true;
  q.doneDay = dayKey();
  if (typeof bumpRun === 'function') bumpRun(q); // routine / repeating-quest streak (kind.js)
  if (q.sharedFrom && typeof sharedQuestDone === 'function') sharedQuestDone(q); // tell the friend who sent it (friends.js)
  const world = worldOnQuestDone(q, x, y); // monster hit, dungeon floor, pet snack (world.js)
  const raid = typeof raidAddDmg === 'function' ? raidAddDmg(raidDamageFor(q, crit)) : 0; // party raid (social.js)
  q.earned = { xp, gold, roll, crit: crit || undefined, buff: buff ? buff.cls : undefined, chest: chest ? chest.id : undefined, monster: world.monster || undefined, food: world.food, pet: world.pet || undefined, raid: raid || undefined }; // kept so an accidental check can be undone
  c.questsDone += 1;
  if (q.difficulty === 'deadly') c.deadlyDone += 1;
  if (crit) c.crits += 1;
  if (roll === 1) c.fumbles += 1;
  if (new Date().getHours() < 4) c.nightOwl = true;
  bumpStreak();

  floatText(`+${xp} XP`, x, y, crit ? 'crit' : '');
  setTimeout(() => floatText(`+${gold} 🪙`, x + 40, y + 10, 'gold'), 180);

  grantRewards({ xp, gold, stat: q.stat });
  checkAchievements();
  save(); render();
  renderCombo(combo > 1);
  bumpChip('#hud-gold');
  return true;
}

// One chunk of a step-by-step quest: progress, a share of the XP and gold, no dice
function chunkQuest(q, cardEl, x, y) {
  const d = DIFFICULTIES[q.difficulty];
  const xp = Math.max(1, Math.round(d.xp / q.steps));
  const gold = Math.max(1, Math.round((d.gold / q.steps) * goldMult()));
  q.stepsDone = (q.stepsDone || 0) + 1;
  q.stepAt = Date.now();
  playSound('blip');
  burst(x, y, { count: 14, colors: [STATS[q.stat].color, '#5ec8ff'], power: 4 });
  floatText(`🧩 ${q.stepsDone}/${q.steps}  +${xp} XP`, x, y, '');
  setTimeout(() => floatText(`+${gold} 🪙`, x + 40, y + 10, 'gold'), 180);
  grantRewards({ xp, gold, stat: null });
  bumpStreak();
  const left = q.steps - q.stepsDone;
  toast(left === 1 ? `🧩 Chunk done! One more and "${q.title}" falls.` : `🧩 Chunk ${q.stepsDone} of ${q.steps} done. Progress is progress.`);
  checkAchievements();
  save(); render();
  bumpChip('#hud-gold');
}

// Re-checking a quest that was un-checked: it gets back exactly what it paid the first time
function restoreQuest(q, x, y) {
  const e = q.claimed;
  delete q.claimed;
  q.done = true;
  q.doneDay = dayKey();
  q.onTime = !!e.onTime;
  q.earned = { xp: e.xp, gold: e.gold, roll: e.roll || 0, crit: e.crit || undefined, restored: true };
  const c = state.counters;
  c.questsDone += 1;
  if (q.difficulty === 'deadly') c.deadlyDone += 1;
  if (e.crit) c.crits += 1;
  if (q.due && !q.daily) { if (e.onTime) c.onTime += 1; else c.late += 1; }
  grantRewards({ xp: e.xp, gold: e.gold, stat: q.stat });
  playSound('blip');
  floatText(`+${e.xp} XP`, x, y, '');
  toast('↩️ Quest re-struck. Same rewards as before: no re-rolls, no combo.');
  checkAchievements();
  save(); render();
}

// Un-check a quest that was ticked by mistake: the XP and gold it paid are taken back
function uncompleteQuest(id) {
  const q = state.quests.find((x) => x.id === id);
  if (!q || !q.done) return;
  const e = q.earned || { xp: 0, gold: 0, roll: 0 };
  const cost = e.xp || e.gold ? ` The ${e.xp} XP and ${e.gold} gold it paid will be taken back.` : '';
  if (!confirm(`Mark "${q.title}" as not done?${cost}`)) return;
  takeBackRewards(e.xp || 0, e.gold || 0, q.stat);
  const c = state.counters;
  c.questsDone = Math.max(0, c.questsDone - 1);
  if (q.difficulty === 'deadly') c.deadlyDone = Math.max(0, c.deadlyDone - 1);
  if (e.crit || e.roll === 20) c.crits = Math.max(0, c.crits - 1);
  if (e.buff) giveBackBuff(e.buff); // the class ability use comes back
  if (e.roll === 1) c.fumbles = Math.max(0, c.fumbles - 1);
  if (q.due && !q.daily) {
    if (q.onTime) c.onTime = Math.max(0, c.onTime - 1); else c.late = Math.max(0, c.late - 1);
  }
  if (e.chest) state.chests = state.chests.filter((ch) => ch.id !== e.chest); // unopened chest goes back too
  worldOnQuestUndone(e); // monster hit and pet snack too
  if (e.raid && typeof raidAddDmg === 'function') raidAddDmg(-e.raid);
  // Striking it again gives back the same rewards (no fresh roll, chest or combo)
  q.claimed = { xp: e.xp || 0, gold: e.gold || 0, roll: e.roll || 0, crit: e.crit || undefined, onTime: q.onTime || undefined };
  q.done = false;
  q.onTime = false;
  delete q.doneDay; delete q.earned; delete q.cleared;
  save(); render();
  toast('↩️ Quest reopened. Strike it again for the same rewards: no re-rolls.');
}

// Reverse of grantRewards: can drop you back a level if needed
function takeBackRewards(xp, gold, stat) {
  const h = state.hero;
  h.gold = Math.max(0, h.gold - gold);
  state.counters.totalXp = Math.max(0, state.counters.totalXp - xp);
  if (xp > 0 && typeof leagueAddXp === 'function') leagueAddXp(-xp);
  if (stat && state.stats[stat] > 0) state.stats[stat] -= 1;
  h.xp -= xp;
  while (h.xp < 0 && h.level > 1) {
    h.level -= 1;
    h.xp += xpToNext(h.level);
  }
  h.xp = Math.max(0, h.xp);
}

/* Editing: long-press a quest card to change it */
let editingQuestId = null;
function openQuestDialog(q = null) {
  editingQuestId = q ? q.id : null;
  const form = $('#quest-form');
  form.reset();
  $('#quest-dialog-title').textContent = q ? 'Edit Quest' : 'New Quest';
  $('#quest-submit').textContent = q ? 'Save Changes' : 'Accept Quest';
  form.elements.title.value = q ? q.title : '';
  form.elements.stat.value = q ? q.stat : form.elements.stat.options[0].value;
  $('#diff-select').value = q ? q.difficulty : 'easy';
  $('#repeat-select').value = q ? repeatOf(q) || 'none' : 'none';
  $('#due-wrap').hidden = $('#repeat-select').value !== 'none';
  $('#due-input').value = q && q.due && !q.daily ? toLocalInput(new Date(q.due)) : '';
  $('#steps-select').value = q && q.stepNames ? 'list' : q && q.steps > 1 ? String(q.steps) : '1';
  form.elements.steplist.value = q && q.stepNames ? q.stepNames.join('\n') : '';
  form.elements.note.value = q && q.note ? q.note : '';
  $('#note-wrap').hidden = !q;
  form.elements.chunk.value = q && q.chunk ? q.chunk : '';
  syncChunkFields();
  $('#template-wrap').hidden = !!q;
  $('#template-select').value = '';
  $('#quest-dialog').showModal();
}

function editQuest(id, { title, stat, difficulty, repeat, due, steps, chunk, stepNames, note }) {
  const q = state.quests.find((x) => x.id === id);
  if (!q) return;
  const daily = !!REPEATS[repeat];
  const order = Object.keys(DIFFICULTIES);
  if (!q.done && order.indexOf(difficulty) > order.indexOf(q.difficulty)) q.diffAt = Date.now(); // harder = wait again
  if ((daily ? null : due) !== q.due) { delete q.feeAt; delete q.fee; } // a new deadline can be missed (and charged) again
  Object.assign(q, { title, stat, difficulty, daily, repeat: daily ? repeat : undefined, due: daily ? null : due });
  q.note = note || undefined;
  if (steps > 1) {
    q.steps = steps; q.chunk = chunk || undefined;
    q.stepNames = stepNames && stepNames.length ? stepNames : undefined;
    q.stepsDone = Math.min(q.stepsDone || 0, steps - 1) || undefined;
  } else { delete q.steps; delete q.chunk; delete q.stepsDone; delete q.stepAt; delete q.stepNames; }
  save(); render();
  toast('✏️ Quest updated.');
}

function deleteQuest(id) {
  if (!confirm('Abandon this quest?')) return;
  state.quests = state.quests.filter((q) => q.id !== id);
  save(); render();
  toast(pick(QUIPS.abandoned));
}

// Clears the Completed list: one-time quests are deleted for good,
// repeating quests just hide until their next day/week/month starts.
function clearDone() {
  const oneTime = state.quests.filter((q) => q.done && !q.daily).length;
  const dailies = state.quests.filter((q) => q.done && q.daily && !q.cleared);
  if (!oneTime && !dailies.length) return;
  state.quests = state.quests.filter((q) => !(q.done && !q.daily));
  dailies.forEach((q) => { q.cleared = true; });
  save(); render();
  toast(`🧹 Cleared ${oneTime + dailies.length} quest${oneTime + dailies.length === 1 ? '' : 's'}.` +
    (dailies.length ? ' Repeating quests respawn when their next day, week or month begins.' : ''));
}

function stepGoal(id, delta, btn) {
  const g = state.goals.find((x) => x.id === id);
  if (!g || g.done) return;
  g.progress = Math.max(0, Math.min(g.target, g.progress + delta));

  if (g.progress > g.best) {
    const gained = g.progress - g.best;
    g.best = g.progress;
    const xp = gained * 2;
    grantRewards({ xp });
    const r = btn.getBoundingClientRect();
    floatText(`+${xp} XP`, r.left + r.width / 2, r.top);
    playSound('blip');
  }

  if (g.progress >= g.target) conquerGoal(g);
  checkAchievements();
  save(); render();

  const el = document.querySelector(`.goal[data-id="${id}"]`);
  if (el) { el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 400); }
}

function conquerGoal(g) {
  g.done = true;
  g.doneAt = Date.now();
  state.counters.goalsDone += 1;
  state.goalTrophies.push({ id: g.id, title: g.title, at: g.doneAt });
  const gold = Math.round(40 * goldMult());
  queuePopup({
    kind: 'goal', tier: 'gold',
    banner: 'GOAL CONQUERED!', icon: '🏆',
    name: g.title,
    desc: `${g.target} ${g.unit || ''}: done.`.replace(' :', ':'),
    quip: pick(QUIPS.goalDone),
    reward: `+150 XP · +${gold} 🪙 · +3 ${g.stat}`,
  });
  grantRewards({ xp: 150, gold, stat: g.stat, statPoints: 3 });
}

function deleteGoal(id) {
  if (!confirm('Abandon this campaign? Progress will be lost.')) return;
  state.goals = state.goals.filter((g) => g.id !== id);
  save(); render();
  toast(pick(QUIPS.abandoned));
}

function replayTrophy(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) {
    queuePopup({ kind: 'achievement', tier: a.tier, banner: 'ACHIEVEMENT', icon: a.icon,
      name: a.name, desc: a.desc, quip: a.quip, reward: '', button: 'Close' });
    return;
  }
  const t = state.goalTrophies.find((x) => x.id === id);
  if (t) {
    queuePopup({ kind: 'goal', tier: 'gold', banner: 'GOAL CONQUERED', icon: '🏆',
      name: t.title, desc: `Conquered ${new Date(t.at).toLocaleDateString()}`,
      quip: 'Remember when you did this? The System remembers.', reward: '', button: 'Close' });
  }
}

function resetAll() {
  const synced = typeof cloudSignedIn === 'function' && cloudSignedIn();
  if (!confirm('Reset ALL progress? Your hero will be lost to the dungeon forever.' +
    (synced ? '\n\nYou are signed in, so this also resets the hero saved in your account, and you will create a new hero.' : ''))) return;
  localStorage.removeItem(SAVE_KEY);
  state = freshState();
  state.welcomed = true;
  save(); render();
  toast('Hero deleted. A new crawler stumbles into the dungeon, blinking.');
}

// ----- Export / import save -----
/* A "save code" is your whole save as text: QUESTLOG1: + the save in base64.
   Why base64 instead of plain JSON? Messaging and notes apps love to "fix"
   straight quotes "like this" into curly quotes “like this”, which breaks JSON.
   Base64 only uses letters, numbers, + / and =, so it survives copy-paste. */
const SAVE_PREFIX = 'QUESTLOG1:';

function encodeSave(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj)); // handles emoji/accents
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return SAVE_PREFIX + btoa(bin);
}

function decodeSave(text) {
  text = text.trim();
  if (text.startsWith('{')) return JSON.parse(text); // a downloaded .json file
  const code = text.replace(SAVE_PREFIX, '').replace(/\s+/g, '');
  const bytes = Uint8Array.from(atob(code), (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/* NEVER trust imported data. Saves get rendered into HTML, so a tampered save
   could sneak code into the page. We rebuild the save field by field, keeping
   only values we recognise (known stats, real item ids, safe ids, numbers that
   are actually numbers). Anything else is dropped or reset to a default. */
const SAFE_ID = /^[A-Za-z0-9_-]{1,40}$/;
function sanitizeSave(raw) {
  if (!raw || typeof raw !== 'object' || !raw.hero || !Array.isArray(raw.quests)) throw new Error('not a save');
  const s = mergeSave(raw);
  const num = (v, d = 0) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : d);
  const str = (v, max) => String(v ?? '').slice(0, max);
  const fixId = (id) => (typeof id === 'string' && SAFE_ID.test(id) ? id : uid());
  const list = (v) => (Array.isArray(v) ? v : []);

  s.hero = {
    name: str(s.hero.name || 'Crawler', 30),
    cls: CLASSES.includes(s.hero.cls) || s.hero.cls === 'Creator' ? s.hero.cls : 'Fighter', // Creator: checked against the account in creator.js
    level: Math.max(1, Math.floor(num(s.hero.level, 1))),
    xp: Math.max(0, Math.floor(num(s.hero.xp))),
    gold: Math.max(0, Math.floor(num(s.hero.gold))),
    locked: s.hero.locked === true,
  };
  s.stats = Object.fromEntries(Object.keys(STATS).map((k) => [k, Math.max(0, num(s.stats[k]))]));

  s.quests = list(s.quests).filter((q) => q && STATS[q.stat] && DIFFICULTIES[q.difficulty]).map((q) => ({
    id: fixId(q.id), title: str(q.title, 80), stat: q.stat, difficulty: q.difficulty,
    daily: !!q.daily, repeat: q.daily && REPEATS[q.repeat] ? q.repeat : undefined, done: !!q.done, doneDay: q.doneDay ? str(q.doneDay, 10) : undefined, cleared: q.cleared ? true : undefined,
    due: q.due ? num(q.due, null) : null, onTime: q.onTime === true, createdAt: num(q.createdAt, Date.now()),
    diffAt: num(q.diffAt, 0) || undefined,
    stepNames: q.steps > 1 && Array.isArray(q.stepNames) ? q.stepNames.slice(0, 12).map((t) => str(t, 60)) : undefined,
    note: q.note ? str(q.note, 140) : undefined, resched: q.resched ? true : undefined,
    feeAt: num(q.feeAt, 0) || undefined, fee: Math.max(0, Math.floor(num(q.fee, 0))) || undefined,
    sharedFrom: q.sharedFrom && typeof q.sharedFrom.uid === 'string' && typeof q.sharedFrom.doc === 'string'
      ? { uid: str(q.sharedFrom.uid, 128), name: str(q.sharedFrom.name, 20), doc: str(q.sharedFrom.doc, 64) } : undefined,
    run: q.daily ? Math.max(0, Math.floor(num(q.run, 0))) || undefined : undefined, runKey: q.daily && q.runKey ? str(q.runKey, 10) : undefined,
    steps: q.steps > 1 ? Math.min(10, Math.floor(num(q.steps, 1))) : undefined, chunk: q.steps > 1 && q.chunk ? str(q.chunk, 24) : undefined,
    stepsDone: q.steps > 1 ? Math.max(0, Math.min(Math.floor(num(q.steps, 1)) - 1, Math.floor(num(q.stepsDone, 0)))) || undefined : undefined,
    stepAt: q.steps > 1 ? num(q.stepAt, 0) || undefined : undefined,
    claimed: !q.done && q.claimed ? { xp: Math.max(0, num(q.claimed.xp)), gold: Math.max(0, num(q.claimed.gold)), roll: num(q.claimed.roll), crit: q.claimed.crit ? true : undefined, onTime: q.claimed.onTime ? true : undefined } : undefined,
    earned: q.done && q.earned ? { xp: Math.max(0, num(q.earned.xp)), gold: Math.max(0, num(q.earned.gold)), roll: num(q.earned.roll), chest: q.earned.chest && SAFE_ID.test(q.earned.chest) ? q.earned.chest : undefined,
      monster: q.earned.monster && SAFE_ID.test(q.earned.monster) ? q.earned.monster : undefined, food: Math.max(0, Math.floor(num(q.earned.food))) || undefined,
      pet: itemById(q.earned.pet)?.slot === 'pet' ? q.earned.pet : undefined, raid: Math.max(0, Math.floor(num(q.earned.raid))) || undefined, crit: q.earned.crit ? true : undefined, buff: CLASSES.includes(q.earned.buff) ? q.earned.buff : undefined } : undefined,
  }));
  s.goals = list(s.goals).filter((g) => g && STATS[g.stat]).map((g) => {
    const target = Math.max(1, Math.floor(num(g.target, 1)));
    return {
      id: fixId(g.id), title: str(g.title, 80), unit: str(g.unit, 20), stat: g.stat, target,
      progress: Math.min(target, Math.max(0, Math.floor(num(g.progress)))),
      best: Math.max(0, Math.floor(num(g.best))), done: !!g.done, doneAt: num(g.doneAt, undefined),
      createdAt: num(g.createdAt, Date.now()),
    };
  });
  s.goalTrophies = list(s.goalTrophies).map((t) => ({ id: fixId(t?.id), title: str(t?.title, 80), at: num(t?.at, Date.now()) }));

  s.achievements = Object.fromEntries(ACHIEVEMENTS.filter((a) => s.achievements?.[a.id])
    .map((a) => [a.id, num(s.achievements[a.id], Date.now())]));

  if (s.avatar && s.avatar.marks === 'glasses') { s.avatar.marks = 'none'; if (!s.avatar.eyewear || s.avatar.eyewear === 'none') s.avatar.eyewear = 'round'; } // glasses moved to Eyewear
  s.avatar = Object.fromEntries(Object.entries(LOOK_OPTIONS)
    .map(([k, opts]) => [k, opts.includes(s.avatar[k]) ? s.avatar[k] : DEFAULT_LOOK[k]]));
  s.inventory = [...new Set(list(s.inventory).filter((id) => itemById(id)))];
  s.equip = Object.fromEntries(Object.keys(EMPTY_EQUIP).map((slot) => {
    const it = itemById(s.equip[slot]);
    return [slot, it && it.slot === slot && s.inventory.includes(it.id) ? it.id : null];
  }));

  const bossKeys = BOSSES.map((b) => b.key);
  s.bossHistory = list(s.bossHistory).filter((h) => h && bossKeys.includes(h.key)).map((h) => ({
    key: h.key, title: str(h.title, 80), week: str(h.week, 10),
    status: ['defeated', 'escaped', 'fled'].includes(h.status) ? h.status : 'fled', at: num(h.at, Date.now()),
  }));
  const b = s.boss;
  s.boss = b && bossKeys.includes(b.key) && Array.isArray(b.steps) ? {
    key: b.key, title: str(b.title, 80), week: str(b.week, 10),
    status: b.status === 'defeated' ? 'defeated' : 'active',
    createdAt: num(b.createdAt, Date.now()), defeatedAt: num(b.defeatedAt, undefined), taunt: str(b.taunt, 200),
    steps: b.steps.slice(0, 40).map((st) => ({ id: fixId(st?.id), text: str(st?.text, 80), done: !!st?.done, rewarded: !!st?.rewarded })),
  } : null;

  const CH = ['common', 'rare', 'epic', 'legendary'];
  s.chests = list(s.chests).filter((ch) => ch && CH.includes(ch.rarity)).slice(0, 200)
    .map((ch) => ({ id: fixId(ch.id), rarity: ch.rarity, at: num(ch.at, Date.now()) }));
  s.combo = { n: Math.max(0, Math.floor(num(s.combo?.n))), last: Math.max(0, num(s.combo?.last)) };
  const mo = s.monster;
  s.monster = mo && typeof mo.key === 'string' && SAFE_ID.test(mo.key) ? {
    id: fixId(mo.id), key: mo.key, need: Math.min(3, Math.max(1, Math.floor(num(mo.need, 1)))),
    progress: Math.max(0, Math.floor(num(mo.progress))), spawnedAt: num(mo.spawnedAt, Date.now()), expires: num(mo.expires, 0),
  } : null;
  s.monsterDay = typeof s.monsterDay === 'string' ? str(s.monsterDay, 10) : null;
  s.dungeon = { floor: Math.max(0, Math.floor(num(s.dungeon?.floor))), lastDay: typeof s.dungeon?.lastDay === 'string' ? str(s.dungeon.lastDay, 10) : null };
  s.companion = { name: str(s.companion?.name || 'Gloomling', 20) || 'Gloomling', food: Math.max(0, Math.floor(num(s.companion?.food))),
    lastFed: Math.max(0, num(s.companion?.lastFed)), grown: Math.min(3, Math.max(0, Math.floor(num(s.companion?.grown)))) };
  s.skills = Object.fromEntries(Object.keys(STATS).map((k) => [k, Math.min(3, Math.max(0, Math.floor(num(s.skills?.[k]))))]));
  const bf = s.ability?.buff;
  const used = s.ability?.used && typeof s.ability.used === 'object' ? s.ability.used : {};
  s.ability = { day: typeof s.ability?.day === 'string' ? str(s.ability.day, 10) : null,
    used: Object.fromEntries(CLASSES.filter((c) => typeof used[c] === 'string').map((c) => [c, str(used[c], 10)])), // Creator: per-ability days
    buff: bf && CLASSES.includes(bf.cls) ? { cls: bf.cls, uses: Math.min(3, Math.max(1, Math.floor(num(bf.uses, 1)))),
      xp: Math.min(2, Math.max(0, num(bf.xp))) || undefined, gold: Math.min(2, Math.max(0, num(bf.gold))) || undefined,
      chest: bf.chest ? true : undefined, crit: bf.crit ? true : undefined, adv: bf.adv ? true : undefined } : null };
  s.streakShield = !!s.streakShield;
  s.freezes = Math.max(0, Math.min(3, Math.floor(num(s.freezes, 1))));
  s.penaltyFrom = num(raw.penaltyFrom, Date.now()); // saves from before penalties: old overdue quests aren't charged
  s.lowDay = typeof s.lowDay === 'string' ? s.lowDay.slice(0, 10) : null;
  const fo = s.focus;
  s.focus = fo && [15, 25, 45].includes(fo.mins) && num(fo.end) > 0 ? {
    start: num(fo.start), end: num(fo.end), mins: fo.mins, questId: fo.questId && SAFE_ID.test(fo.questId) ? fo.questId : null,
    finds: list(fo.finds).slice(0, 9).map((x) => ({ at: Math.max(0, num(x.at)), icon: str(x.icon, 4), what: str(x.what, 60), gold: Math.min(10, Math.max(0, Math.floor(num(x.gold)))) })),
  } : null;
  s.seenWeekMod = typeof s.seenWeekMod === 'string' ? str(s.seenWeekMod, 10) : null;
  const wkStr = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const tierOf = (v) => Math.min(5, Math.max(0, Math.floor(num(v))));
  const lg = s.league || {}, pend = lg.pending, last = lg.last;
  s.league = { week: wkStr(lg.week), xp: Math.max(0, Math.floor(num(lg.xp))), tier: tierOf(lg.tier), best: tierOf(lg.best),
    pending: pend && wkStr(pend.week) ? { week: pend.week, xp: Math.max(0, Math.floor(num(pend.xp))), tier: tierOf(pend.tier) } : null,
    last: last && wkStr(last.week) ? { week: last.week, rank: last.rank ? Math.max(1, Math.floor(num(last.rank))) : null, xp: Math.max(0, Math.floor(num(last.xp))),
      move: ['up', 'down', 'stay'].includes(last.move) ? last.move : 'stay', from: tierOf(last.from) } : null };
  // Friends (friends.js): uid strings from Firestore; names are shown through the rude-name filter
  const okUid = (u) => typeof u === 'string' && /^[A-Za-z0-9_-]{6,128}$/.test(u);
  s.friends = list(s.friends).filter((f) => f && okUid(f.uid)).slice(0, 50).map((f) => ({ uid: f.uid, name: str(f.name, 20) || 'Crawler' }));
  s.friendCode = typeof s.friendCode === 'string' && /^[A-Z2-9]{8}$/.test(s.friendCode) ? s.friendCode : null;
  s.blocked = list(s.blocked).filter(okUid).slice(-200);
  const rd = s.raid || {};
  s.raid = { code: typeof rd.code === 'string' && /^[A-Z2-9]{6}$/.test(rd.code) ? rd.code : null, week: wkStr(rd.week),
    dmg: Math.max(0, Math.floor(num(rd.dmg))), claimed: wkStr(rd.claimed) };
  s.petGrowth = Object.fromEntries(Object.entries(s.petGrowth && typeof s.petGrowth === 'object' ? s.petGrowth : {})
    .filter(([id]) => itemById(id)?.slot === 'pet').map(([id, f]) => [id, Math.max(0, Math.floor(num(f)))]));

  const c = s.counters;
  s.counters = Object.fromEntries(Object.keys(freshState().counters).map((k) => [k, Math.max(0, num(c[k]))]));
  s.counters.nightOwl = c.nightOwl === true;
  s.counters.lastActiveDay = typeof c.lastActiveDay === 'string' ? str(c.lastActiveDay, 10) : null;
  s.settings = { sound: s.settings.sound !== false, useCustomBody: s.settings.useCustomBody !== false,
    remind: ['off', '15', '60', '180', '1440'].includes(s.settings.remind) ? s.settings.remind : '60',
    nudges: s.settings.nudges !== false, leaderboard: s.settings.leaderboard !== false,
    voice: s.settings.voice !== false,
    calm: s.settings.calm === true, gentle: s.settings.gentle === true, topThree: s.settings.topThree === true,
    timeCheck: ['0', '5', '10', '15'].includes(s.settings.timeCheck) ? s.settings.timeCheck : '0',
    penalties: ['normal', 'gentle', 'off'].includes(s.settings.penalties) ? s.settings.penalties : 'normal',
    restDays: Array.isArray(s.settings.restDays) ? [...new Set(s.settings.restDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].slice(0, 3) : [] };
  s.welcomed = true;
  s.updatedAt = Math.max(0, num(s.updatedAt));
  return s;
}

function openSaveDialog(mode) {
  const exporting = mode === 'export';
  const code = $('#save-code');
  $('#save-title').textContent = exporting ? 'Export Save' : 'Import Save';
  $('#save-hint').textContent = exporting
    ? 'Copy this code (or download it as a file). Then, where you want your hero, open Hero → Import save and paste it in.'
    : 'Paste a save code, or choose a save file. This REPLACES the hero on this device.';
  code.value = exporting ? encodeSave(state) : '';
  code.readOnly = exporting;
  code.placeholder = exporting ? '' : 'Paste your save code here (starts with QUESTLOG1:)';
  $('#save-actions').innerHTML = exporting
    ? `<button class="btn btn-gold" data-action="copy-save">📋 Copy code</button>
       <button class="btn" data-action="download-save">💾 Download file</button>`
    : `<button class="btn" data-action="choose-save-file">📂 Choose file</button>
       <button class="btn btn-gold" data-action="apply-import">✅ Import</button>`;
  $('#save-dialog').showModal();
  if (exporting) { code.focus(); code.select(); }
}

async function copySaveCode() {
  const code = $('#save-code');
  try {
    await navigator.clipboard.writeText(code.value); // only works on https:// or localhost
  } catch {
    // Fallback for plain http:// (like your PC's 10.0.0.x address): select + old-style copy
    code.focus();
    code.select();
    code.setSelectionRange(0, code.value.length);
    document.execCommand('copy');
  }
  toast('Save code copied. Guard it like treasure.');
}

function downloadSave() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `taskcrawler-${state.hero.name.replace(/[^\w-]+/g, '_')}-${dayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Save file downloaded.');
}

function importSave(text) {
  if (!text.trim()) { toast('Paste a save code first.'); return; }
  let next;
  try {
    next = sanitizeSave(decodeSave(text));
  } catch {
    toast('That save code is broken or incomplete. Make sure you copied ALL of it.');
    return;
  }
  if (!confirm(`Import ${next.hero.name} (Level ${next.hero.level} ${next.hero.cls})?\n\nThis REPLACES the hero currently on this device.`)) return;
  state = next;
  resetDailies();
  checkBossWeek();
  save();
  render();
  $('#save-dialog').close();
  queuePopup({
    kind: 'intro', tier: 'gold', banner: 'HERO RESTORED',
    iconHtml: avatarSVG(state.avatar, state.equip),
    name: state.hero.name, desc: `Level ${state.hero.level} ${state.hero.cls}`,
    quip: 'Your hero has been summoned to this device, gear and grudges intact. The dungeon remembers you.',
    reward: `🪙 ${state.hero.gold} · 🏆 ${Object.keys(state.achievements).length} achievements`,
    button: 'Continue the Crawl',
  });
}

// ----- Shop -----
let shopFilter = 'home'; // 'home' = category buttons + weekly sale; 'all' or a slot = item list
let shopPreview = null; // item id being "tried on"

// skills.js loads after this file: fall back to the plain values until it has
/* Weekly sale ("Featured Discount"): the same 6 items for everyone, picked from the week's date.
   Each is 20-40% off until the week ends (Monday 00:00). */
const SALE_SIZE = 6;
let saleCache = null;
function weeklySale() {
  const key = weekKey();
  if (saleCache && saleCache.key === key) return saleCache;
  let h = 2166136261; // seed from the week, so it's stable all week and changes every Monday
  for (const ch of 'sale:' + key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
  const pool = ITEMS.filter((i) => !i.creatorOnly && !i.bossOnly && !i.season && i.price > 0).sort((a, b) => a.id < b.id ? -1 : 1);
  const off = {};
  const picks = [];
  while (picks.length < SALE_SIZE && pool.length) {
    const it = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    picks.push(it.id);
    off[it.id] = [20, 25, 30, 35, 40][Math.floor(rnd() * 5)];
  }
  saleCache = { key, picks, off };
  return saleCache;
}

/* ----- Seasonal packs (seasonal.js) -----
   Each season shows ONE pack a week (weeks run Monday to Sunday, local time), cycling through its packs.
   In the season's last week every pack comes back at once. Buy a whole pack at 20% off (only the
   pieces you don't own count), or pieces one by one. Outside its window a seasonal item can't be bought. */
const SEASONS = {
  spring:    { name: 'Spring Bloom',    icon: '🌸', from: [3, 1],   to: [6, 1] },   // Mar 1 - May 31
  summer:    { name: 'Summer Sun',      icon: '☀️', from: [6, 1],   to: [9, 1] },   // Jun 1 - Aug 31
  halloween: { name: 'Halloween Haunt', icon: '🎃', from: [10, 1],  to: [11, 8] },  // Oct 1 - Nov 7
  winter:    { name: 'Winter Frost',    icon: '❄️', from: [12, 1],  to: [3, 1] },   // Dec 1 - Feb 28/29
};
const PACK_OFF = 20;
const PACK_LEVEL = 3; // seasonal gear (whole packs and single pieces) unlocks at level 3, whatever its rarity
const itemLevel = (item) => (item.season ? PACK_LEVEL : RARITY[item.rarity].level);
const seasonNow = () => (window.SEASON_TEST_DATE ? new Date(window.SEASON_TEST_DATE) : new Date());
// The season running on date d: { id, start, end } (end is the first moment after it), or null
function seasonAt(d = seasonNow()) {
  for (const [id, se] of Object.entries(SEASONS)) {
    for (const y of [d.getFullYear() - 1, d.getFullYear()]) {
      const start = new Date(y, se.from[0] - 1, se.from[1]);
      const end = new Date(se.to[0] < se.from[0] ? y + 1 : y, se.to[0] - 1, se.to[1]);
      if (d >= start && d < end) return { id, start, end };
    }
  }
  return null;
}
// Next season to start after date d
function nextSeason(d = seasonNow()) {
  let best = null;
  for (const [id, se] of Object.entries(SEASONS)) {
    for (const y of [d.getFullYear(), d.getFullYear() + 1]) {
      const start = new Date(y, se.from[0] - 1, se.from[1]);
      if (start > d && (!best || start < best.start)) best = { id, start };
    }
  }
  return best;
}
// What the seasonal shop shows right now
function seasonalShop(d = seasonNow()) {
  const cur = seasonAt(d);
  if (!cur) return null;
  const packs = SEASONAL_PACKS.filter((p) => p.season === cur.id);
  const wk = weekStart(d).getTime();
  const lastWeek = weekStart(new Date(cur.end.getTime() - 1)).getTime();
  const final = wk >= lastWeek;
  const idx = Math.round((wk - weekStart(cur.start).getTime()) / 6048e5); // whole weeks (DST-safe rounding)
  const active = final ? packs : [packs[idx % packs.length]];
  const nextWk = new Date(wk); nextWk.setDate(nextWk.getDate() + 7);
  const nextFinal = !final && nextWk.getTime() >= lastWeek;
  const next = final ? null : nextFinal ? 'all' : packs[(idx + 1) % packs.length];
  return { ...cur, packs, active, final, next, ends: Math.max(1, Math.ceil((cur.end - d) / 864e5)) };
}
const packItems = (packId) => ITEMS.filter((i) => i.pack === packId);
const inRotation = (item) => {
  if (!item.season) return true;
  const sh = seasonalShop();
  return !!sh && sh.active.some((p) => p.id === item.pack);
};
function packOffer(packId) {
  const items = packItems(packId);
  const left = items.filter((i) => !state.inventory.includes(i.id));
  const full = left.reduce((n, i) => n + shopPrice(i), 0);
  const price = Math.round(full * (100 - PACK_OFF) / 100);
  const needLevel = left.length ? PACK_LEVEL : 0;
  return { items, left, full, price, needLevel };
}
function buyPack(packId) {
  const pack = SEASONAL_PACKS.find((p) => p.id === packId);
  if (!pack || !inRotation(packItems(packId)[0])) return;
  const o = packOffer(packId);
  if (!o.left.length || state.hero.level < o.needLevel || state.hero.gold < o.price) return;
  state.hero.gold -= o.price;
  for (const it of o.left) { state.inventory.push(it.id); state.equip[it.slot] = it.id; }
  state.counters.purchases += o.left.length;
  shopPreview = null;
  playSound('buy');
  queuePopup({
    kind: 'item', tier: RARITY.legendary.tier,
    banner: 'PACK ACQUIRED!', iconHtml: avatarSVG(state.avatar, state.equip),
    name: `${SEASONS[pack.season].icon} ${pack.name} Pack`, desc: `${o.left.length} item${o.left.length === 1 ? '' : 's'} · saved 🪙 ${o.full - o.price}`,
    quip: 'The whole set. Seasonal drip, fully assembled.', reward: `All equipped! Gear Score: ${gearScore()}`, button: 'Looking festive',
  });
  checkAchievements();
  save(); render();
}
function seasonalHTML() {
  const sh = seasonalShop();
  if (!sh) {
    const nx = nextSeason();
    if (!nx) return '';
    const days = Math.ceil((nx.start - seasonNow()) / 864e5);
    return `<div class="season-soon">${SEASONS[nx.id].icon} <b>${SEASONS[nx.id].name}</b> packs arrive in ${days} day${days === 1 ? '' : 's'}.</div>`;
  }
  const se = SEASONS[sh.id];
  const wkLeft = Math.max(1, Math.ceil((weekEnd(seasonNow()).getTime() - seasonNow().getTime()) / 864e5));
  const sub = sh.final
    ? `🎉 Final week! Every pack is back · season ends in ${sh.ends} day${sh.ends === 1 ? '' : 's'}`
    : `This week's pack · ${wkLeft} day${wkLeft === 1 ? '' : 's'} left · next: ${sh.next === 'all' ? 'all packs return for the final week' : sh.next.name}`;
  const packs = sh.active.map((p) => {
    const o = packOffer(p.id);
    const eq = { ...state.equip };
    o.items.forEach((i) => { eq[i.slot] = i.id; });
    let btn;
    if (!o.left.length) btn = '<button class="btn shop-btn equipped" disabled>✓ Pack complete</button>';
    else if (state.hero.level < o.needLevel) btn = `<button class="btn shop-btn" disabled>🔒 Level ${o.needLevel} for the pack</button>`;
    else if (state.hero.gold < o.price) btn = `<button class="btn shop-btn" disabled>🪙 <s>${o.full}</s> ${o.price}</button>`;
    else btn = `<button class="btn btn-gold shop-btn" data-action="buy-pack" data-id="${p.id}">Buy whole pack 🪙 <s>${o.full}</s> ${o.price}</button>`;
    return `<div class="season-pack">
      <div class="pack-top">
        <div class="pack-hero">${avatarSVG(state.avatar, eq, { cls: 'idle' })}</div>
        <div class="pack-info">
          <div class="pack-name">${p.name}</div>
          <div class="pack-meta">${o.items.length - o.left.length} / ${o.items.length} owned${o.left.length ? ` · save ${PACK_OFF}%` : ''}</div>
          ${btn}
        </div>
      </div>
      <div class="shop-grid">${o.items.map(shopCard).join('')}</div>
    </div>`;
  }).join('');
  return `<div class="season-shop season-${sh.id}">
    <div class="feature-title">${se.icon} ${se.name}</div>
    <div class="feature-sub">${sub}</div>
    ${packs}
  </div>`;
}
const saleOff = (item) => weeklySale().off[item.id] || 0;
const basePrice = (item) => (typeof priceOf === 'function' ? priceOf(item) : item.price);
const shopPrice = (item) => Math.round(basePrice(item) * (100 - saleOff(item)) / 100);
const priceTag = (item) => saleOff(item) ? `<s>${basePrice(item)}</s> ${shopPrice(item)}` : `${shopPrice(item)}`;
const itemText = (item) => (typeof itemStatsText === 'function' ? itemStatsText(item) : `⚡ +${item.power}% gold`);

function canBuy(item) {
  if (state.inventory.includes(item.id)) return { ok: false, why: 'owned' };
  if (item.creatorOnly) return { ok: false, why: 'creator' }; // creator.js: never for sale
  if (item.bossOnly) return { ok: false, why: 'boss' }; // relics only drop from bosses
  if (item.season && !inRotation(item)) return { ok: false, why: 'season' }; // seasonal: only in its week
  if (state.hero.level < itemLevel(item)) return { ok: false, why: 'level' };
  if (state.hero.gold < shopPrice(item)) return { ok: false, why: 'gold' };
  return { ok: true };
}

function buyItem(id) {
  const item = itemById(id);
  if (!item || !canBuy(item).ok) return;
  state.hero.gold -= shopPrice(item);
  state.inventory.push(id);
  state.equip[item.slot] = id; // auto-equip new toys
  state.counters.purchases += 1;
  shopPreview = null;
  playSound('buy');
  queuePopup({
    kind: 'item', tier: RARITY[item.rarity].tier,
    banner: 'ITEM ACQUIRED!', iconHtml: avatarSVG(state.avatar, state.equip),
    name: item.name, desc: `${RARITY[item.rarity].label} ${SLOTS[item.slot].label} · ${itemText(item)}`,
    quip: item.desc, reward: `Equipped! Gear Score: ${gearScore()}`, button: 'Looking good',
  });
  checkAchievements();
  save(); render();
}

function toggleEquip(id) {
  const item = itemById(id);
  if (!item || !state.inventory.includes(id)) return;
  state.equip[item.slot] = state.equip[item.slot] === id ? null : id;
  shopPreview = null;
  playSound('blip');
  checkAchievements();
  save(); render();
}

// ----- Avatar customization -----
let lookDraft = null;
let customBodyDraft = true;

function openCustomize() {
  lookDraft = { ...state.avatar };
  customBodyDraft = state.settings.useCustomBody !== false;
  renderLookOptions();
  $('#avatar-dialog').showModal();
}

// Race is chosen on the create-hero screen when accounts are on (and locked with name & class)
const raceEditable = () => !ACCOUNTS_ON && !state.hero.locked;

function setLook(key, value) {
  const prevRace = lookDraft.race;
  lookDraft[key] = value;
  if (key === 'race') applyRaceDefaults(lookDraft, value, prevRace);
  renderLookOptions();
}

// Picking a race suggests its usual look (orcs are green, dwarves are bearded...).
// Switching to another race undoes it: your own skin tone comes back and the
// dwarf beard goes away (unless you picked a different beard yourself).
const RACE_SKINS = new Set(Object.values(RACES).map((r) => r.skin).filter(Boolean));
let naturalSkin = null; // the last skin tone you had that isn't a race color
function applyRaceDefaults(look, race, prevRace) {
  const r = RACES[race], prev = RACES[prevRace];
  if (!r) return;
  if (!RACE_SKINS.has(look.skin)) naturalSkin = look.skin;
  if (r.skin) look.skin = r.skin;
  else if (RACE_SKINS.has(look.skin)) look.skin = naturalSkin || DEFAULT_LOOK.skin;
  if (prev && prev.facial && look.facial === prev.facial && r.facial !== prev.facial) look.facial = 'none';
  if (r.facial && look.facial === 'none') look.facial = r.facial;
}

function randomizeLook() {
  for (const [key, opts] of Object.entries(LOOK_OPTIONS)) {
    if (key === 'race' && !raceEditable()) continue;
    lookDraft[key] = pick(opts);
  }
  renderLookOptions();
}

function saveLook() {
  state.avatar = { ...lookDraft };
  state.settings.useCustomBody = customBodyDraft;
  save(); render();
  $('#avatar-dialog').close();
  toast('New look saved. The mirror in the dungeon has filed a complaint.');
}

/* ==========================================================
   6. RENDERING
   ========================================================== */
function esc(str) {
  return String(str).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function render() {
  renderHUD();
  renderQuests();
  renderGoals();
  renderBoss();
  renderHero();
  renderShop();
  renderTrophies();
  renderSettings();
  if (typeof renderChestTray === 'function') renderChestTray();
  if (typeof renderWorld === 'function') renderWorld();
  if (typeof renderSkills === 'function') renderSkills();
  if (typeof renderFocusWorld === 'function') renderFocusWorld();
}

function renderHUD() {
  const h = state.hero;
  const need = xpToNext(h.level);
  $('#hud-avatar').innerHTML = avatarSVG(state.avatar, { ...state.equip, pet: null, weapon: null, offhand: null },
                                         { view: '34 -6 132 132' });
  $('#hud-name').textContent = h.name;
  const race = RACES[state.avatar.race];
  $('#hud-class').textContent = `${race && state.avatar.race !== 'human' ? race.label + ' ' : ''}${h.cls}`;
  $('#hud-level').textContent = h.level;
  $('#hud-gold').textContent = h.gold;
  $('#xp-fill').style.width = `${(h.xp / need) * 100}%`;
  $('#xp-text').textContent = `${h.xp} / ${need} XP`;
}

function questCard(q) {
  const s = STATS[q.stat], d = DIFFICULTIES[q.difficulty];
  const hasDeadline = q.due && !q.daily;
  const t = hasDeadline && !q.done ? threatOf(q.due) : null;
  const wait = q.done ? 0 : readyIn(q);
  const stepped = q.steps > 1, doneSteps = q.done ? q.steps : q.stepsDone || 0;
  const chunkLbl = q.chunk ? ` · ${esc(q.chunk)} each` : '';
  return `
    <li class="card quest ${q.done ? 'done' : ''} ${wait ? 'forming' : ''}" data-id="${q.id}" ${t ? `data-threat="${t.tier}"` : ''}
      style="--stat-color:${s.color}">
      <button class="check ${stepped && !q.done ? 'check-step' : ''}" data-action="${q.done ? 'uncomplete-quest' : 'complete-quest'}" data-id="${q.id}"
        aria-label="${q.done ? 'Mark not done' : stepped ? 'Finish a chunk of' : 'Complete'}: ${esc(q.title)}">${stepped && !q.done ? '🧩' : ''}</button>
      <div class="card-body">
        <div class="card-title">${esc(q.title)}</div>
        ${q.sharedFrom ? `<div class="from-friend">📬 from ${esc(displayName(q.sharedFrom.name || 'a friend'))}</div>` : ''}
        <div class="card-meta">
          <span class="tag">${s.icon} ${q.stat}</span>
          <span class="tag diff-${q.difficulty}"><span class="tag-ic">🎲</span> ${d.label}</span>
          ${q.daily ? `<span class="tag repeat-tag">${REPEATS[repeatOf(q)].icon} ${REPEATS[repeatOf(q)].label}</span>` : ''}
          ${q.daily && typeof runOf === 'function' && runOf(q) > 1 ? `<span class="tag run-tag" title="${runOf(q)} in a row">🔥 ${runOf(q)}</span>` : ''}
          ${q.done ? '' : `<span class="tag xp">+${d.xp} XP</span>`}
          ${q.done && hasDeadline ? (q.onTime ? '<span class="tag good">⏱ On time</span>' : '<span class="tag diff-deadly">🐢 Late</span>') : ''}
          ${q.fee && !q.done ? `<span class="tag diff-deadly">💸 -${q.fee}</span>` : ''}
        </div>
        ${stepped ? `<div class="steps" aria-label="${doneSteps} of ${q.steps} chunks done">
          <div class="step-pips">${Array.from({ length: q.steps }, (_, i) => `<span class="pip ${i < doneSteps ? 'on' : ''}"></span>`).join('')}</div>
          <div class="step-label">${q.stepNames
            ? (q.done ? `✅ All ${q.steps} steps done` : `☑️ ${doneSteps}/${q.steps} · Next: <b>${esc(q.stepNames[doneSteps] || '')}</b>`)
            : `🧩 ${doneSteps}/${q.steps} chunks${chunkLbl}`}</div></div>` : ''}
        ${q.note ? `<button type="button" class="note-line" data-action="quest-note" data-id="${q.id}">📝 ${esc(q.note)}</button>` : ''}

        ${wait ? `<div class="forming-tag" data-ready="${questReadyAt(q)}">⏳ ${stepped && q.stepAt ? 'Next chunk' : 'Ready'} in <span>${fmtWait(wait)}</span></div>` : ''}
        ${t ? threatHTML(q.due, { qid: q.id }) : ''}
        ${t && !t.overdue && !NativeWidget ? `<button class="cal-btn" data-action="quest-calendar" data-id="${q.id}">📅 Add to calendar</button>` : ''}
        ${!q.done ? `<div class="quest-acts">
          <button type="button" class="chip-btn start-btn" data-action="quest-timer" data-id="${q.id}">▶ ${chunkMinutes(q.chunk) ? `Start ${esc(q.chunk)}` : 'Just 2 min'}</button>
          ${t && t.overdue ? `<button type="button" class="chip-btn" data-action="quest-resched" data-id="${q.id}">📅 Reschedule</button>` : ''}
          ${!q.note ? `<button type="button" class="chip-btn ghost-btn" data-action="quest-note" data-id="${q.id}" aria-label="Add a note">📝</button>` : ''}
          ${typeof CLOUD !== 'undefined' && CLOUD.user && (state.friends || []).length + (state.raid.code ? 1 : 0) ? `<button type="button" class="chip-btn ghost-btn" data-action="quest-share" data-id="${q.id}" aria-label="Send to a friend">👥</button>` : ''}
        </div>` : ''}
      </div>
      <button class="icon-btn" data-action="delete-quest" data-id="${q.id}" aria-label="Delete">✕</button>
    </li>`;
}

// A quest's tags (stat, difficulty, repeat, XP) should sit on ONE line.
// On narrow phones, shrink them step by step only as much as needed,
// instead of letting the last ones drop onto a second line.
function fitQuestTags() {
  const metas = [...document.querySelectorAll('.card.quest .card-meta')];
  const LEVELS = ['', 'tight', 'tighter'];
  const fits = (m) => !m.firstElementChild || m.scrollHeight <= m.firstElementChild.offsetHeight + 2;
  // Every quest uses the same size (the smallest any of them needs), so the list looks even
  let level = 0;
  metas.forEach((m) => m.classList.remove('tight', 'tighter'));
  while (level < LEVELS.length - 1 && !metas.every(fits)) {
    level += 1;
    metas.forEach((m) => { m.classList.remove('tight', 'tighter'); m.classList.add(LEVELS[level]); });
  }
}
let fitTimer = null;
addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitQuestTags, 150); });

function renderQuests() {
  // Quests with deadlines float to the top, soonest first
  const dueKey = (q) => (q.due && !q.daily ? q.due : Number.MAX_SAFE_INTEGER);
  const active = state.quests.filter((q) => !q.done).sort((a, b) => dueKey(a) - dueKey(b));
  const done = state.quests.filter((q) => q.done && !q.cleared);
  // Fewer on screen (kind.js): low-energy day shows 3 small ones; "top 3" hides the rest behind a button
  const shown = typeof visibleQuests === 'function' ? visibleQuests(active) : { list: active, hidden: 0 };
  $('#quest-list').innerHTML = shown.list.map(questCard).join('') + (shown.hidden
    ? `<li class="more-quests"><button type="button" class="chip-btn" data-action="show-more-quests">${shown.label || `Show ${shown.hidden} more quest${shown.hidden === 1 ? '' : 's'}`}</button></li>` : '');
  if (typeof renderKindBar === 'function') renderKindBar();
  $('#quest-done-list').innerHTML = done.map(questCard).join('');
  fitQuestTags();
  $('#quest-empty').hidden = active.length > 0;
  $('#quest-tip').hidden = !state.quests.length;
  $('#done-section').hidden = done.length === 0;
}

function goalCard(g) {
  const s = STATS[g.stat];
  const pct = Math.round((g.progress / g.target) * 100);
  const big = g.target >= 20;
  return `
    <li class="card goal ${g.done ? 'done' : ''}" data-id="${g.id}" style="--stat-color:${s.color}">
      <div class="card-body">
        <div class="goal-head">
          <div class="card-title">${esc(g.title)}</div>
          <button class="icon-btn" data-action="delete-goal" data-id="${g.id}" aria-label="Delete">✕</button>
        </div>
        <div class="progress">
          <div class="progress-fill" style="width:${pct}%"></div>
          <span>${g.progress} / ${g.target} ${esc(g.unit || '')} · ${pct}%</span>
        </div>
        <div class="goal-actions">
          <span class="tag">${s.icon} ${g.stat}</span>
          ${g.done
            ? '<span class="conquered">🏆 CONQUERED</span>'
            : `<button class="step" data-action="goal-step" data-delta="-1" data-id="${g.id}" aria-label="Minus one">−1</button>
               <button class="step plus" data-action="goal-step" data-delta="1" data-id="${g.id}" aria-label="Plus one">+1</button>
               ${big ? `<button class="step plus" data-action="goal-step" data-delta="5" data-id="${g.id}" aria-label="Plus five">+5</button>` : ''}`}
        </div>
      </div>
    </li>`;
}

function renderGoals() {
  const goals = [...state.goals].sort((a, b) => a.done - b.done);
  $('#goal-list').innerHTML = goals.map(goalCard).join('');
  $('#goal-empty').hidden = state.goals.length > 0;
}

function renderSettings() {
  $('#sound-toggle').checked = state.settings.sound;
  if (typeof renderComfort === 'function') renderComfort();
  $('#nudge-toggle').checked = state.settings.nudges;
  if (typeof renderLeaderboardSetting === 'function') renderLeaderboardSetting();
  const where = NativeWidget ? 'Android app' : (window.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'installed web app' : 'web');
  $('#version-line').textContent = `TaskCrawler v${APP_VERSION} · ${where}`;
}

function renderHero() {
  $('#hero-avatar').innerHTML = avatarSVG(state.avatar, state.equip, { cls: 'idle' });
  if (typeof renderFriends === 'function') renderFriends();
  const nameInput = $('#hero-name');
  if (document.activeElement !== nameInput) nameInput.value = state.hero.name;
  $('#hero-class').value = state.hero.cls;
  // Race and class were chosen for good when the hero was created; the name can change any time
  nameInput.disabled = false;
  $('#hero-class').disabled = state.hero.locked && !meCreator(); // the creator can switch class any time
  $('#hero-class option[value="Creator"]').hidden = !meCreator();
  $('#hero-locked-hint').hidden = !state.hero.locked;

  $('#gear-score-label').textContent = `⚡ Gear Score ${gearScore()} (+${gearScore()}% gold)`;
  $('#equip-list').innerHTML = Object.entries(SLOTS).map(([slot, s]) => {
    const item = itemById(state.equip[slot]);
    return `
      <button class="equip-slot" data-action="goto-shop" data-slot="${slot}">
        <span class="slot-icon">${s.icon}</span>
        <b style="${item ? `color:${RARITY[item.rarity].color}` : ''}">${item ? item.name : 'Empty'}</b>
        ${s.label}
      </button>`;
  }).join('');

  $('#stats').innerHTML = Object.entries(STATS).map(([key, s]) => {
    const score = statScore(state.stats[key]);
    return `
      <div class="stat" style="--stat-color:${s.color}">
        <div class="stat-abbr">${s.icon} ${key}</div>
        <div class="stat-score">${score}</div>
        <div class="stat-mod">${fmtMod(statMod(score))}</div>
        <div class="stat-name">${s.hint}</div>
      </div>`;
  }).join('');

  const c = state.counters;
  const records = [
    [c.questsDone, 'Quests completed'], [c.goalsDone, 'Goals conquered'],
    [c.bossesDefeated, 'Bosses defeated'], [c.onTime, 'Deadlines beaten'],
    [`${currentStreak()}🔥`, 'Current streak (days)'], [c.bestStreak, 'Best streak'],
    [c.crits, 'Nat 20s'], [c.fumbles, 'Nat 1s'],
    [c.totalXp, 'Lifetime XP'], [state.hero.gold, 'Gold'],
  ];
  $('#records').innerHTML = records.map(([v, label]) =>
    `<div class="record"><b>${v}</b><span>${label}</span></div>`).join('');
}

function renderShop() {
  const previewEquip = { ...state.equip };
  const pItem = itemById(shopPreview);
  if (pItem) previewEquip[pItem.slot] = pItem.id;
  $('#shop-avatar').innerHTML = avatarSVG(state.avatar, previewEquip, { cls: 'idle' });
  $('#shop-gold').textContent = state.hero.gold;
  $('#shop-gear').textContent = `${gearScore()} (+${gearScore()}% gold)`;
  $('#shop-preview-label').textContent = pItem ? `Trying on: ${pItem.name}` : 'Tap any item to try it on.';

  const slotOrder = Object.keys(SLOTS);
  const visible = (i) => (!i.creatorOnly || (meCreator() && state.inventory.includes(i.id))) // only the creator sees the creator set
    && (!i.season || state.inventory.includes(i.id) || inRotation(i)); // seasonal gear: this week's pack, or yours already
  const sortItems = (a, b) => slotOrder.indexOf(a.slot) - slotOrder.indexOf(b.slot)
    || !!b.creatorOnly - !!a.creatorOnly || !!a.bossOnly - !!b.bossOnly || shopPrice(a) - shopPrice(b); // creator set first, relics last in each slot

  $('#shop-season').innerHTML = shopFilter === 'home' ? seasonalHTML() : '';
  if (shopFilter === 'home') {
    // Big category buttons
    const cats = [...Object.entries(SLOTS), ['all', { label: 'All Items', icon: '✨' }]].map(([k, sl]) => {
      const list = ITEMS.filter((i) => visible(i) && (k === 'all' || i.slot === k));
      const owned = list.filter((i) => state.inventory.includes(i.id)).length;
      const show = k === 'all' ? null : itemById(state.equip[k]) || list.find((i) => !i.bossOnly) || list[0];
      const onSale = weeklySale().picks.filter((id) => list.some((i) => i.id === id) && !state.inventory.includes(id)).length;
      return `<button type="button" class="shop-cat" data-action="shop-filter" data-slot="${k}">
        <span class="cat-art">${show ? itemPreviewSVG(show) : '<span class="cat-icon">✨</span>'}</span>
        <span class="cat-name">${sl.icon} ${sl.label}</span>
        <span class="cat-count">${owned} / ${list.length} owned</span>
        ${onSale ? `<span class="cat-sale">🏷️ ${onSale} on sale</span>` : ''}
      </button>`;
    }).join('');
    $('#shop-filters').className = 'shop-cats';
    $('#shop-filters').innerHTML = cats;
    // Featured Discount: this week's sale
    const sale = weeklySale();
    const items = sale.picks.map(itemById).filter(Boolean);
    const left = Math.max(1, Math.ceil((weekEnd().getTime() - Date.now()) / 864e5));
    $('#shop-grid').className = 'shop-feature';
    $('#shop-grid').innerHTML = `
      <div class="feature-head">
        <div><div class="feature-title">🏷️ Featured Discount</div>
          <div class="feature-sub">New deals every Monday · ${left} day${left === 1 ? '' : 's'} left</div></div>
      </div>
      <div class="shop-grid">${items.map(shopCard).join('')}</div>`;
    return;
  }

  // One category (or everything)
  const label = shopFilter === 'all' ? '✨ All Items' : `${SLOTS[shopFilter].icon} ${SLOTS[shopFilter].label}`;
  $('#shop-filters').className = 'shop-cathead';
  $('#shop-filters').innerHTML = `
    <button type="button" class="chip-btn" data-action="shop-filter" data-slot="home">← Shop</button>
    <div class="cathead-title">${label}</div>
    <div class="cathead-chips">${[['all', { icon: '✨', label: 'All' }], ...Object.entries(SLOTS)].map(([k, sl]) =>
      `<button class="chip-btn ${shopFilter === k ? 'sel' : ''}" data-action="shop-filter" data-slot="${k}" aria-label="${sl.label}">${sl.icon}</button>`).join('')}</div>`;
  $('#shop-grid').className = 'shop-grid';
  $('#shop-grid').innerHTML = ITEMS.filter((i) => visible(i) && (shopFilter === 'all' || i.slot === shopFilter))
    .sort(sortItems).map(shopCard).join('');
}

function shopCard(item) {
  const rar = RARITY[item.rarity];
  const off = saleOff(item);
  return `
      <div class="shop-item ${shopPreview === item.id ? 'previewing' : ''}" data-rarity="${item.rarity}"
        style="--rarity:${rar.color}" data-action="shop-preview" data-id="${item.id}">
        ${off && !state.inventory.includes(item.id) ? `<span class="sale-badge">-${off}%</span>` : ''}
        <button type="button" class="item-peek" data-action="item-preview" data-id="${item.id}" aria-label="Preview ${esc(item.name)} on your hero">👁 Preview</button>
        <div class="shop-art">${itemPreviewSVG(item)}</div>
        <div class="shop-name">${item.name}</div>
        <div class="shop-rarity">${rar.label} ${SLOTS[item.slot].label}</div>
        <div class="shop-desc">${item.desc}</div>
        <div class="shop-power">${itemText(item)}</div>
        ${item.slot === 'pet' ? '<div class="shop-egg">🥚 Hatches from an egg and grows as you quest</div>' : ''}
        ${shopBtn(item)}
      </div>`;
}

// The buy / equip button for an item (shop card and the preview window)
function shopBtn(item) {
  const rar = RARITY[item.rarity];
  const owned = state.inventory.includes(item.id);
  const equipped = state.equip[item.slot] === item.id;
  const check = canBuy(item);
  let btn;
  {
    if (equipped)                btn = `<button class="btn shop-btn equipped" data-action="toggle-equip" data-id="${item.id}">✓ Equipped</button>`;
    else if (owned)              btn = `<button class="btn shop-btn" data-action="toggle-equip" data-id="${item.id}">Equip</button>`;
    else if (check.why === 'boss')  btn = `<button class="btn shop-btn relic-lock" disabled>💀 Boss drop only</button>`;
    else if (check.why === 'season') btn = `<button class="btn shop-btn" disabled>${SEASONS[item.season].icon} Back in ${SEASONS[item.season].name.split(' ')[0]}</button>`;
    else if (check.why === 'level') btn = `<button class="btn shop-btn" disabled>🔒 Level ${itemLevel(item)}</button>`;
    else if (check.why === 'gold')  btn = `<button class="btn shop-btn" disabled>🪙 ${priceTag(item)}</button>`;
    else                         btn = `<button class="btn btn-gold shop-btn" data-action="buy" data-id="${item.id}">Buy 🪙 ${priceTag(item)}</button>`;
  }
  return btn;
}

/* Item preview: a big look at your hero wearing an item, next to how you look now.
   Opened from 👁 Preview on shop cards and from your equipment slots (Hero tab). */
function openItemPreview(id) {
  const item = itemById(id);
  if (!item) return;
  const rar = RARITY[item.rarity];
  const slot = SLOTS[item.slot];
  const cur = itemById(state.equip[item.slot]);
  const wearing = cur && cur.id === item.id;
  const withIt = { ...state.equip, [item.slot]: item.id };
  const without = { ...state.equip, [item.slot]: wearing ? null : state.equip[item.slot] };
  const d = kindDialog('item-preview', `
    <div class="ip-head" style="--rarity:${rar.color}">
      <div class="ip-name">${esc(item.name)}</div>
      <div class="ip-rarity">${rar.label} ${slot.icon} ${slot.label}</div>
    </div>
    <div class="ip-compare">
      <figure><div class="ip-av">${avatarSVG(state.avatar, without, { cls: 'idle' })}</div>
        <figcaption>${wearing ? 'Without it' : cur ? `Now: ${esc(cur.name)}` : 'Now'}</figcaption></figure>
      <figure class="ip-with" style="--rarity:${rar.color}"><div class="ip-av">${avatarSVG(state.avatar, withIt, { cls: 'idle' })}</div>
        <figcaption>${wearing ? 'Wearing it ✓' : 'With it'}</figcaption></figure>
    </div>
    <div class="ip-art">${itemPreviewSVG(item)}</div>
    <p class="ip-desc">${item.desc}</p>
    <p class="ip-power">${itemText(item)}</p>
    ${item.slot === 'pet' ? '<p class="hint">🥚 Pets hatch from an egg and grow as you quest. The preview shows it fully grown.</p>' : ''}
    <div class="actions">
      <button type="button" class="btn" data-action="kind-close" data-dialog="item-preview">Close</button>
      ${shopBtn(item)}
    </div>`);
  d.classList.add('item-preview');
}

function renderLookOptions() {
  // Preview without a helmet so you can see the hair you're picking
  $('#avatar-preview').innerHTML = avatarSVG(lookDraft, { ...state.equip, head: null }, { cls: 'idle', customBody: customBodyDraft });
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  // Only shown when avatar/body.png (or .webp/.gif/.svg) exists
  const customToggle = CUSTOM_AVATAR.body ? `
    <div class="look-row custom-body-row">
      <div class="look-label">Hero art</div>
      <div class="look-choices">
        <button class="chip-btn ${customBodyDraft ? 'sel' : ''}" data-action="custom-body" data-value="on">🎨 My drawing</button>
        <button class="chip-btn ${customBodyDraft ? '' : 'sel'}" data-action="custom-body" data-value="off">Built-in hero</button>
      </div>
      ${customBodyDraft ? '<p class="hint">Using avatar/' + esc(CUSTOM_AVATAR.body.split('/').pop()) + '. The options below apply to the built-in hero.</p>' : ''}
    </div>` : '';
  $('#look-options').innerHTML = customToggle + Object.entries(LOOK_OPTIONS).filter(([key]) => key !== 'race' || raceEditable()).map(([key, opts]) => `
    <div class="look-row">
      <div class="look-label">${LOOK_LABELS[key]}</div>
      <div class="look-choices">${opts.map((v) => v.startsWith('#')
        ? `<button class="swatch ${lookDraft[key] === v ? 'sel' : ''}" style="--c:${v}" data-action="look" data-key="${key}" data-value="${v}" aria-label="${LOOK_LABELS[key]} ${v}"></button>`
        : `<button class="chip-btn ${lookDraft[key] === v ? 'sel' : ''}" data-action="look" data-key="${key}" data-value="${v}">${OPTION_NAMES[v] || cap(v)}</button>`
      ).join('')}</div>
    </div>`).join('');
}

function renderTrophies() {
  const unlocked = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
  const slain = state.bossHistory.filter((h) => h.status === 'defeated');
  $('#trophy-count').textContent =
    `${unlocked} of ${ACHIEVEMENTS.length} achievements · ${state.goalTrophies.length} goals · ${slain.length} bosses`;

  $('#boss-trophy-section').hidden = slain.length === 0;
  $('#boss-trophies').innerHTML = slain.map((h) => `
    <div class="trophy" data-tier="legendary">
      <div class="t-icon">${bossArtSVG(h.key, 2, { cls: 'mini' })}</div>
      <div class="t-name">${bossDef(h.key).name}</div>
      <div class="t-desc">${esc(h.title)} · ${new Date(h.at).toLocaleDateString()}</div>
    </div>`).join('');

  $('#goal-trophy-section').hidden = state.goalTrophies.length === 0;
  $('#goal-trophies').innerHTML = [...state.goalTrophies].reverse().map((t) => `
    <button class="trophy" data-tier="gold" data-action="replay" data-id="${t.id}">
      <div class="t-icon">🏆</div>
      <div class="t-name">${esc(t.title)}</div>
      <div class="t-desc">${new Date(t.at).toLocaleDateString()}</div>
    </button>`).join('');

  $('#achievements').innerHTML = ACHIEVEMENTS.map((a) => {
    const got = state.achievements[a.id];
    return `
      <button class="trophy ${got ? '' : 'locked'}" data-tier="${a.tier}"
        ${got ? `data-action="replay" data-id="${a.id}"` : 'disabled'}>
        <div class="t-icon">${got ? a.icon : '🔒'}</div>
        <div class="t-name">${got ? a.name : '???'}</div>
        <div class="t-desc">${a.desc}</div>
      </button>`;
  }).join('');
}

/* ==========================================================
   7. EFFECTS
   ========================================================== */
const popupQueue = [];
let popupBusy = false;

function queuePopup(p) {
  popupQueue.push(p);
  if (!popupBusy) {
    popupBusy = true;
    setTimeout(showNextPopup, 650);
  }
}

const TIER_COLORS = {
  bronze: ['#e09452', '#ffd2a1', '#fff'],
  silver: ['#dfe8f2', '#9fb3c8', '#fff'],
  gold: ['#f2c14e', '#ffe9a8', '#ff9f43', '#fff'],
  rare: ['#42a5f5', '#90caf9', '#fff'],
  legendary: ['#b57bff', '#5ec8ff', '#ff7bd5', '#fff'],
  mythic: ['#ff9f43', '#ffe27a', '#ff5722', '#fff'],
  boss: ['#ff4d4d', '#ffe27a', '#ff9f43', '#fff'],
};

function showNextPopup() {
  // A boss cutscene is playing: wait politely, then try again
  // (also while a loot chest is being opened)
  if (cinematicActive || !$('#chest-screen')?.hidden) { setTimeout(showNextPopup, 250); return; }
  const p = popupQueue.shift();
  const el = $('#popup');
  if (!p) { popupBusy = false; return; }

  el.dataset.tier = p.tier || 'gold';
  el.dataset.kind = p.kind;
  $('#popup-banner').textContent = p.banner;
  if (p.iconHtml) $('#popup-icon').innerHTML = p.iconHtml; // e.g. your avatar in new gear
  else $('#popup-icon').textContent = p.icon;
  $('#popup-name').textContent = p.name;
  $('#popup-desc').textContent = p.desc;
  $('#popup-quip').textContent = p.quip;
  $('#popup-reward').textContent = p.reward || '';
  $('#popup-reward').hidden = !p.reward;
  $('#popup-close').textContent = p.button || 'Claim Reward';

  el.hidden = false;
  el.classList.remove('play', 'closing');
  void el.offsetWidth; // force reflow so CSS animations restart
  el.classList.add('play');

  const colors = p.kind === 'levelup' ? ['#5ec8ff', '#8a5cff', '#ffffff', '#f2c14e']
                                      : TIER_COLORS[p.tier] || TIER_COLORS.gold;
  setTimeout(() => {
    const cx = innerWidth / 2, cy = innerHeight / 2;
    burst(cx, cy, { count: 120, colors, power: 13 });
    setTimeout(() => {
      burst(cx - 120, cy - 60, { count: 40, colors, power: 8 });
      burst(cx + 120, cy - 60, { count: 40, colors, power: 8 });
    }, 250);
  }, 330);

  playSound(p.kind === 'levelup' ? 'levelup' : p.kind === 'boss' ? 'boss' : 'fanfare');
  navigator.vibrate?.([40, 60, 120]);
}

function closePopup() {
  const el = $('#popup');
  el.classList.add('closing');
  setTimeout(() => {
    el.hidden = true;
    el.classList.remove('play', 'closing');
    showNextPopup();
  }, 240);
}

let diceHideTimer;
function rollD20Animated() {
  return new Promise((resolve) => {
    const el = $('#dice'), num = $('#dice-num'), cap = $('#dice-caption');
    const result = rollDie(20);
    clearTimeout(diceHideTimer);
    el.hidden = false;
    el.className = 'dice rolling';
    cap.textContent = 'Rolling for loot…';
    let ticks = 0;
    const iv = setInterval(() => {
      num.textContent = rollDie(20);
      if (++ticks < 12) return;
      clearInterval(iv);
      num.textContent = result;
      el.className = 'dice landed' + (result === 20 ? ' crit' : result === 1 ? ' fumble' : '');
      cap.textContent =
        result === 20 ? 'NAT 20! Critical success: double loot!' :
        result === 1  ? 'Nat 1. You did it anyway. It counts. Barely.' :
                        `Rolled ${result}. Loot secured.`;
      if (result === 20) burst(innerWidth / 2, el.getBoundingClientRect().top + 40, { count: 50, colors: ['#ffe27a', '#fff'], power: 9 });
      if (result === 20) playSound('nat20');
      if (result === 1) playSound('nat1');
      diceHideTimer = setTimeout(() => { el.hidden = true; }, 1500);
      resolve(result);
    }, 55);
  });
}

function floatText(text, x, y, cls = '') {
  const s = document.createElement('span');
  s.className = `float-text ${cls}`;
  s.textContent = text;
  s.style.top = `${y}px`;
  document.body.appendChild(s);
  // Keep it on screen: the text is centred on x, so near the left edge (where the
  // quest checkboxes are) it used to hang off the side. 1.15 = its biggest pop.
  const half = (s.offsetWidth * 1.15) / 2 + 8;
  s.style.left = `${Math.max(half, Math.min(innerWidth - half, x))}px`;
  s.addEventListener('animationend', () => s.remove());
}

function bumpChip(sel) {
  const chip = $(sel).closest('.chip');
  chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
}

function toast(text) {
  const t = document.createElement('div');
  t.className = 'sys-box toast';
  t.innerHTML = `<span class="sys-label">SYSTEM:</span> ${esc(text)}`;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); t.addEventListener('animationend', () => t.remove()); }, 3000);
}

// ---- Particle engine
const canvas = $('#fx');
const ctx = canvas.getContext('2d');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let particles = [];
let fxRunning = false;

function sizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function burst(x, y, { count = 40, colors = ['#f2c14e'], power = 8 } = {}) {
  if (reducedMotion || state.settings.calm) count = Math.min(count, reducedMotion ? 8 : 6); // calm mode (kind.js)
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = power * (0.35 + Math.random() * 0.8);
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - power * 0.35,
      life: 1,
      decay: 0.008 + Math.random() * 0.014,
      size: 4 + Math.random() * 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.35,
      color: pick(colors),
      confetti: Math.random() < 0.6,
    });
  }
  if (!fxRunning) { fxRunning = true; requestAnimationFrame(tick); }
}

function tick() {
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  particles = particles.filter((p) => p.life > 0 && p.y < innerHeight + 40);
  for (const p of particles) {
    p.vx *= 0.98;
    p.vy = p.vy * 0.98 + 0.22;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life -= p.decay;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.confetti) {
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size * Math.abs(Math.cos(p.rot * 2)), p.size / 2);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (particles.length) requestAnimationFrame(tick);
  else fxRunning = false;
}

// ---- 8-bit sounds via Web Audio
let audioCtx;
const TUNES = {
  blip:    { notes: [880, 1320], step: 0.06, len: 0.12, type: 'square' },
  fanfare: { notes: [392, 523, 659, 784, 659, 1047], step: 0.1, len: 0.28, type: 'square' },
  levelup: { notes: [523, 659, 784, 1047, 1319], step: 0.08, len: 0.3, type: 'triangle' },
  buy:     { notes: [1319, 1568, 2093, 2637], step: 0.05, len: 0.18, type: 'square' },
  hit:     { notes: [180, 90], step: 0.05, len: 0.15, type: 'sawtooth' },
  alarm:   { notes: [660, 440, 660, 440], step: 0.12, len: 0.12, type: 'square' },
  boss:    { notes: [196, 185, 175, 147], step: 0.18, len: 0.4, type: 'sawtooth' },
  whoosh:  { notes: [900, 700, 500, 320, 200], step: 0.045, len: 0.12, type: 'sawtooth' },
};
/* Richer one-off effects, built from oscillators and noise */
function tone(ctx, { freq, start, len, type = 'square', vol = 0.08, slideTo = null, vibrato = 0, filter = null }) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + len);
  if (vibrato) { // wobble the pitch
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 6; depth.gain.value = vibrato;
    lfo.connect(depth).connect(osc.frequency); lfo.start(start); lfo.stop(start + len + 0.05);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.02);
  gain.gain.setValueAtTime(vol, start + len * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + len);
  let node = osc.connect(gain);
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; node = node.connect(f); }
  node.connect(ctx.destination);
  osc.start(start); osc.stop(start + len + 0.05);
}
const SFX = {
  // NAT 20: quick heroic arpeggio, a shining chord and a few sparkles
  nat20(ctx, t0) {
    [523, 659, 784, 1047].forEach((f, i) => tone(ctx, { freq: f, start: t0 + i * 0.07, len: 0.16 }));
    [1047, 1319, 1568].forEach((f) => tone(ctx, { freq: f, start: t0 + 0.3, len: 0.9, type: 'triangle', vol: 0.06, vibrato: 8 }));
    [2637, 3136, 3520, 4186].forEach((f, i) => tone(ctx, { freq: f, start: t0 + 0.4 + i * 0.09, len: 0.12, type: 'sine', vol: 0.04 }));
  },
  // NAT 1: the sad trombone, wah wah wah waaah
  nat1(ctx, t0) {
    [[311, 0, 0.3], [294, 0.32, 0.3], [277, 0.64, 0.3]].forEach(([f, s, l]) =>
      tone(ctx, { freq: f, start: t0 + s, len: l, type: 'sawtooth', vol: 0.07, filter: 900, slideTo: f * 0.97 }));
    tone(ctx, { freq: 262, start: t0 + 0.96, len: 1.0, type: 'sawtooth', vol: 0.07, filter: 900, slideTo: 240, vibrato: 7 });
  },
  // weapon swing: a burst of noise swept from low to high
  swing(ctx, t0) {
    const len = 0.28, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf; bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(500, t0); bp.frequency.exponentialRampToValueAtTime(3000, t0 + len);
    gain.gain.setValueAtTime(0.0001, t0); gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    src.connect(bp).connect(gain).connect(ctx.destination);
    src.start(t0); src.stop(t0 + len);
  },
};

function playSound(kind) {
  if (!state.settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + 0.02;
    if (SFX[kind]) { SFX[kind](audioCtx, t0); return; }
    const t = TUNES[kind];
    t.notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const start = t0 + i * t.step;
      osc.type = t.type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + t.len);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + t.len + 0.05);
    });
  } catch { /* no audio available */ }
}

/* ==========================================================
   8. WIRING
   ========================================================== */
let currentView = 'quests';

// Boss and Descent share one tab (a switch at the top picks which); the tab remembers the last one
let dungeonSeg = 'boss';
function switchView(view) {
  if (view === 'boss' && dungeonSeg === 'dungeon' && currentView !== 'boss' && currentView !== 'dungeon') view = 'dungeon';
  if (view === 'boss' || view === 'dungeon') dungeonSeg = view;
  currentView = view;
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === (view === 'dungeon' ? 'boss' : view)));
  $('#fab').hidden = view !== 'quests';
  if (view === 'dungeon' && typeof renderDescent === 'function') renderDescent();
  if (view === 'quests') fitQuestTags(); // sizes can only be measured while it's showing
  if (view === 'shop') $('#shopkeeper').innerHTML = `<span class="sys-label">SHOP:</span> ${esc(pick(QUIPS.shopkeeper))}`;
  if (view !== 'shop' && (shopPreview || shopFilter !== 'home')) { shopPreview = null; shopFilter = 'home'; renderShop(); } // the shop opens on its front page
  scrollTo({ top: 0 });
}

function populateSelects() {
  const statOpts = Object.entries(STATS)
    .map(([k, s]) => `<option value="${k}">${s.icon} ${k}: ${s.hint}</option>`).join('');
  $$('.stat-select').forEach((sel) => { sel.innerHTML = statOpts; });
  $('#diff-select').innerHTML = Object.entries(DIFFICULTIES)
    .map(([k, d]) => `<option value="${k}" ${k === 'easy' ? 'selected' : ''}>${d.label} (${d.xp} XP)</option>`).join('');
  $('#hero-class').innerHTML = CLASSES.map((c) => `<option>${c}</option>`).join('') + '<option value="Creator" hidden>✦ Creator</option>';
}

// <input type="datetime-local"> wants "YYYY-MM-DDTHH:MM" in LOCAL time
function toLocalInput(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function duePreset(preset) {
  const d = new Date();
  const endOfDay = (x) => { x.setHours(23, 59, 0, 0); return x; };
  const input = $('#due-input');
  switch (preset) {
    case '1h':       d.setHours(d.getHours() + 1); break;
    case 'tonight':  endOfDay(d); break;
    case 'tomorrow': d.setDate(d.getDate() + 1); endOfDay(d); break;
    case '3d':       d.setDate(d.getDate() + 3); endOfDay(d); break;
    case '1w':       d.setDate(d.getDate() + 7); endOfDay(d); break;
    case 'clear':    input.value = ''; return;
  }
  input.value = toLocalInput(d);
}

// EVENT DELEGATION: one listener for every [data-action] button on the page
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn || btn.disabled) return;
  const { action, id } = btn.dataset;
  switch (action) {
    case 'complete-quest': completeQuest(id, btn.closest('.card'), btn); break;
    case 'uncomplete-quest': uncompleteQuest(id); break;
    case 'delete-quest':   deleteQuest(id); break;
    case 'clear-done':     clearDone(); break;
    case 'pin-widget':     pinWidget(); break;
    case 'goal-step':      stepGoal(id, Number(btn.dataset.delta), btn); break;
    case 'delete-goal':    deleteGoal(id); break;
    case 'replay':         replayTrophy(id); break;
    case 'reset':          resetAll(); break;
    case 'close-dialog':   btn.closest('dialog').close(); break;
    case 'due-preset':     duePreset(btn.dataset.preset); break;
    // boss
    case 'boss-strike':    strikeBossStep(id); break;
    case 'boss-retreat':   retreatBoss(); break;
    // shop
    case 'buy-pack':       buyPack(btn.dataset.id); break;
    case 'shop-filter':    shopFilter = btn.dataset.slot; renderShop(); $('#shop-filters').scrollIntoView({ block: 'start', behavior: 'smooth' }); break;
    case 'shop-preview':   shopPreview = shopPreview === id ? null : id; renderShop(); break;
    case 'buy':            buyItem(id); if ($('#item-preview')?.open) openItemPreview(id); break;
    case 'toggle-equip':   toggleEquip(id); if ($('#item-preview')?.open) openItemPreview(id); break;
    case 'item-preview':   openItemPreview(id); break;
    case 'new-goal':       $('#goal-dialog').showModal(); break;
    case 'goto-shop':      shopFilter = btn.dataset.slot; switchView('shop'); renderShop(); break;
    // avatar
    case 'open-customize': openCustomize(); break;
    case 'look':           setLook(btn.dataset.key, btn.dataset.value); break;
    case 'randomize-look': randomizeLook(); break;
    // save transfer
    case 'export-save':      openSaveDialog('export'); break;
    case 'import-save':      openSaveDialog('import'); break;
    case 'copy-save':        copySaveCode(); break;
    case 'download-save':    downloadSave(); break;
    case 'choose-save-file': $('#save-file').click(); break;
    case 'apply-import':     importSave($('#save-code').value); break;
    case 'custom-body':    customBodyDraft = btn.dataset.value === 'on'; renderLookOptions(); break;
    case 'save-look':      saveLook(); break;
  }
});

// Forms that are re-rendered (boss forms) are also handled by delegation
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (form.id === 'boss-form') {
    e.preventDefault();
    const f = new FormData(form);
    summonBoss(f.get('title').trim(), f.get('steps'));
  } else if (form.id === 'boss-step-form') {
    e.preventDefault();
    addBossStep(new FormData(form).get('text'));
  }
});

$$('.tab').forEach((t) => t.addEventListener('click', () => switchView(t.dataset.view)));

$('#fab').addEventListener('click', () => openQuestDialog());

// LONG PRESS a quest card (half a second) to edit it
(() => {
  let timer = null, start = null, fired = false;
  const cancel = () => { clearTimeout(timer); timer = null; };
  document.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.card.quest');
    if (!card || e.target.closest('button')) return;
    fired = false;
    start = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      const q = state.quests.find((x) => x.id === card.dataset.id);
      if (!q) return;
      fired = true;
      navigator.vibrate?.(30);
      openQuestDialog(q);
    }, 500);
  });
  document.addEventListener('pointermove', (e) => {
    if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
  });
  ['pointerup', 'pointercancel', 'scroll'].forEach((ev) => document.addEventListener(ev, cancel, true));
  // stop the phone's own long-press menu, and the click that follows a long press
  document.addEventListener('contextmenu', (e) => { if (e.target.closest('.card.quest')) e.preventDefault(); });
  document.addEventListener('click', (e) => { if (fired) { fired = false; e.stopPropagation(); e.preventDefault(); } }, true);
})();

// Repeating quests don't get deadlines: hide the field unless it's a one-time quest
$('#repeat-select').addEventListener('change', (e) => { $('#due-wrap').hidden = e.target.value !== 'none'; });

$('#quest-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const dueRaw = f.get('due');
  const fields = {
    title: f.get('title').trim(),
    stat: f.get('stat'),
    difficulty: f.get('difficulty'),
    repeat: f.get('repeat'),
    due: dueRaw ? new Date(dueRaw).getTime() : null,
    steps: Math.max(1, Math.min(10, parseInt(f.get('steps'), 10) || 1)),
    chunk: String(f.get('chunk') || '').trim().slice(0, 24),
    note: String(f.get('note') || '').trim().slice(0, 140),
  };
  if (f.get('steps') === 'list') { // a checklist: one named step per line
    const names = String(f.get('steplist') || '').split('\n').map((t) => t.trim().slice(0, 60)).filter(Boolean).slice(0, 12);
    fields.steps = names.length > 1 ? names.length : 1;
    fields.stepNames = names.length > 1 ? names : undefined;
    fields.chunk = '';
  }
  if (editingQuestId) editQuest(editingQuestId, fields);
  else addQuest(fields);
  editingQuestId = null;
  e.target.reset();
  $('#diff-select').value = 'easy';
  $('#repeat-select').value = 'none';
  $('#due-wrap').hidden = false;
  syncChunkFields();
  $('#quest-dialog').close();
});

$('#goal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  addGoal({
    title: f.get('title').trim(),
    target: Math.max(1, Math.floor(Number(f.get('target')))),
    unit: f.get('unit').trim(),
    stat: f.get('stat'),
  });
  e.target.reset();
  $('#goal-dialog').close();
});

$('#hero-name').addEventListener('change', (e) => {
  if (isRudeName(e.target.value)) {
    toast('That name isn\'t allowed in the dungeon. Please pick another.');
    e.target.value = state.hero.name;
    return;
  }
  const name = e.target.value.trim().slice(0, 30) || 'Crawler';
  if (name === state.hero.name) return;
  state.hero.name = name;
  save(); render();
  toast(`✏️ You are now known as ${name}.`);
  // show the new name on the leaderboard, league and party right away
  if (typeof scheduleLeaguePublish === 'function') { scheduleLeaguePublish(); scheduleRaidPublish(); }
});
$('#hero-class').addEventListener('change', (e) => {
  const v = e.target.value;
  if (state.hero.locked && !meCreator()) return;
  if (v === 'Creator' && !meCreator()) return;
  state.hero.cls = v; save(); render();
  if (meCreator() && typeof scheduleLeaguePublish === 'function') { scheduleLeaguePublish(); scheduleRaidPublish(); }
});
$('#sound-toggle').addEventListener('change', (e) => { state.settings.sound = e.target.checked; save(); });
$('#nudge-toggle').addEventListener('change', (e) => { state.settings.nudges = e.target.checked; save(); });
$('#popup-close').addEventListener('click', closePopup);

// Picking a save file: read it as text and put it in the box, ready to import
$('#save-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $('#save-code').value = await file.text();
  e.target.value = ''; // so choosing the same file again still triggers
  toast(`Loaded ${file.name}. Tap Import to continue.`);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  const changed = resetDailies() | checkBossWeek(); // single | so BOTH run
  if (changed) { save(); render(); }
});
addEventListener('resize', sizeCanvas);

function firstRun() {
  state.welcomed = true;
  const inHours = (h) => Date.now() + h * 3.6e6;
  state.quests = [
    { id: uid(), title: 'Drink a glass of water', stat: 'CON', difficulty: 'trivial', daily: true, done: false },
    { id: uid(), title: 'Read 10 pages', stat: 'INT', difficulty: 'easy', daily: true, done: false },
    { id: uid(), title: 'Pay the electric bill', stat: 'WIS', difficulty: 'easy', daily: false, done: false, due: inHours(5) },
    { id: uid(), title: 'Clean the kitchen', stat: 'DEX', difficulty: 'medium', daily: false, done: false, due: inHours(50) },
  ];
  state.goals = [
    { id: uid(), title: 'Work out 5 times', target: 5, unit: 'workouts', stat: 'STR', progress: 0, best: 0, done: false },
  ];
  state.hero.gold = 60; // starter gold so you can visit the shop right away
  save();
  queuePopup({
    kind: 'intro', tier: 'gold',
    banner: 'WELCOME, CRAWLER', icon: '🧌',
    name: 'The Dungeon Is Open',
    desc: 'Your to-do list is now a dungeon. Every task is a quest.',
    quip: 'Complete quests for XP and gold. Watch the threat meters on deadlines. Summon a weekly boss for your big goal. Spend gold on gear in the Shop. Customize yourself on the Hero tab. Try not to die.',
    reward: '🎁 Starter purse: 60 🪙',
    button: 'Enter the Dungeon',
  });
}

populateSelects();
sizeCanvas();
if (resetDailies() | checkBossWeek()) save();
// With accounts on, the welcome tour starts after you create your hero (gate.js)
const ACCOUNTS_ON = !!(window.FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && !/PASTE/i.test(FIREBASE_CONFIG.apiKey));
if (!state.welcomed && !ACCOUNTS_ON) firstRun();
render();
switchView('quests');
updateThreats();
setInterval(updateThreats, 1000);
pushWidget(); // refresh the Android widget whenever the app opens
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && resetDailies()) { save(); render(); }
});
$('#widget-setting').hidden = !NativeWidget; // the widget button only exists in the Android app

// Look in the avatar/ and bosses/ folders for your own art; redraw once any is found
Promise.all([loadCustomAvatarArt(), loadCustomBossArt()])
  .then(([avatarFound, bossFound]) => { if (avatarFound + bossFound) render(); });

// (Not inside the Android app: it already has every file built in.)
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.Capacitor?.isNativePlatform?.()) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW failed', err));
}

/* Switches at the top of the Dungeon tab (Boss / Descent) and the Hero tab (Hero / Friends) */
function showHeroSeg(seg) {
  $('#hero-sheet').hidden = seg !== 'sheet';
  $('#hero-friends').hidden = seg !== 'friends';
  $$('#hero-seg button').forEach((b) => b.classList.toggle('sel', b.dataset.seg === seg));
  if (seg === 'friends' && typeof renderFriends === 'function') renderFriends();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action="dungeon-seg"], [data-action="hero-seg"]');
  if (!b) return;
  if (b.dataset.action === 'dungeon-seg') switchView(b.dataset.seg);
  else showHeroSeg(b.dataset.seg);
});
