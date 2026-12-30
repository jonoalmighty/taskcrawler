/* ==========================================================
   LOGIN GATE: sign in first, then create (and lock in) a hero
   ----------------------------------------------------------
   A full-screen layer over the game. Which screen it shows
   depends on where you are:

     loading → Firebase is starting / your account is loading
     login   → nobody is signed in: Google or email + password
     create  → signed in, but the hero's name & class aren't locked yet
     (none)  → play!

   renderGate() runs every time the account status changes
   (cloud.js calls it from renderAccount), so the gate opens and
   closes by itself: sign out → login screen, reset → create screen.

   Offline: a hero that's already locked in can always be played.
   Only a brand-new player needs internet, to sign in the first time.
   ========================================================== */

// Original flavor text for each class (passives and abilities live in skills.js)
const CLASS_INFO = {
  Fighter:   { icon: '⚔️', line: 'Hits problems until they stop being problems.' },
  Wizard:    { icon: '🔮', line: 'Plans everything. Keeps lists of lists.' },
  Rogue:     { icon: '🗡️', line: 'Sneaks through chores before anyone notices.' },
  Cleric:    { icon: '✨', line: 'Keeps the party alive. Mostly with snacks.' },
  Ranger:    { icon: '🏹', line: 'Spots a deadline from three weeks away.' },
  Paladin:   { icon: '🛡️', line: 'Sworn to a sacred oath: inbox zero.' },
  Bard:      { icon: '🎻', line: 'Turns every errand into a heroic ballad.' },
  Barbarian: { icon: '🪓', line: 'Rage-cleans the kitchen. Fear the dishes.' },
  Druid:     { icon: '🌿', line: 'Waters the plants. Talks to the plants.' },
  Monk:      { icon: '👊', line: 'Disciplined, focused, suspiciously calm.' },
  Sorcerer:  { icon: '⚡', line: 'Gets it done on raw instinct and caffeine.' },
  Warlock:   { icon: '🕯️', line: 'Made a pact with a to-do list. No regrets.' },
};

let gateClass = null;   // the class picked on the create screen
let gateRace = null;    // the race picked on the create screen
let gateShown = '';     // which screen is up (so the create form isn't reset while you type)

function gateMode() {
  if (!ACCOUNTS_ON || typeof CLOUD === 'undefined') return '';
  if (CLOUD.conflict) return '';                                   // "Two heroes found" dialog is asking
  if (CLOUD.failed) return state.hero.locked ? '' : 'offline';     // couldn't reach Firebase
  if (!CLOUD.enabled || !CLOUD.authKnown) return 'loading';
  if (!CLOUD.user) return 'login';
  if (!CLOUD.synced) return 'syncing';
  if (!state.hero.locked) return 'create';
  return '';
}

function renderGate() {
  const mode = gateMode();
  $('#gate').hidden = !mode;
  document.body.classList.toggle('gate-open', !!mode);
  const was = gateShown;
  gateShown = mode;
  if (!mode) return;

  $('#gate-loading').hidden = !(mode === 'loading' || mode === 'syncing');
  $('#gate-loading-text').textContent = mode === 'syncing' ? 'Summoning your hero…' : 'Opening the dungeon…';

  const login = mode === 'login' || mode === 'offline';
  $('#gate-login').hidden = !login;
  if (login) {
    const offline = mode === 'offline';
    $('#gate-offline').hidden = !offline;
    $('#acct-form').hidden = offline;
    $('#acct-google').hidden = offline || !googleAvailable();
    $('#acct-or').hidden = offline || !googleAvailable();
  }

  $('#gate-create').hidden = mode !== 'create';
  if (mode === 'create' && was !== 'create') setupCreate();
}

/* ----- Create your hero ----------------------------------- */
function setupCreate() {
  // Someone who played before accounts existed keeps their progress: just confirm and lock
  const veteran = state.hero.level > 1 || state.counters.questsDone > 0 || state.hero.name !== 'Crawler';
  $('#create-intro').innerHTML = veteran
    ? 'Welcome back! New: pick your hero\'s <b>race</b>, adjust your look, then lock in your name, race and class. <b>Your progress is kept.</b>'
    : 'Choose wisely, Crawler. Your race and class are <b>locked in forever</b>. You can change your name later.';
  $('#create-name').value = state.hero.name === 'Crawler' ? '' : state.hero.name;
  gateClass = veteran ? state.hero.cls : null;
  gateRace = null; // everyone picks a race (it's new for existing heroes too)
  $('#create-error').hidden = true;
  $('#create-email').textContent = CLOUD.user ? (CLOUD.user.email || CLOUD.user.displayName || 'your account') : '';
  renderRaceGrid();
  renderClassGrid();
  renderCreateAvatar();
}

function renderRaceGrid() {
  $('#create-races').innerHTML = Object.entries(RACES).map(([key, r]) => `
    <button type="button" class="class-card ${key === gateRace ? 'picked' : ''}" data-action="create-race" data-race="${key}" aria-pressed="${key === gateRace}">
      <span class="class-icon">${r.icon}</span><b>${r.label}</b><small>${r.line}</small>
      ${RACE_TRAITS[key] ? `<small class="card-perk">✨ ${RACE_TRAITS[key].name}: ${RACE_TRAITS[key].desc}</small>` : ''}</button>`).join('');
}

function pickRace(key) {
  const prevRace = state.avatar.race;
  gateRace = key;
  state.avatar.race = key;
  applyRaceDefaults(state.avatar, key, prevRace); // app.js: suggested skin / beard
  save();
  $('#create-error').hidden = true;
  renderRaceGrid();
  renderCreateAvatar();
}

function renderClassGrid() {
  $('#create-classes').innerHTML = CLASSES.map((c) => {
    const info = CLASS_INFO[c] || { icon: '⚔️', line: '' };
    return `<button type="button" class="class-card ${c === gateClass ? 'picked' : ''}" data-action="create-class" data-cls="${c}" aria-pressed="${c === gateClass}">
      <span class="class-icon">${info.icon}</span><b>${c}</b><small>${info.line}</small>
      ${CLASS_PASSIVES[c] ? `<small class="card-perk">⭐ ${CLASS_PASSIVES[c].name}: ${CLASS_PASSIVES[c].desc}</small>` : ''}
      ${ABILITIES[c] ? `<small class="card-perk">${ABILITIES[c].icon} ${ABILITIES[c].name}: ${ABILITIES[c].desc}</small>` : ''}</button>`;
  }).join('');
}

function renderCreateAvatar() {
  $('#create-avatar').innerHTML = avatarSVG(state.avatar, state.equip, { cls: 'idle' });
}

function randomCreateLook() {
  for (const [key, opts] of Object.entries(LOOK_OPTIONS)) if (key !== 'race') state.avatar[key] = pick(opts);
  if (Math.random() < 0.7) state.avatar.eyewear = 'none';
  save();
  renderCreateAvatar();
}

function createError(msg) {
  $('#create-error').textContent = msg;
  $('#create-error').hidden = false;
}

function lockInHero(e) {
  e.preventDefault();
  const name = $('#create-name').value.trim().replace(/\s+/g, ' ');
  if (name.length < 2) return createError('Your hero needs a name of at least 2 characters.');
  if (!/^[\p{L}\p{N} '._-]+$/u.test(name)) return createError('Names can use letters, numbers, spaces and \' . _ -');
  if (isRudeName(name)) return createError('That name isn\'t allowed in the dungeon. Please pick another.');
  if (!gateRace) return createError('Pick a race for your hero.');
  if (!gateClass) return createError('Pick a class for your hero.');
  const raceName = RACES[gateRace].label;
  if (!confirm(`Lock in ${name}, ${raceName} ${gateClass}?\n\nYour name, race and class can never be changed.`)) return;

  state.hero.name = name;
  state.hero.cls = gateClass;
  state.hero.locked = true;
  state.avatar.race = gateRace;
  if (!state.welcomed) firstRun(); // brand-new hero: starter quests, starter gold and the welcome tour
  save();
  render();
  renderGate();
  toast(`🔒 ${name} the ${raceName} ${gateClass} has entered the dungeon.`);
}

/* ----- Wiring ---------------------------------------------- */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'create-class') {
    gateClass = btn.dataset.cls;
    $('#create-error').hidden = true;
    renderClassGrid();
  }
  if (btn.dataset.action === 'create-random-look') randomCreateLook();
  if (btn.dataset.action === 'create-race') pickRace(btn.dataset.race);
  if (btn.dataset.action === 'gate-retry') location.reload();
});

$('#gate-create').addEventListener('submit', lockInHero);
// Coming back from the Customize dialog: show the new look
$('#avatar-dialog').addEventListener('close', () => { if (gateShown === 'create') renderCreateAvatar(); });

renderGate();
