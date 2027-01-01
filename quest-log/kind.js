'use strict';
/* ==========================================================
   kind.js: features for ADHD and other neurodivergent brains
   ----------------------------------------------------------
   1. QUEST TIMER: "▶ Just 2 min" on any quest (starting is the hard
      part), or "▶ Start 15 min" for a timed chunk. A big shrinking
      ring, optional time-check buzzes, and a "where did I leave off?"
      note when you stop early.
   2. WHAT SHOULD I DO?: pick your energy (low / medium / high) and
      get ONE quest to do next.
   3. BREAK IT DOWN: suggests checklist steps from the quest's words.
   4. RESCHEDULE: one tap to move an overdue quest, no shame.
   5. NOTES: "where I left off" on any quest.
   6. LOW-ENERGY DAY: shows only 3 small quests; the first 3 you
      finish today pay +50% XP.
   7. FEWER ON SCREEN: optionally show only your top 3 quests.
   8. ROUTINE RUNS: repeating quests count how many periods in a row.
   9. COMFORT SETTINGS: calm mode, gentle wording, time checks,
      rest days (streak doesn't break), streak freezes.
   ========================================================== */

const QTIMER_NOTIFY_ID = 16; // low ids are reserved in reminders.js
const ENERGY = {
  low:  { icon: '🪫', label: 'Low',    diffs: ['trivial', 'easy'],             why: 'Small and doable. One thing is enough.' },
  mid:  { icon: '🔋', label: 'Medium', diffs: ['easy', 'medium'],              why: 'A solid pick for a normal-brain hour.' },
  high: { icon: '⚡', label: 'High',   diffs: ['medium', 'hard', 'deadly'],    why: 'You have fuel. Use it on something big.' },
};
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
let showAllQuests = false; // "Show more" tapped (this session only)

/* ---------- small helpers ---------- */
const kindQuest = (id) => state.quests.find((q) => q.id === id);
const isLowDay = () => state.lowDay === dayKey();
function kindDialog(id, inner) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'kind-dialog'; document.body.appendChild(d); }
  d.innerHTML = inner;
  if (!d.open) d.showModal();
  return d;
}
function closeKindDialog(id) { const d = document.getElementById(id); if (d && d.open) d.close(); }

/* ==========================================================
   1. QUEST TIMER
   ========================================================== */
function startQuestTimer(id, mins) {
  const q = kindQuest(id);
  if (!q || q.done) return;
  mins = mins || chunkMinutes(q.chunk) || 2;
  const now = Date.now();
  state.qtimer = { id, start: now, end: now + mins * 6e4, mins, checks: 0 };
  save();
  scheduleQTimerAlert();
  if (typeof scheduleRaidPublish === 'function') scheduleRaidPublish(); // party sees you focusing (body doubling)
  openQuestTimer();
}

let qtTick = 0;
function openQuestTimer() {
  const t = state.qtimer;
  const q = t && kindQuest(t.id);
  if (!t || !q) { state.qtimer = null; return; }
  let el = $('#qtimer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'qtimer';
    el.className = 'qtimer';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
  }
  const next = q.stepNames ? q.stepNames[q.stepsDone || 0] : null;
  el.innerHTML = `
    <div class="qt-card">
      <div class="qt-kind">${t.mins <= 2 && !chunkMinutes(q.chunk) ? '▶ Just 2 minutes. Starting is the hardest part.' : `▶ ${t.mins}-minute chunk`}</div>
      <div class="qt-title">${esc(q.title)}</div>
      ${next ? `<div class="qt-next">Next step: <b>${esc(next)}</b></div>` : ''}
      <div class="qt-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" class="qt-track"/>
          <circle cx="60" cy="60" r="52" class="qt-fill" id="qt-fill"/>
        </svg>
        <div class="qt-time" id="qt-time">--:--</div>
      </div>
      <div class="qt-msg" id="qt-msg" aria-live="polite"></div>
      <div class="qt-acts" id="qt-acts"></div>
      <div class="qt-stop" id="qt-stop" hidden>
        <label class="field"><span>📝 Where did you leave off? (optional)</span>
          <input id="qt-note" type="text" maxlength="140" placeholder="e.g. halfway through the pantry" value="${esc(q.note || '')}"></label>
        <div class="qt-acts"><button type="button" class="btn" data-action="qt-resume">Keep going</button>
          <button type="button" class="btn btn-gold" data-action="qt-save-stop">Save &amp; stop</button></div>
      </div>
    </div>`;
  el.hidden = false;
  document.body.classList.add('qtimer-open');
  tickQuestTimer();
  clearInterval(qtTick);
  qtTick = setInterval(tickQuestTimer, 1000);
}

function tickQuestTimer() {
  const t = state.qtimer;
  const el = $('#qtimer');
  if (!t || !el || el.hidden) { clearInterval(qtTick); return; }
  const total = t.end - t.start, left = Math.max(0, t.end - Date.now());
  const mm = Math.floor(left / 6e4), ss = Math.floor((left % 6e4) / 1000);
  $('#qt-time').textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  const C = 2 * Math.PI * 52;
  const fill = $('#qt-fill');
  fill.style.strokeDasharray = `${C}`;
  fill.style.strokeDashoffset = `${C * (1 - left / total)}`; // the ring shrinks as time runs out
  // Time-check buzz every N minutes (Settings), to help with time blindness
  const every = Number(state.settings.timeCheck) || 0;
  if (every && left > 0) {
    const due = Math.floor((Date.now() - t.start) / (every * 6e4));
    if (due > (t.checks || 0)) {
      t.checks = due;
      navigator.vibrate?.([60, 80, 60]);
      playSound('blip');
      $('#qt-msg').textContent = `⏰ Time check: ${due * every} min in, ${Math.ceil(left / 6e4)} to go.`;
    }
  }
  const acts = $('#qt-acts');
  const finished = left <= 0;
  const q = kindQuest(t.id);
  const chunkWord = q && q.steps > 1 && (q.stepsDone || 0) < q.steps - 1 ? (q.stepNames ? 'step' : 'chunk') : null;
  const want = finished ? 'done' : 'run';
  if (acts.dataset.mode !== want) {
    acts.dataset.mode = want;
    if (finished) {
      navigator.vibrate?.([120, 80, 120, 80, 200]);
      playSound('fanfare');
      starterReward(t);
      $('#qt-msg').textContent = t.mins <= 2 ? "⏰ Time! You started. That's the hard part. Keep going?" : '⏰ Time! How did it go?';
      acts.innerHTML = `
        <button type="button" class="btn btn-gold" data-action="qt-complete">✓ ${chunkWord ? `Finished a ${chunkWord}` : 'Quest done!'}</button>
        <button type="button" class="btn" data-action="qt-more" data-mins="5">+5 min</button>
        <button type="button" class="btn" data-action="qt-stop">Stop here</button>`;
    } else {
      acts.innerHTML = `
        <button type="button" class="btn" data-action="qt-stop">⏸ Stop</button>
        <button type="button" class="btn btn-gold" data-action="qt-complete">✓ ${chunkWord ? `${chunkWord[0].toUpperCase()}${chunkWord.slice(1)} done` : 'Done early!'}</button>`;
    }
  }
}

// Finishing a timer pays a little, once per quest per day: starting counts
function starterReward(t) {
  const q = kindQuest(t.id);
  if (!q || q.startedDay === dayKey()) return;
  q.startedDay = dayKey();
  grantRewards({ xp: 3 });
  toast('✨ +3 XP for getting started. That was the hardest part.');
  save();
}

function closeQuestTimer(keepNote) {
  const t = state.qtimer;
  if (keepNote && t) {
    const q = kindQuest(t.id);
    const note = ($('#qt-note')?.value || '').trim().slice(0, 140);
    if (q) q.note = note || undefined;
  }
  state.qtimer = null;
  clearInterval(qtTick);
  cancelQTimerAlert();
  const el = $('#qtimer');
  if (el) el.hidden = true;
  document.body.classList.remove('qtimer-open');
  if (typeof scheduleRaidPublish === 'function') scheduleRaidPublish();
  save(); render();
}

async function scheduleQTimerAlert() {
  if (typeof NativeNotify === 'undefined' || !NativeNotify || !state.qtimer) return;
  try {
    if ((await notifyPermission()) !== 'granted') return;
    await channelsReady;
    const q = kindQuest(state.qtimer.id);
    await NativeNotify.schedule({ notifications: [{
      id: QTIMER_NOTIFY_ID, title: '⏰ Time!',
      body: q ? `${state.qtimer.mins} minutes on "${q.title}". How did it go?` : 'Your timer is done.',
      schedule: { at: new Date(state.qtimer.end), allowWhileIdle: true },
      channelId: channelFor('deadlines'), ...voiceExtra(), smallIcon: 'ic_stat_taskcrawler', iconColor: '#f5b942',
    }] });
  } catch (err) { console.warn('timer alert', err); }
}
function cancelQTimerAlert() {
  if (typeof NativeNotify === 'undefined' || !NativeNotify) return;
  NativeNotify.cancel({ notifications: [{ id: QTIMER_NOTIFY_ID }] }).catch(() => {});
}

/* ==========================================================
   2. WHAT SHOULD I DO?
   ========================================================== */
let pickEnergy = null, pickSkip = [];
function openPicker() {
  pickEnergy = null; pickSkip = [];
  kindDialog('pick-dialog', `
    <h2>🎲 What should I do?</h2>
    <p class="hint">How much energy do you have right now? Be honest: every answer is a good one.</p>
    <div class="energy-row">${Object.entries(ENERGY).map(([k, e]) => `
      <button type="button" class="energy-btn" data-action="pick-energy" data-energy="${k}"><span>${e.icon}</span>${e.label}</button>`).join('')}</div>
    <div id="pick-result"></div>
    <div class="actions"><button type="button" class="btn" data-action="kind-close" data-dialog="pick-dialog">Close</button></div>`);
}

function suggestQuest(energy) {
  const e = ENERGY[energy];
  const open = state.quests.filter((q) => !q.done && !pickSkip.includes(q.id));
  const score = (q) => {
    let s = 0;
    if (e.diffs.includes(q.difficulty)) s += 50;
    if (energy === 'low' && q.steps > 1) s += 35;           // one chunk is a small win
    if (readyIn(q) === 0) s += 20;
    if (q.due && !q.daily) { const t = threatOf(q.due); s += 10 + t.value * 30; }
    if (q.startedDay === dayKey() || q.note) s += 8;        // you already started it
    return s + Math.random() * 6;
  };
  return open.map((q) => [score(q), q]).sort((a, b) => b[0] - a[0])[0]?.[1] || null;
}

function showPick(energy) {
  pickEnergy = energy;
  const q = suggestQuest(energy);
  const box = $('#pick-result');
  if (!box) return;
  document.querySelectorAll('.energy-btn').forEach((b) => b.classList.toggle('on', b.dataset.energy === energy));
  if (!q) {
    box.innerHTML = `<div class="pick-card"><p>${pickSkip.length ? "That's every quest. Want to go round again?" : 'No open quests. Rest is productive too. 🌙'}</p>
      ${pickSkip.length ? '<button type="button" class="btn" data-action="pick-reset">Start over</button>' : ''}</div>`;
    return;
  }
  const s = STATS[q.stat];
  const smallest = q.steps > 1 ? (q.stepNames ? `Just this step: <b>${esc(q.stepNames[q.stepsDone || 0])}</b>` : `Just one chunk${q.chunk ? ` (${esc(q.chunk)})` : ''}.`) : '';
  box.innerHTML = `<div class="pick-card" style="--stat-color:${s.color}">
    <div class="pick-title">${esc(q.title)}</div>
    <div class="pick-meta">${s.icon} ${q.stat} · ${DIFFICULTIES[q.difficulty].label}${q.due && !q.daily ? ` · ${threatOf(q.due).icon} ${fmtCountdown(q.due - Date.now())}` : ''}</div>
    <p class="pick-why">${smallest || ENERGY[energy].why}</p>
    <div class="pick-acts">
      <button type="button" class="btn btn-gold" data-action="pick-start" data-id="${q.id}">▶ ${chunkMinutes(q.chunk) ? `Start ${esc(q.chunk)}` : 'Start with 2 min'}</button>
      <button type="button" class="btn" data-action="pick-another" data-id="${q.id}">🔀 Another</button>
    </div></div>`;
}

/* ==========================================================
   3. BREAK IT DOWN: checklist ideas from the quest's words
   ========================================================== */
const BREAKDOWNS = [
  [/kitchen|dish/i,        ['Clear the counters', 'Load the dishwasher', 'Hand-wash what\'s left', 'Wipe the stove and counters', 'Take out the trash']],
  [/bath|toilet|shower/i,  ['Pick up the floor', 'Spray the sink and tub', 'Wipe the mirror', 'Scrub the toilet', 'Fresh towels']],
  [/laundry|clothes|wash/i,['Gather clothes into one pile', 'Start a load', 'Move it to the dryer', 'Fold it', 'Put it away']],
  [/bed ?room|room|tidy|declutter|clean/i, ['Grab a bag for trash', 'Pick up anything on the floor', 'Clear one surface', 'Put things back where they live', 'Quick vacuum or sweep']],
  [/email|inbox|messages/i,['Open the inbox', 'Delete or archive the obvious junk', 'Reply to one quick one', 'Flag the ones that need time', 'Close the tab']],
  [/homework|study|essay|assignment|report|paper/i, ['Open the assignment and read what\'s asked', 'Gather notes and sources', 'Write a rough outline', 'Do the first section', 'Finish and check it']],
  [/tax|bill|budget|bank|money/i, ['Find the paperwork or login', 'List what\'s due', 'Pay or file the first one', 'Do the rest', 'Save the confirmations']],
  [/grocer|shopping|store/i, ['Check the fridge and pantry', 'Write the list', 'Grab bags and wallet', 'Shop', 'Put it all away']],
  [/cook|dinner|meal|lunch|breakfast/i, ['Pick what to make', 'Get the ingredients out', 'Prep', 'Cook', 'Quick clean-up']],
  [/car|oil|tire/i,        ['Find the paperwork or number', 'Book a time or look it up', 'Get what you need', 'Do it', 'Put things back']],
  [/yard|garden|lawn|mow/i,['Put on shoes and gloves', 'Pick up sticks and trash', 'Mow or weed one section', 'Do the rest', 'Put the tools away']],
  [/pack|move|trip|travel/i, ['Make a list', 'Get the bag or boxes out', 'Pack the must-haves', 'Pack the rest', 'Final walk-through']],
  [/call|appointment|doctor|dentist/i, ['Find the number', 'Check your calendar', 'Make the call', 'Write the time down', 'Set a reminder']],
  [/project|work|code|build|write/i, ['Open it up', 'Decide the one next thing', 'Do 10 minutes on it', 'Keep going or take notes', 'Save and write where you left off']],
];
const GENERIC_STEPS = ['Get what you need together', 'Do the very first small part', 'Do the middle bit', 'Finish it off', 'Put things away'];

function breakItDown() {
  const form = $('#quest-form');
  const title = form.elements.title.value.trim();
  const hit = BREAKDOWNS.find(([re]) => re.test(title));
  $('#steps-select').value = 'list';
  form.elements.steplist.value = (hit ? hit[1] : GENERIC_STEPS).join('\n');
  syncChunkFields();
  toast(hit ? '🪄 Here are some steps. Change any of them: it\'s your checklist.' : '🪄 Here\'s a general plan. Rename the steps to fit.');
}

/* ==========================================================
   4. RESCHEDULE (kind to past-due quests)
   ========================================================== */
function openReschedule(id) {
  const q = kindQuest(id);
  if (!q) return;
  kindDialog('resched-dialog', `
    <h2>📅 Move this quest</h2>
    <p class="hint">"${esc(q.title)}". Plans change. Pick a new time: no penalty.</p>
    <div class="resched-grid">
      <button type="button" class="btn" data-action="resched-to" data-id="${id}" data-when="1h">In 1 hour</button>
      <button type="button" class="btn" data-action="resched-to" data-id="${id}" data-when="tonight">Tonight</button>
      <button type="button" class="btn" data-action="resched-to" data-id="${id}" data-when="tomorrow">Tomorrow</button>
      <button type="button" class="btn" data-action="resched-to" data-id="${id}" data-when="3d">In 3 days</button>
      <button type="button" class="btn" data-action="resched-to" data-id="${id}" data-when="1w">Next week</button>
      <button type="button" class="btn" data-action="resched-to" data-id="${id}" data-when="none">No deadline</button>
    </div>
    <p class="hint">A moved deadline doesn't give the beat-the-clock bonus, but it never counts as late.</p>
    <div class="actions"><button type="button" class="btn" data-action="kind-close" data-dialog="resched-dialog">Cancel</button></div>`);
}
function reschedule(id, when) {
  const q = kindQuest(id);
  if (!q) return;
  const d = new Date();
  const eod = (x) => { x.setHours(23, 59, 0, 0); return x; };
  if (when === '1h') d.setHours(d.getHours() + 1);
  else if (when === 'tonight') { if (d.getHours() >= 23) d.setDate(d.getDate() + 1); eod(d); }
  else if (when === 'tomorrow') { d.setDate(d.getDate() + 1); eod(d); }
  else if (when === '3d') { d.setDate(d.getDate() + 3); eod(d); }
  else if (when === '1w') { d.setDate(d.getDate() + 7); eod(d); }
  q.due = when === 'none' ? null : d.getTime();
  q.resched = when === 'none' ? undefined : true;
  delete q.feeAt; delete q.fee; // the fee was paid; missing the NEW deadline costs again
  closeKindDialog('resched-dialog');
  save(); render();
  toast(when === 'none' ? '📅 Deadline removed. It\'ll be there when you\'re ready.' : `📅 Moved. New deadline: ${fmtCountdown(q.due - Date.now())}.`);
}

/* ==========================================================
   5. NOTES: "where I left off"
   ========================================================== */
function openNote(id) {
  const q = kindQuest(id);
  if (!q) return;
  kindDialog('note-dialog', `
    <h2>📝 Where I left off</h2>
    <p class="hint">"${esc(q.title)}". A note for future you, so you can pick it up again fast.</p>
    <label class="field"><span>Note</span><input id="note-input" type="text" maxlength="140" value="${esc(q.note || '')}" placeholder="e.g. did the top shelf, next is the floor"></label>
    <div class="actions">
      ${q.note ? `<button type="button" class="btn" data-action="note-clear" data-id="${id}">Clear</button>` : ''}
      <button type="button" class="btn" data-action="kind-close" data-dialog="note-dialog">Cancel</button>
      <button type="button" class="btn btn-gold" data-action="note-save" data-id="${id}">Save</button>
    </div>`);
  setTimeout(() => $('#note-input')?.focus(), 50);
}
function saveNote(id, text) {
  const q = kindQuest(id);
  if (!q) return;
  q.note = text.trim().slice(0, 140) || undefined;
  closeKindDialog('note-dialog');
  save(); render();
}

/* ==========================================================
   6 + 7. LOW-ENERGY DAY and FEWER ON SCREEN
   ========================================================== */
function toggleLowDay() {
  if (isLowDay()) {
    state.lowDay = null;
    toast('🌤️ Back to the full list. Go gently.');
  } else {
    state.lowDay = dayKey();
    if (state.lowDayKey !== dayKey()) { state.lowDayKey = dayKey(); state.lowDayN = 0; }
    toast('🫶 Low-energy day. Only 3 small quests showing, and the first 3 you finish pay +50% XP. Anything counts today.');
  }
  showAllQuests = false;
  save(); render();
}
// Called by completeQuest(): true for the first 3 quests on a low-energy day
function lowDayBonus() {
  if (!isLowDay()) return false;
  if (state.lowDayKey !== dayKey()) { state.lowDayKey = dayKey(); state.lowDayN = 0; }
  if ((state.lowDayN || 0) >= 3) return false;
  state.lowDayN = (state.lowDayN || 0) + 1;
  return true;
}

function visibleQuests(active) {
  if (showAllQuests || active.length <= 3) return { list: active, hidden: 0 };
  if (isLowDay()) {
    const order = Object.keys(DIFFICULTIES);
    const size = (q) => (q.steps > 1 ? 0.5 : order.indexOf(q.difficulty)) + (readyIn(q) ? 3 : 0);
    const list = active.slice().sort((a, b) => size(a) - size(b)).slice(0, 3);
    return { list, hidden: active.length - 3, label: `Show everything (${active.length - 3} more)` };
  }
  if (state.settings.topThree) return { list: active.slice(0, 3), hidden: active.length - 3 };
  return { list: active, hidden: 0 };
}

function renderKindBar() {
  let bar = $('#kind-bar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'kind-bar';
    bar.className = 'kind-bar';
    $('#quest-list').before(bar);
  }
  const low = isLowDay();
  const left = low ? Math.max(0, 3 - (state.lowDayKey === dayKey() ? state.lowDayN || 0 : 0)) : 0;
  bar.innerHTML = `
    <div class="kind-btns">
      <button type="button" class="chip-btn" data-action="open-picker">🎲 What should I do?</button>
      <button type="button" class="chip-btn ${low ? 'on' : ''}" data-action="low-day" aria-pressed="${low}">🫶 ${low ? 'Low-energy day: on' : 'Low-energy day'}</button>
    </div>
    ${(() => { // deadline curse (app.js): shown while quests sit overdue
      const c = curseInfo();
      return c.pct ? `<div class="curse-banner">🩸 <b>Deadline curse: -${c.pct}% XP</b> on every quest while ${c.n} quest${c.n === 1 ? ' is' : 's are'} overdue.
        Finish ${c.n === 1 ? 'it' : 'them'} or tap 📅 Reschedule to lift it.</div>` : '';
    })()}
    ${low ? `<div class="low-banner">Go easy on yourself today. Anything counts.${left ? ` Your next ${left} quest${left === 1 ? '' : 's'} pay${left === 1 ? 's' : ''} +50% XP.` : ' You did your 3. Everything else is a bonus. 💛'}</div>` : ''}`;
}

/* ==========================================================
   8. ROUTINE RUNS: repeating quests, how many in a row
   ========================================================== */
function prevPeriodKey(r) {
  const d = new Date();
  if (r === 'weekly') d.setDate(d.getDate() - 7);
  else if (r === 'monthly') { d.setDate(1); d.setMonth(d.getMonth() - 1); }
  else d.setDate(d.getDate() - 1);
  return periodKey(r, d);
}
function bumpRun(q) {
  const r = repeatOf(q);
  if (!r) return;
  const now = periodKey(r);
  if (q.runKey === now) return;
  q.run = q.runKey === prevPeriodKey(r) ? (q.run || 0) + 1 : 1;
  q.runKey = now;
  if (q.run > 1 && q.run % 5 === 0) setTimeout(() => toast(`🔥 "${q.title}": ${q.run} in a row! That's a real habit now.`), 1800);
}
// A run only counts if it's this period or the last one
const runOf = (q) => { const r = repeatOf(q); return r && (q.runKey === periodKey(r) || q.runKey === prevPeriodKey(r)) ? q.run || 0 : 0; };

/* ==========================================================
   9. COMFORT SETTINGS
   ========================================================== */
function applyComfort() {
  document.body.classList.toggle('calm', !!state.settings.calm);
}
function renderComfort() {
  const box = $('#comfort-box');
  if (!box) return;
  const st = state.settings;
  $('#calm-toggle').checked = !!st.calm;
  $('#gentle-toggle').checked = !!st.gentle;
  $('#top3-toggle').checked = !!st.topThree;
  $('#timecheck-select').value = st.timeCheck || '0';
  $('#penalty-select').value = st.penalties || 'normal';
  $('#rest-days').innerHTML = DAY_NAMES.map((n, i) => `
    <button type="button" class="chip-btn day-chip ${st.restDays.includes(i) ? 'on' : ''}" data-action="rest-day" data-day="${i}" aria-pressed="${st.restDays.includes(i)}">${n}</button>`).join('');
  const f = state.freezes || 0;
  $('#freeze-info').textContent = `🧊 Streak freezes: ${f} / 3. Each one covers a missed day automatically. You earn one every 7 days in a row.`;
  applyComfort();
}

/* ---------- wiring ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  const { action, id } = b.dataset;
  switch (action) {
    case 'quest-timer':   startQuestTimer(id); break;
    case 'qt-stop':       $('#qt-stop').hidden = false; $('#qt-acts').hidden = true; break;
    case 'qt-resume':     $('#qt-stop').hidden = true; $('#qt-acts').hidden = false; break;
    case 'qt-save-stop':  closeQuestTimer(true); toast('⏸ Saved. Your note will be on the quest when you come back.'); break;
    case 'qt-more': {
      const t = state.qtimer; if (!t) break;
      t.mins = Number(b.dataset.mins); t.start = Date.now(); t.end = t.start + t.mins * 6e4; t.checks = 0;
      $('#qt-acts').dataset.mode = ''; save(); scheduleQTimerAlert(); tickQuestTimer(); break;
    }
    case 'qt-complete': {
      const t = state.qtimer; if (!t) break;
      const qid = t.id;
      if (Date.now() >= t.end) starterReward(t);
      closeQuestTimer(false);
      const q = kindQuest(qid);
      if (q && q.note && q.steps > 1) q.note = undefined; // the note was about this bit
      render();
      const card = document.querySelector(`#quest-list .card[data-id="${CSS.escape(qid)}"]`);
      completeQuest(qid, card || document.createElement('div'), (card && card.querySelector('.check')) || b);
      break;
    }
    case 'open-picker':   openPicker(); break;
    case 'pick-energy':   pickSkip = []; showPick(b.dataset.energy); break;
    case 'pick-another':  pickSkip.push(id); showPick(pickEnergy); break;
    case 'pick-reset':    pickSkip = []; showPick(pickEnergy); break;
    case 'pick-start':    closeKindDialog('pick-dialog'); startQuestTimer(id); break;
    case 'kind-close':    closeKindDialog(b.dataset.dialog); break;
    case 'break-down':    breakItDown(); break;
    case 'quest-resched': openReschedule(id); break;
    case 'resched-to':    reschedule(id, b.dataset.when); break;
    case 'quest-note':    openNote(id); break;
    case 'note-save':     saveNote(id, $('#note-input').value); break;
    case 'note-clear':    saveNote(id, ''); break;
    case 'low-day':       toggleLowDay(); break;
    case 'show-more-quests': showAllQuests = true; renderQuests(); break;
    case 'rest-day': {
      const d = Number(b.dataset.day), rd = state.settings.restDays;
      if (rd.includes(d)) rd.splice(rd.indexOf(d), 1);
      else if (rd.length >= 3) { toast('You can pick up to 3 rest days a week.'); break; }
      else rd.push(d);
      save(); renderComfort(); renderHUD();
      break;
    }
  }
});
$('#calm-toggle')?.addEventListener('change', (e) => { state.settings.calm = e.target.checked; save(); applyComfort(); });
$('#gentle-toggle')?.addEventListener('change', (e) => { state.settings.gentle = e.target.checked; save(); render(); });
$('#top3-toggle')?.addEventListener('change', (e) => { state.settings.topThree = e.target.checked; showAllQuests = false; save(); render(); });
$('#timecheck-select')?.addEventListener('change', (e) => { state.settings.timeCheck = e.target.value; save(); });
$('#penalty-select')?.addEventListener('change', (e) => { state.settings.penalties = e.target.value; save(); render(); });

// A timer that was running when the app closed: open it again
if (state.qtimer && !(state.qtimer.id && kindQuest(state.qtimer.id))) state.qtimer = null;
if (state.qtimer && typeof state.qtimer.end === 'number') setTimeout(openQuestTimer, 900);
else state.qtimer = null;
renderComfort();
