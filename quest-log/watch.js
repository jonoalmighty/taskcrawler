'use strict';
/* ==========================================================
   watch.js: the Wear OS watch app (quest-log-android/android/wear)
   ----------------------------------------------------------
   Only does anything inside the Android app. After saves we send the
   watch a summary (hero, open quests, weekly boss) through the native
   WatchBridge plugin. Quests completed or added on the watch arrive in
   a queue; we apply them here with the normal dice roll and rewards,
   as soon as the app is open and signed in.
   ========================================================== */

const NativeWatch = (() => {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.WatchBridge) || (cap.registerPlugin && cap.registerPlugin('WatchBridge')) || null;
})();

const WATCH_MAX_QUESTS = 25;

function watchData() {
  const h = state.hero;
  const dueKey = (q) => (q.due && !q.daily ? q.due : Number.MAX_SAFE_INTEGER); // same order as the Quests tab
  const open = state.quests.filter((q) => !q.done).sort((a, b) => dueKey(a) - dueKey(b));
  const b = state.boss;
  return {
    hero: { name: h.name, cls: h.cls, level: h.level, xp: h.xp, need: xpToNext(h.level), gold: h.gold, streak: currentStreak() },
    quests: open.slice(0, WATCH_MAX_QUESTS).map((q) => ({
      id: q.id, title: q.title.slice(0, 80), stat: q.stat, icon: STATS[q.stat].icon,
      diff: DIFFICULTIES[q.difficulty].label, xp: DIFFICULTIES[q.difficulty].xp,
      due: q.due && !q.daily ? q.due : 0, daily: !!q.daily,
      ready: readyIn(q) > 0 ? questReadyAt(q) : 0, // fair-play wait: the watch shows a lock until then
      steps: q.steps > 1 ? q.steps : 0, stepsDone: q.stepsDone || 0, chunk: q.chunk || '',
    })),
    boss: b ? { name: bossDef(b.key).name, icon: bossDef(b.key).icon, status: b.status, hp: Math.round(bossHpPct(b)) } : null,
    at: Date.now(),
  };
}

let watchTimer = null, lastWatchJson = '';
function pushWatch() {
  if (!NativeWatch || !state.hero.locked) return;
  clearTimeout(watchTimer);
  watchTimer = setTimeout(() => {
    const data = watchData();
    const json = JSON.stringify({ ...data, at: 0 });
    if (json === lastWatchJson) return; // nothing new for the watch
    lastWatchJson = json;
    try { Promise.resolve(NativeWatch.sync({ json: JSON.stringify(data) })).catch(() => {}); } catch (err) { /* watch is optional */ }
  }, 800);
}

/* ---------- Quests done or added on the watch ---------- */
// A quick guess at the stat from the words, for quests spoken on the watch
const WATCH_STAT_WORDS = {
  STR: /\b(gym|run|walk|lift|workout|exercise|push.?ups?|yard|mow|move|carry|bike|swim|stretch)\b/i,
  CON: /\b(sleep|water|drink|eat|meal|cook|doctor|dentist|meds?|medicine|vitamin|shower|health)\b/i,
  INT: /\b(read|study|learn|homework|code|email|work|write|report|research|book|class|course)\b/i,
  WIS: /\b(pay|bill|budget|bank|tax|plan|meditate|journal|money|schedule|calendar|insurance)\b/i,
  CHA: /\b(call|text|mum|mom|dad|friend|family|party|date|draw|paint|music|guitar|gift|birthday)\b/i,
};
const guessWatchStat = (title) => Object.keys(WATCH_STAT_WORDS).find((k) => WATCH_STAT_WORDS[k].test(title)) || 'DEX';

const watchReady = () => state.hero.locked && !document.body.classList.contains('gate-open')
  && (typeof CLOUD === 'undefined' || !CLOUD.enabled || (CLOUD.user && CLOUD.synced)); // wait for the cloud save first
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let watchBusy = false;

async function applyWatchActions() {
  if (!NativeWatch || watchBusy || !watchReady() || document.visibilityState !== 'visible') return;
  watchBusy = true;
  try {
    const res = await NativeWatch.takePending();
    // Strikes that arrived before their quest was ready wait in localStorage and are tried again
    let held = [];
    try { held = JSON.parse(localStorage.getItem('tc-watch-held') || '[]'); } catch (e) { held = []; }
    const fresh = (res && Array.isArray(res.actions) ? res.actions : []).filter((a) => a && typeof a === 'object');
    const actions = held.concat(fresh);
    const hold = [];
    if (!actions.length) return;
    let added = 0, done = 0;
    for (const a of actions.filter((x) => x.type === 'add' && typeof x.title === 'string')) {
      const title = a.title.trim().slice(0, 80);
      if (!title || state.quests.some((q) => !q.done && q.title.toLowerCase() === title.toLowerCase())) continue;
      state.quests.unshift({ id: uid(), title, stat: guessWatchStat(title), difficulty: 'easy', daily: false,
        due: null, done: false, createdAt: Number(a.at) || Date.now() });
      added++;
    }
    if (added) { save(); render(); }
    const completes = actions.filter((x) => x.type === 'complete' && typeof x.id === 'string');
    const ready = completes.filter((a) => {
      const q = state.quests.find((x) => x.id === a.id);
      if (q && !q.done && readyIn(q) > 0) { if (Date.now() - (Number(a.at) || 0) < 864e5) hold.push(a); return false; }
      return true;
    });
    if (ready.length || added) {
      toast(`⌚ From your watch: ${[ready.length && `${ready.length} quest${ready.length > 1 ? 's' : ''} struck`, added && `${added} added`].filter(Boolean).join(', ')}`);
    }
    if (ready.length && currentView !== 'quests') switchView('quests');
    for (const a of ready) {
      const q = state.quests.find((x) => x.id === a.id);
      if (!q || q.done) continue;
      render();
      const card = document.querySelector(`#quest-list .card[data-id="${CSS.escape(q.id)}"]`);
      const check = card && card.querySelector('.check');
      if (!card || !check) continue;
      card.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await wait(450);
      await completeQuest(q.id, card, check); // the usual dice roll, XP, gold and loot
      done++;
      await wait(1400);
    }
    localStorage.setItem('tc-watch-held', JSON.stringify(hold));
  } catch (err) {
    console.warn('Watch sync failed', err);
  } finally {
    watchBusy = false;
    pushWatch();
  }
}

if (NativeWatch) {
  try { NativeWatch.addListener('watchAction', () => applyWatchActions()); } catch (err) { /* older app build */ }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(applyWatchActions, 800); });
  setInterval(applyWatchActions, 20000); // catches the moment sign-in finishes
  setTimeout(() => { pushWatch(); applyWatchActions(); }, 2500);
}
