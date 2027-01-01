/* ==========================================================
   focus.js: Focus Expeditions + Weekly Modifiers
   ----------------------------------------------------------
   1. FOCUS EXPEDITION: pick 15 / 25 / 45 minutes. Your hero (and
      companion) walk a torch-lit corridor while you work, finding
      gold along the way. Finish for XP and a chest. The timer is
      saved as an end time, so it keeps running if you leave the
      app. On Android a notification tells you when it's done.
   2. WEEKLY MODIFIERS: every week everyone gets the same twist on
      the rules (Blood Moon, Gold Rush…). skills.js adds the active
      one into bonuses().
   ========================================================== */

/* ---------- 2. Weekly modifiers ---------- */
const WEEK_MODS = [
  { key: 'blood_moon',  icon: '🌕', name: 'Blood Moon',          desc: 'Deadly quests give +50% XP.',                     add: { deadlyXpPct: 50 } },
  { key: 'gold_rush',   icon: '💰', name: 'Gold Rush',           desc: '+25% gold from every quest.',                     add: { goldPct: 25 } },
  { key: 'treasure',    icon: '🎁', name: 'Treasure Tides',      desc: '+10% chance of a loot chest.',                    add: { chestPts: 10 } },
  { key: 'migration',   icon: '👣', name: 'Monster Migration',   desc: 'A wandering monster shows up every day, and they pay +50% gold.', add: { monsterChance: 1, monsterGoldPct: 50 } },
  { key: 'swift',       icon: '🌬️', name: 'Swift Winds',         desc: '+5 minutes of combo time.',                       add: { comboMin: 5 } },
  { key: 'feast',       icon: '🍖', name: 'Feast Days',          desc: 'Your companion eats double snacks.',              add: { petFoodMult: 1 } },
  { key: 'scholar',     icon: '📚', name: "Scholar's Week",      desc: '+25% XP from Intelligence and Wisdom quests.',    add: { statXp: { INT: 25, WIS: 25 } } },
  { key: 'iron',        icon: '🏋️', name: 'Iron Week',           desc: '+25% XP from Strength and Constitution quests.',  add: { statXp: { STR: 25, CON: 25 } } },
  { key: 'stars',       icon: '✨', name: 'Lucky Stars',         desc: 'Critical hits on one more number (19–20).',       add: { critRange: 1 } },
  { key: 'merchant',    icon: '🏪', name: "Merchant's Festival", desc: '15% off everything in the shop.',                 add: { shopPct: 15 } },
  { key: 'early_bird',  icon: '🌅', name: 'Early Bird',          desc: 'Quests finished before 9 AM give +30% XP.',       add: { earlyXpPct: 30 } },
  { key: 'frenzy',      icon: '⏱', name: 'Deadline Frenzy',     desc: 'Beating a deadline pays +25% more XP.',           add: { deadlineXpPct: 25 } },
  { key: 'social',      icon: '🎭', name: 'Festival of Masks',   desc: '+25% XP from Charisma and Dexterity quests.',     add: { statXp: { CHA: 25, DEX: 25 } } },
];
// Same modifier for everyone: counted from the week's Monday, cycling through the list
function weekIndex(d = new Date()) {
  const [y, m, day] = weekKey(d).split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / (7 * 864e5));
}
const weekMod = (d = new Date()) => WEEK_MODS[((weekIndex(d) * 5) % WEEK_MODS.length + WEEK_MODS.length) % WEEK_MODS.length];

function renderWeekMod() {
  const m = weekMod();
  const end = weekEnd();
  const days = Math.max(0, Math.ceil((end - Date.now()) / 864e5));
  for (const el of document.querySelectorAll('.week-mod')) {
    el.innerHTML = `<span class="wm-icon" aria-hidden="true">${m.icon}</span>
      <span class="wm-text"><span class="wm-kind">This week's omen · ${days <= 1 ? 'ends tonight' : `${days} days left`}</span>
      <b>${m.name}</b> <span class="wm-desc">${m.desc}</span></span>`;
  }
}
// First time you open the app in a new week: announce the new omen
function announceWeekMod() {
  if (!state.hero.locked) return;
  const wk = weekKey();
  if (state.seenWeekMod === wk) return;
  const first = !state.seenWeekMod;
  state.seenWeekMod = wk;
  save();
  if (first) return; // brand-new heroes have enough pop-ups already
  const m = weekMod();
  queuePopup({ kind: 'item', tier: 'gold', banner: "THIS WEEK'S OMEN", icon: m.icon, name: m.name,
    desc: m.desc, quip: 'The dungeon shifts. Adapt, Crawler.', button: 'Noted' });
}

/* ---------- 1. Focus expeditions ---------- */
const FOCUS_LENGTHS = [15, 25, 45];
const FOCUS_NOTIFY_ID = 14; // reserved in reminders.js
const FOCUS_FINDS = [
  ['🪙', 'a pouch of coins'], ['💎', 'a loose gem'], ['🗝️', 'an old key (sold it)'], ['🍄', 'a glowing mushroom (sold it)'],
  ['📜', 'a forgotten scroll (sold it)'], ['🦴', 'a suspicious bone (sold it anyway)'], ['🧪', 'an unlabeled potion (sold it, wisely)'],
  ['🕯️', 'a candle stub (somehow worth money)'], ['🥄', 'a silver spoon'], ['🧦', 'a single sock (the Sock Wraith was here)'],
];
let focusTimer = 0;

function focusRewards(mins) {
  return { xp: mins * 2, chest: mins >= 45 ? 'rare' : mins >= 25 ? 'common' : null };
}

function startFocus(mins, questId) {
  if (state.focus || !FOCUS_LENGTHS.includes(mins)) return;
  const now = Date.now();
  // one find every 5 minutes, decided up front
  const finds = [];
  for (let m = 5; m <= mins; m += 5) {
    const f = FOCUS_FINDS[Math.floor(Math.random() * FOCUS_FINDS.length)];
    finds.push({ at: m, icon: f[0], what: f[1], gold: 2 + Math.floor(Math.random() * 6) });
  }
  state.focus = { start: now, end: now + mins * 60000, mins, questId: questId || null, finds };
  save();
  scheduleFocusAlert();
  if (typeof scheduleRaidPublish === 'function') scheduleRaidPublish(); // party sees you focusing
  openFocusScreen();
  playChestSound?.(1);
}

function focusElapsedMin() {
  const f = state.focus;
  return f ? Math.min(f.mins, (Date.now() - f.start) / 60000) : 0;
}

function openFocusScreen() {
  const f = state.focus;
  const scr = $('#focus-screen');
  if (!scr) return;
  scr.hidden = false;
  document.body.classList.add('focus-active');
  $('#focus-pick').hidden = !!f;
  $('#focus-run').hidden = !f;
  if (!f) { renderFocusPick(); return; }
  const it = typeof activePetItem === 'function' ? activePetItem() : null;
  $('#focus-hero').innerHTML = avatarSVG(state.avatar, { ...state.equip, pet: null }, { cls: 'walking' });
  $('#focus-pet').innerHTML = typeof petArt === 'function' ? petArt(petStage(), 'happy') : '';
  $('#focus-pet').hidden = !it && !(state.companion.food >= 10);
  const q = f.questId && state.quests.find((x) => x.id === f.questId);
  $('#focus-quest').textContent = q ? `Working on: ${q.title}` : 'Exploring the depths';
  tickFocus();
  clearInterval(focusTimer);
  focusTimer = setInterval(tickFocus, 1000);
}

function closeFocusScreen() {
  clearInterval(focusTimer);
  $('#focus-screen').hidden = true;
  document.body.classList.remove('focus-active');
}

function renderFocusPick() {
  const quests = state.quests.filter((q) => !q.done).slice(0, 30);
  $('#focus-quest-pick').innerHTML = `<option value="">Just exploring (no quest)</option>` +
    quests.map((q) => `<option value="${q.id}">${esc(q.title)}</option>`).join('');
  $('#focus-lengths').innerHTML = FOCUS_LENGTHS.map((m) => {
    const r = focusRewards(m);
    return `<button type="button" class="focus-len" data-action="focus-start" data-mins="${m}">
      <b>${m}</b><span>min</span><small>+${r.xp} XP${r.chest ? ` · ${CHEST_TIERS[r.chest].label} chest` : ''}</small></button>`;
  }).join('');
  const done = state.counters.focusMinutes || 0;
  $('#focus-stats').textContent = done ? `So far: ${state.counters.expeditions} expeditions · ${done} minutes of focus` : '';
}

function tickFocus() {
  const f = state.focus;
  if (!f) return;
  const left = Math.max(0, f.end - Date.now());
  const el = focusElapsedMin();
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  $('#focus-time').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  $('#focus-bar').style.width = `${(el / f.mins) * 100}%`;
  const found = f.finds.filter((x) => x.at <= el + 1e-9);
  const log = $('#focus-log');
  if (log.childElementCount !== found.length) {
    log.innerHTML = found.slice().reverse().map((x) => `<li>${x.icon} Found ${esc(x.what)} <b>+${x.gold} 🪙</b></li>`).join('')
      || '<li class="focus-empty">Nothing yet. Keep going, the good stuff is deeper in.</li>';
    if (found.length && document.visibilityState === 'visible') {
      const r = $('#focus-hero').getBoundingClientRect();
      floatText(`${found[found.length - 1].icon} +${found[found.length - 1].gold}`, r.left + r.width / 2, r.top, 'gold');
    }
  }
  $('#focus-depth').textContent = `Room ${Math.floor(el / 2.5) + 1}`;
  // Time-check buzz (Settings → Comfort & focus), for time blindness
  const every = Number(state.settings.timeCheck) || 0;
  if (every && left > 0) {
    const n = Math.floor(el / every);
    if (n > (f.checks || 0)) { f.checks = n; navigator.vibrate?.([60, 80, 60]); toast(`⏰ Time check: ${n * every} min in, ${Math.ceil(left / 60000)} to go.`); }
  }
  if (left <= 0) finishFocus();
}

function finishFocus() {
  const f = state.focus;
  if (!f) return;
  clearInterval(focusTimer);
  state.focus = null;
  cancelFocusAlert();
  if (typeof scheduleRaidPublish === 'function') scheduleRaidPublish();
  const gold = Math.round(f.finds.reduce((s, x) => s + x.gold, 0) * goldMult());
  const r = focusRewards(f.mins);
  const c = state.counters;
  c.expeditions = (c.expeditions || 0) + 1;
  c.focusMinutes = (c.focusMinutes || 0) + f.mins;
  if (r.chest) state.chests.push({ id: uid(), rarity: r.chest, at: Date.now() });
  grantRewards({ xp: r.xp, gold });
  const q = f.questId && state.quests.find((x) => x.id === f.questId && !x.done);
  closeFocusScreen();
  queuePopup({ kind: 'item', tier: f.mins >= 45 ? 'legendary' : 'gold', banner: 'EXPEDITION COMPLETE', icon: '🕯️',
    name: `${f.mins} minutes of focus`, desc: `You found ${f.finds.length} thing${f.finds.length === 1 ? '' : 's'} in the dark.`,
    quip: q ? `Did you finish "${q.title}"? Tick it off for its own rewards.` : 'The corridor remembers your footsteps.',
    reward: `+${r.xp} XP · +${gold} 🪙${r.chest ? ` · ${CHEST_TIERS[r.chest].label} chest` : ''}`, button: 'Return to camp' });
  playChestSound?.(3);
  checkAchievements();
  save(); render();
  if (q) switchView('quests');
}

function retreatFocus() {
  const f = state.focus;
  if (!f) return;
  const el = focusElapsedMin();
  const found = f.finds.filter((x) => x.at <= el);
  const gold = Math.round(found.reduce((s, x) => s + x.gold, 0) * goldMult());
  if (!confirm(`Retreat now? You keep the ${gold} gold you found, but lose the XP${focusRewards(f.mins).chest ? ' and chest' : ''}.`)) return;
  state.focus = null;
  cancelFocusAlert();
  if (typeof scheduleRaidPublish === 'function') scheduleRaidPublish();
  if (gold) grantRewards({ gold });
  closeFocusScreen();
  toast(gold ? `🏃 You retreated with ${gold} 🪙. The corridor will wait.` : '🏃 You retreated. The corridor will wait.');
  save(); render();
}

/* Android: a notification when the time is up (the app may be closed by then) */
async function scheduleFocusAlert() {
  if (typeof NativeNotify === 'undefined' || !NativeNotify || !state.focus) return;
  try {
    if ((await notifyPermission()) !== 'granted') return;
    await channelsReady;
    await NativeNotify.schedule({ notifications: [{
      id: FOCUS_NOTIFY_ID, title: '🕯️ Expedition complete!',
      body: `${state.focus.mins} minutes of focus. Your loot is waiting, ${state.hero.name || 'Crawler'}.`,
      schedule: { at: new Date(state.focus.end), allowWhileIdle: true },
      channelId: channelFor('deadlines'), ...voiceExtra(), smallIcon: 'ic_stat_taskcrawler', iconColor: '#f5b942',
    }] });
  } catch (err) { console.warn('focus alert', err); }
}
function cancelFocusAlert() {
  if (typeof NativeNotify === 'undefined' || !NativeNotify) return;
  NativeNotify.cancel({ notifications: [{ id: FOCUS_NOTIFY_ID }] }).catch(() => {});
}

function renderFocusButton() {
  const b = $('#focus-open');
  if (!b) return;
  const f = state.focus;
  b.classList.toggle('running', !!f);
  b.innerHTML = f
    ? `🕯️ Expedition in progress · <b>${Math.max(0, Math.ceil((f.end - Date.now()) / 60000))} min left</b>`
    : '🕯️ Focus Expedition <small>work for 15–45 min, find loot</small>';
}

function renderFocusWorld() {
  renderWeekMod();
  renderFocusButton();
}

/* ---------- Wiring ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action], #focus-open');
  if (!t) return;
  if (t.id === 'focus-open') openFocusScreen();
  else if (t.dataset.action === 'focus-start') startFocus(Number(t.dataset.mins), $('#focus-quest-pick').value);
  else if (t.dataset.action === 'focus-retreat') retreatFocus();
  else if (t.dataset.action === 'focus-hide') closeFocusScreen();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#focus-screen').hidden) closeFocusScreen(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (state.focus && Date.now() >= state.focus.end) finishFocus();
  announceWeekMod();
  renderFocusWorld();
});
setInterval(() => {
  renderFocusButton();
  if (state.focus && Date.now() >= state.focus.end && $('#focus-screen').hidden) finishFocus();
}, 15000);

// On start: finish an expedition that ended while the app was closed
if (state.focus && Date.now() >= state.focus.end && state.hero.locked) setTimeout(finishFocus, 800);
announceWeekMod();
renderFocusWorld();
