/* ==========================================================
   DEADLINE REMINDERS: notifications before a quest is due
   ----------------------------------------------------------
   For every unfinished quest with a deadline we plan two alerts:
     1. a warning a little before it's due (you pick how early in Settings)
     2. "due NOW" at the deadline itself

   ANDROID APP: the Local Notifications plugin hands the alerts to
   Android's alarm system, so they arrive even when TaskCrawler is
   closed or the phone is locked. No server needed.

   WEBSITE / iPhone: browsers can only show alerts while the site is
   open (a tab in the background counts). Real "app closed" alerts
   on the web need a push server, which this app doesn't have.

   Whenever the game saves, scheduleReminders() works out the plan
   again and replaces the old alarms, so finishing, deleting or
   editing a quest takes care of its reminders automatically.
   ========================================================== */

const REMIND_LEADS = {           // Settings choice → minutes before the deadline
  off: null, '15': 15, '60': 60, '180': 180, '1440': 1440,
};
// Alert IDs: 1 = test, 11-13 = come-back reminders, 200+ = quest deadlines
const TEST_ID = 1;

/* ---------- Notification channels & the custom dungeon alert sound ----------
   A "channel" is how Android groups app alerts. Its sound is fixed once it
   exists, so the custom sound gets channels of its own (…_alert). The sound file
   is res/raw/dungeon_alert.mp3 inside the Android app; app builds from before
   it existed say so (LiveUpdate.info → sounds), and keep the plain channels. */
const VOICE_FILE = 'dungeon_alert.mp3';
let hasVoiceFile = false;
// (runs once this file has finished loading, so NativeNotify below exists)
const channelsReady = Promise.resolve().then(async () => {
  if (!NativeNotify) return;
  try {
    const lu = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LiveUpdate;
    hasVoiceFile = !!(lu && (await lu.info()).sounds);
  } catch (err) { /* older app build */ }
  const make = (c) => NativeNotify.createChannel({ visibility: 1, vibration: true, ...c }).catch(() => {});
  const deadlines = { name: 'Deadline reminders', description: 'Warnings before a quest is due', importance: 4 }; // 4 = pops up on screen
  const comeback = { name: 'Come-back reminders', description: 'A nudge if you haven\'t opened TaskCrawler in a while', importance: 3 }; // 3 = sound, no pop-up
  await make({ id: 'deadlines', ...deadlines });
  await make({ id: 'comeback', ...comeback });
  if (hasVoiceFile) {
    await make({ id: 'deadlines_alert', ...deadlines, name: 'Deadline reminders (dungeon sound)', sound: VOICE_FILE });
    await make({ id: 'comeback_alert', ...comeback, name: 'Come-back reminders (dungeon sound)', sound: VOICE_FILE });
  }
  renderVoiceSetting();
});
const useVoice = () => hasVoiceFile && state.settings.voice !== false;
const channelFor = (base) => (useVoice() ? `${base}_alert` : base);
const voiceExtra = () => (useVoice() ? { sound: VOICE_FILE } : {}); // for Android 7 and older

function renderVoiceSetting() {
  const row = $('#voice-setting');
  if (!row) return;
  row.hidden = !hasVoiceFile;
  $('#voice-toggle').checked = state.settings.voice !== false;
}
// Settings → 🔊 hear it (works in the browser too)
function previewVoice() {
  try { new Audio('sounds/' + VOICE_FILE).play(); } catch (err) { /* no audio */ }
}
const NUDGE_IDS = [11, 12, 13];
const RESERVED_IDS = new Set([TEST_ID, ...NUDGE_IDS, 14]); // 14 = focus expedition alarm (focus.js)
const leadLabel = (min) => (min >= 1440 ? `${min / 1440} day` : min >= 60 ? `${min / 60} hour${min > 60 ? 's' : ''}` : `${min} minutes`);

// The plugin only exists inside the Android app; in a browser this is null
const NativeNotify = (() => {
  const cap = window.Capacitor;
  if (!cap || !cap.isNativePlatform || !cap.isNativePlatform()) return null;
  return (cap.Plugins && cap.Plugins.LocalNotifications) || null;
})();

// Android wants number IDs. Turn the quest's text ID into a steady number:
// even = early warning, odd = "due now". Always 200 or more (the low numbers are
// reserved above) and below 2.1 billion to fit a Java int.
function remindId(questId) {
  let h = 7;
  for (const ch of String(questId)) h = (h * 31 + ch.charCodeAt(0)) % 1000000000;
  return (h + 100) * 2;
}

// Work out every alert that should exist right now
function remindPlan(now = Date.now()) {
  const lead = REMIND_LEADS[state.settings.remind];
  if (lead == null) return [];
  const plan = [];
  for (const q of state.quests) {
    if (q.done || q.daily || !q.due) continue;
    const id = remindId(q.id);
    const warnAt = q.due - lead * 60000;
    if (warnAt > now + 5000) {
      plan.push({ id, at: warnAt, qid: q.id,
        title: `⚠️ ${q.title}`,
        body: `Due in ${leadLabel(lead)}. The threat meter is climbing, ${state.hero.name || 'Crawler'}.` });
    }
    if (q.due > now + 5000) {
      plan.push({ id: id + 1, at: q.due, qid: q.id,
        title: `☠️ DUE NOW: ${q.title}`,
        body: 'The deadline has arrived. Finish it before it finishes you.' });
    }
  }
  // Soonest first, and only the next 60 (Android limits how many alarms one app can set)
  return plan.sort((a, b) => a.at - b.at).slice(0, 60);
}

/* ----- Permission ---------------------------------------- */
// Returns 'granted', 'denied' or 'prompt' (not asked yet)
async function notifyPermission() {
  if (NativeNotify) {
    try { return (await NativeNotify.checkPermissions()).display; } catch (err) { return 'denied'; }
  }
  if (!('Notification' in window)) return 'denied';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
}

// Shows the "Allow notifications?" pop-up if we haven't asked before
async function askNotifyPermission() {
  if ((await notifyPermission()) !== 'prompt') return notifyPermission();
  try {
    if (NativeNotify) await NativeNotify.requestPermissions();
    else await Notification.requestPermission();
  } catch (err) { /* user closed it */ }
  const result = await notifyPermission();
  renderReminderSetting();
  scheduleReminders();
  scheduleNudges();
  return result;
}

/* ----- Scheduling ---------------------------------------- */
let remindTimer = 0;
let lastPlanKey = '';
let webTimers = [];

// Called after every save. Waits a moment so 10 quick saves = 1 reschedule.
function scheduleReminders() {
  scheduleNudges(); // playing counts as "being here": restart the come-back countdown (and pick up a new hero name)
  clearTimeout(remindTimer);
  remindTimer = setTimeout(() => { syncReminders().catch((err) => console.warn('reminders', err)); }, 800);
}

async function syncReminders() {
  const plan = remindPlan();
  const allowed = (await notifyPermission()) === 'granted';
  const key = allowed + JSON.stringify(plan.map((p) => [p.id, p.at, p.title, p.body]));
  if (key === lastPlanKey) return; // nothing changed since last time
  lastPlanKey = key;
  if (NativeNotify) await syncNative(allowed ? plan : []);
  else syncWeb(allowed ? plan : []);
}

async function syncNative(plan) {
  // Throw away every alarm we set before, then set the new plan
  const pending = await NativeNotify.getPending();
  const old = (pending.notifications || []).filter((n) => !RESERVED_IDS.has(n.id)).map((n) => ({ id: n.id }));
  if (old.length) await NativeNotify.cancel({ notifications: old });
  if (!plan.length) return;

  // "Exact" alarms ring on the minute, but Android 14+ makes the user switch
  // them on. Without it, Android may deliver a few minutes late to save battery.
  let exact = false;
  try { exact = (await NativeNotify.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (err) { /* older plugin */ }

  await channelsReady;
  await NativeNotify.schedule({
    notifications: plan.map((p) => ({
      id: p.id, title: p.title, body: p.body,
      schedule: { at: new Date(p.at), allowWhileIdle: true },
      isExactNotification: exact, // false = never pop open the Settings screen by surprise
      channelId: channelFor('deadlines'), ...voiceExtra(),
      smallIcon: 'ic_stat_taskcrawler', iconColor: '#f5b942',
      extra: { qid: p.qid },
    })),
  });
}

function syncWeb(plan) {
  webTimers.forEach(clearTimeout);
  webTimers = [];
  const now = Date.now();
  for (const p of plan) {
    const wait = p.at - now;
    if (wait > 24 * 3600 * 1000) continue; // timers this long are unreliable; next save/visit re-plans
    webTimers.push(setTimeout(() => showWebNotification(p), wait));
  }
}

async function showWebNotification(p) {
  const opts = { body: p.body, icon: 'icon-192.png', badge: 'icon-192.png', tag: `quest-${p.id}`, data: { qid: p.qid } };
  try {
    // Android Chrome only allows notifications through the service worker
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.showNotification(p.title, opts);
    else new Notification(p.title, opts);
  } catch (err) {
    toast(`${p.title}: ${p.body}`); // last resort: an in-app message
  }
}

// One alert 5 seconds from now, so you can see what they look like
async function testReminder() {
  if ((await askNotifyPermission()) !== 'granted') {
    toast('Notifications are blocked. Allow them for TaskCrawler in your phone or browser settings.');
    return;
  }
  const p = { id: TEST_ID, at: Date.now() + 5000, qid: '', title: '⚠️ Test: Slay the dishes', body: 'This is what a deadline warning looks like. Lock your phone and wait 5 seconds!' };
  if (NativeNotify) {
    await channelsReady;
    await NativeNotify.schedule({ notifications: [{ id: p.id, title: p.title, body: p.body, schedule: { at: new Date(p.at), allowWhileIdle: true },
      isExactNotification: false, channelId: channelFor('deadlines'), ...voiceExtra(), smallIcon: 'ic_stat_taskcrawler', iconColor: '#f5b942' }] });
  } else {
    setTimeout(() => showWebNotification(p), 5000);
  }
  toast('🔔 Test reminder coming in 5 seconds…');
}

/* ----- Add to Calendar (for iPhone) ----------------------
   An iPhone web app can't wake itself up to show an alert, but the
   phone's Calendar can. We build a small calendar file (.ics) for the
   quest with two alarms (your chosen warning time + at the deadline).
   Opening it shows iOS's "Add to Calendar" screen; Calendar then
   sends the notifications even when TaskCrawler is closed.
   It's a one-time copy: finishing the quest here doesn't remove it. */

// Calendar files need these characters escaped: \ ; , and new lines
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// 20261228T193000Z (UTC time, as calendar files want it)
const icsTime = (ms) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
// Lines over 75 bytes must be folded (continued on the next line after a space).
// Counted in bytes, not letters, and never splitting an emoji in half.
function icsFold(line) {
  const enc = new TextEncoder();
  let out = '', bytes = 0;
  for (const ch of line) {           // for...of walks whole characters, emoji included
    const size = enc.encode(ch).length;
    if (bytes + size > 73) { out += '\r\n '; bytes = 1; }
    out += ch;
    bytes += size;
  }
  return out;
}

function questICS(q) {
  const lead = REMIND_LEADS[state.settings.remind] ?? 60; // reminders off? still warn 1 hour before
  const hero = state.hero.name || 'Crawler';
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TaskCrawler//Quests//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:quest-${q.id}@taskcrawler`,             // same quest added twice = same event, not a duplicate
    `DTSTAMP:${icsTime(Date.now())}`,
    `DTSTART:${icsTime(q.due - 30 * 60000)}`,    // a 30-minute block ending at the deadline
    `DTEND:${icsTime(q.due)}`,
    `SUMMARY:${icsText(`⚔️ ${q.title}`)}`,
    `DESCRIPTION:${icsText(`TaskCrawler quest, due at the end of this block. Don't let the deadline win, ${hero}.`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`⚠️ ${q.title}: due in ${leadLabel(lead)}`)}`,
    `TRIGGER;RELATED=END:-PT${lead}M`, 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`☠️ DUE NOW: ${q.title}`)}`,
    'TRIGGER;RELATED=END:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(icsFold).join('\r\n') + '\r\n';
}

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function addQuestToCalendar(id) {
  const q = state.quests.find((x) => x.id === id);
  if (!q || !q.due || q.daily) return;
  if (q.due <= Date.now()) { toast('That deadline has already passed. No calendar can save you now.'); return; }
  const ics = questICS(q);
  if (isIOS()) {
    // iPhone/iPad: opening the file directly brings up "Add to Calendar"
    window.location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
  } else {
    // Computers and Android browsers: download the file, then open it
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), {
      href: url, download: `${q.title.replace(/[^\w\- ]+/g, '').trim().slice(0, 40) || 'quest'}.ics`,
    });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('📅 Calendar file downloaded. Open it to add the quest to your calendar.');
  }
}

/* ----- Come-back reminders ("we miss you") ---------------
   Every time the app opens we set three alarms counted from now:
   3 days, 1 week and 1 month later, at 6 PM. Opening the app again
   cancels them and starts the count over, so they only ever ring if
   you really stay away. Android app only: a website can't wake itself
   up when it's closed. */
const NUDGES = [
  { id: 11, days: 3,
    title: () => '🕯️ The torches are burning low…',
    body: (name) => `It's been 3 days, ${name}. Your quest log is gathering dust. One small quest?` },
  { id: 12, days: 7,
    title: () => (state.boss && state.boss.status === 'active' ? `👹 ${bossDef(state.boss.key).name} grows bolder` : '👹 The dungeon grows bolder'),
    body: (name) => `A whole week without a crawl, ${name}. Your quests won't slay themselves.` },
  { id: 13, days: 30,
    title: () => '💀 Your gear is rusting',
    body: (name) => `A month away, ${name}? The bazaar misses your gold. Come back and claim your glory.` },
];

function nudgePlan(from = Date.now()) {
  const name = state.hero.name || 'Crawler';
  return NUDGES.map((n) => {
    const at = new Date(from);
    at.setDate(at.getDate() + n.days);
    at.setHours(18, 0, 0, 0); // 6 PM that day: not in the middle of the night
    return { id: n.id, at: at.getTime(), title: n.title(), body: n.body(name) };
  });
}

let nudgeTimer = 0;
function scheduleNudges() {
  clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(() => { syncNudges().catch((err) => console.warn('nudges', err)); }, 1500);
}

async function syncNudges() {
  if (!NativeNotify) return; // web: not possible without a push server
  await NativeNotify.cancel({ notifications: NUDGE_IDS.map((id) => ({ id })) });
  if (!state.settings.nudges || (await notifyPermission()) !== 'granted') return;
  await channelsReady;
  await NativeNotify.schedule({
    notifications: nudgePlan().map((p) => ({
      id: p.id, title: p.title, body: p.body,
      schedule: { at: new Date(p.at), allowWhileIdle: true },
      isExactNotification: false, // a few minutes late doesn't matter for these
      channelId: channelFor('comeback'), ...voiceExtra(),
      smallIcon: 'ic_stat_taskcrawler', iconColor: '#f5b942',
    })),
  });
}

function renderNudgeSetting() {
  const hint = $('#nudge-hint');
  if (!hint) return;
  hint.textContent = !NativeNotify
    ? 'Android app only: a website can\'t send alerts while it\'s closed.'
    : state.settings.nudges ? 'If you stay away, TaskCrawler sends a reminder at 6 PM on day 3, day 7 and day 30. Opening the app resets the countdown.' : 'Come-back reminders are off.';
}

/* ----- Settings panel ------------------------------------ */
async function renderReminderSetting() {
  renderNudgeSetting();
  const select = $('#remind-select');
  if (!select) return;
  select.value = state.settings.remind;
  const hint = $('#remind-hint');
  const perm = await notifyPermission();
  const off = state.settings.remind === 'off';
  let text = '';
  if (off) text = 'Reminders are off.';
  else if (perm === 'denied') text = '🔕 Notifications are blocked. Allow them for TaskCrawler in your phone or browser settings.';
  else if (perm === 'prompt') text = 'Tap "Send a test reminder" to allow notifications.';
  else if (NativeNotify) text = 'Alerts arrive even when the app is closed.';
  else text = 'On the website, alerts only arrive while TaskCrawler is open in a tab. Install the Android app for alerts when it\'s closed.';
  hint.textContent = text;

  // Android 14+: offer to switch on exact (on-the-minute) alarms
  const exactBtn = $('#remind-exact');
  exactBtn.hidden = true;
  if (NativeNotify && !off && perm === 'granted') {
    try { exactBtn.hidden = (await NativeNotify.checkExactNotificationSetting()).exact_alarm === 'granted'; } catch (err) { /* keep hidden */ }
  }
}

async function makeRemindersExact() {
  try { await NativeNotify.changeExactNotificationSetting(); } catch (err) { /* user backed out */ }
  lastPlanKey = ''; // re-set the alarms with the new setting
  scheduleReminders();
  renderReminderSetting();
}

/* ----- Wiring ---------------------------------------------- */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'remind-test') testReminder();
  if (btn.dataset.action === 'remind-exact') makeRemindersExact();
  if (btn.dataset.action === 'quest-calendar') addQuestToCalendar(btn.dataset.id);
});

$('#nudge-toggle').addEventListener('change', async () => {
  if (state.settings.nudges) await askNotifyPermission();
  scheduleNudges();
  renderNudgeSetting();
});

$('#remind-select').addEventListener('change', async (e) => {
  state.settings.remind = e.target.value in REMIND_LEADS ? e.target.value : '60';
  save();
  if (state.settings.remind !== 'off') await askNotifyPermission();
  renderReminderSetting();
});

// Adding a quest with a deadline is the natural moment to ask for permission
$('#quest-form').addEventListener('submit', (e) => {
  if (state.settings.remind !== 'off' && new FormData(e.target).get('due')) askNotifyPermission();
});

if (NativeNotify) {
  // Tapping an alert opens the app on the Quests tab
  // Tapping an alert opens the app on the Quests tab
  NativeNotify.addListener('localNotificationActionPerformed', () => switchView('quests'));
}

// Coming back to the app: re-plan (deadlines may have passed meanwhile)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { lastPlanKey = ''; scheduleReminders(); scheduleNudges(); renderReminderSetting(); }
});

renderReminderSetting();
scheduleReminders();
scheduleNudges(); // opening the app restarts the 3-day / 1-week / 1-month countdown

// Settings → "Dungeon alert sound" switch: re-plan every alert with the new sound
$('#voice-toggle')?.addEventListener('change', (e) => {
  state.settings.voice = e.target.checked;
  save();
  lastPlanKey = ''; scheduleReminders(); scheduleNudges();
  if (e.target.checked) previewVoice();
});
document.addEventListener('click', (e) => { if (e.target.closest('[data-action="preview-voice"]')) previewVoice(); });
