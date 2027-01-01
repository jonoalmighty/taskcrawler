'use strict';
/* ==========================================================
   ACCOUNTS + CLOUD SYNC (Firebase)

   Sign in with email/password or Google, and your WHOLE hero
   (avatar, gear, gold, quests, goals, boss, trophies) is kept in
   sync across every device you sign in on.

   How it works, in plain words:
   - Your hero is still saved on the device first (localStorage), so
     the app works offline and without an account.
   - When signed in, every save is also sent to your account
     (Firestore document users/<your id>), a couple of seconds later.
   - When another device changes your hero, this device gets the new
     version live and redraws.
   - If BOTH this device and your account changed since they last
     talked (e.g. you played offline on two phones), we ask which
     hero to keep instead of guessing.

   Loaded LAST (after app.js). Uses state, save, render, sanitizeSave,
   toast, esc, $, queuePopup and avatarSVG from the other files.
   ========================================================== */

const CLOUD = {
  enabled: false,   // true once firebase-config.js is filled in and Firebase loaded
  auth: null, db: null,
  user: null,
  unsub: null,      // stops the live listener
  pushTimer: 0,
  conflict: null,   // the account's save while we wait for "which hero?"
  status: '',       // short text shown in Settings
  syncedAt: 0,      // when we last finished a sync (for "synced 2m ago")
  authKnown: false, // Firebase has told us whether someone is signed in (gate.js waits for this)
  synced: false,    // the first sync after signing in has finished
  failed: false,    // Firebase couldn't load (offline on a first visit, blocked, ...)
};

/* ---------- Bookkeeping kept on the device ----------
   dirty      = this device has changes the account hasn't received yet
   lastSynced = the save version (updatedAt) this device and the account last agreed on, per account */
const SYNC_KEY = 'questlog.cloud.v1';
function syncMeta() {
  try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || { dirty: false, last: {} }; }
  catch { return { dirty: false, last: {} }; }
}
function setSyncMeta(patch) {
  const m = { ...syncMeta(), ...patch };
  localStorage.setItem(SYNC_KEY, JSON.stringify(m));
}
const isDirty = () => !!syncMeta().dirty;
const setDirty = (dirty) => setSyncMeta({ dirty });
const getLastSynced = () => (CLOUD.user ? syncMeta().last[CLOUD.user.uid] ?? null : null);
function setLastSynced(at) {
  if (!CLOUD.user) return;
  const m = syncMeta();
  m.last[CLOUD.user.uid] = at;
  setSyncMeta({ last: m.last });
  CLOUD.syncedAt = Date.now();
}

const cloudSignedIn = () => !!CLOUD.user;
const userDoc = () => CLOUD.db.collection('users').doc(CLOUD.user.uid);

// A hero nobody has played yet (fresh install): safe to replace without asking
const isNewHero = (s) => s.hero.level <= 1 && !s.counters.questsDone && !s.counters.bossesDefeated
  && !s.inventory.length && !Object.keys(s.achievements).length;

/* ---------- The sync decision (pure function, easy to test) ----------
   Returns 'upload' | 'download' | 'same' | 'ask' */
function decideSync({ remoteAt, lastSynced, dirty, localIsNew }) {
  if (remoteAt == null) return 'upload';                         // account is empty: back up this hero
  if (lastSynced == null) return localIsNew ? 'download' : 'ask'; // first time this device meets this account
  const remoteChanged = remoteAt !== lastSynced;                  // another device saved since we last agreed
  if (!remoteChanged && !dirty) return 'same';
  if (remoteChanged && !dirty) return 'download';
  if (!remoteChanged && dirty) return 'upload';
  return 'ask';                                                   // both changed: let the player pick
}

/* ---------- Start up ---------- */
function cloudConfigured() {
  const c = window.FIREBASE_CONFIG;
  return !!(c && c.apiKey && !/PASTE/i.test(c.apiKey));
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(s);
  });
}

async function initCloud() {
  renderAccount();
  if (!cloudConfigured()) return; // accounts switched off until firebase-config.js is filled in
  try {
    // Only download Firebase (~800 KB) when accounts are actually set up
    await loadScript('vendor/firebase/firebase-app-compat.js');
    await Promise.all([loadScript('vendor/firebase/firebase-auth-compat.js'), loadScript('vendor/firebase/firebase-firestore-compat.js')]);
    firebase.initializeApp(window.FIREBASE_CONFIG);
    CLOUD.auth = firebase.auth();
    CLOUD.db = firebase.firestore();
    CLOUD.enabled = true;
    CLOUD.auth.onAuthStateChanged(onAuthChanged);
  } catch (err) {
    console.warn('Accounts unavailable', err);
    CLOUD.status = 'Accounts are unavailable right now.';
    CLOUD.failed = true;
  }
  renderAccount();
}

async function onAuthChanged(user) {
  if (CLOUD.unsub) { CLOUD.unsub(); CLOUD.unsub = null; }
  CLOUD.user = user || null;
  CLOUD.conflict = null;
  CLOUD.authKnown = true;
  CLOUD.synced = false;
  CLOUD.status = user ? 'Syncing…' : '';
  renderAccount();
  if (typeof LB !== 'undefined') { LB.cache = {}; LB.lastCard = ''; } // leaderboard belongs to the old user
  if (typeof watchParty === 'function') watchParty(); // stop listening to the old user's party (social.js)
  if (!user) return;
  await cloudInitialSync();
  if (CLOUD.user !== user) return; // signed out meanwhile
  CLOUD.synced = true;
  renderAccount();
  if (typeof syncCreatorGear === 'function') syncCreatorGear(); // creator.js: the creator's own set and frame
  if (typeof publishCard === 'function') publishCard(); // make sure this hero is on the leaderboard
  if (typeof onSocialSignIn === 'function') onSocialSignIn(); // league + party raid (social.js)
  CLOUD.unsub = userDoc().onSnapshot(onRemoteChange, (err) => {
    console.warn('Live sync stopped', err);
    CLOUD.status = 'Live sync paused. Tap Sync now.';
    renderAccount();
  });
}

// The account's copy, unpacked. null when the account has no save yet.
function readRemote(snap) {
  if (!snap.exists) return null;
  const d = snap.data();
  try { return { at: Number(d.updatedAt) || 0, save: JSON.parse(d.save) }; }
  catch { return null; }
}

async function cloudInitialSync() {
  let snap;
  try { snap = await userDoc().get(); }
  catch (err) {
    CLOUD.status = 'Offline. Will sync when you are back online.';
    renderAccount();
    return;
  }
  const remote = readRemote(snap);
  const decision = decideSync({
    remoteAt: remote ? remote.at : null, lastSynced: getLastSynced(),
    dirty: isDirty(), localIsNew: isNewHero(state),
  });
  if (decision === 'upload') {
    await cloudPush();
    if (!remote) toast('☁️ Your hero is now saved to your account.');
  } else if (decision === 'download') {
    applyRemote(remote);
    toast(`☁️ Loaded ${state.hero.name} from your account.`);
  } else if (decision === 'same') {
    setLastSynced(remote.at);
    CLOUD.status = '';
  } else {
    askWhichHero(remote);
  }
  renderAccount();
}

/* ---------- Sending changes ---------- */
// Called by save() in app.js after every change
function cloudQueuePush() {
  setDirty(true);
  if (!CLOUD.user || CLOUD.conflict) return; // not signed in, or waiting for "which hero?"
  clearTimeout(CLOUD.pushTimer);
  CLOUD.pushTimer = setTimeout(cloudPush, 2000); // a burst of saves → one upload
}

async function cloudPush() {
  if (!CLOUD.user || CLOUD.conflict) return;
  clearTimeout(CLOUD.pushTimer);
  if (!state.updatedAt) state.updatedAt = Date.now();
  const at = state.updatedAt;
  CLOUD.status = 'Saving…';
  renderAccount();
  try {
    await userDoc().set({
      save: JSON.stringify(state),
      updatedAt: at,
      hero: state.hero.name, level: state.hero.level, // handy when browsing the Firebase console
      savedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    setLastSynced(at);
    if (state.updatedAt === at) setDirty(false); // nothing new happened while uploading
    CLOUD.status = '';
    if (typeof publishCard === 'function') publishCard(); // leaderboard.js
  } catch (err) {
    console.warn('Upload failed', err);
    CLOUD.status = 'Could not save to your account. Will retry on the next change.';
  }
  renderAccount();
}

/* ---------- Receiving changes ---------- */
function onRemoteChange(snap) {
  if (snap.metadata.hasPendingWrites) return;           // our own upload echoing back
  const remote = readRemote(snap);
  if (!remote || CLOUD.conflict) return;
  if (remote.at === getLastSynced()) return;            // nothing new
  if (remote.at === state.updatedAt) { setLastSynced(remote.at); renderAccount(); return; }
  if (isDirty()) return;                                // our pending upload will win (newest wins)
  applyRemote(remote);
  toast('☁️ Synced changes from another device.');
}

function applyRemote(remote) {
  let next;
  try { next = sanitizeSave(remote.save); }
  catch { toast('The save in your account looks damaged, so this device kept its hero.'); return; }
  next.updatedAt = remote.at;
  state = next;
  setLastSynced(remote.at);
  setDirty(false);
  save({ touch: false });
  if (resetDailies() | checkBossWeek()) save(); // a new day/week may have started since
  CLOUD.status = '';
  render();
  renderAccount();
}

/* ---------- "Which hero do you want to keep?" ---------- */
// What a save contains, in one short line: what the account keeps besides the avatar
function progressLine(s) {
  const open = (s.quests || []).filter((q) => !q.done).length;
  const goals = (s.goals || []).length;
  const boss = s.boss && s.boss.status === 'active' ? ' · 👹 boss in progress' : '';
  return `📜 ${open} open quest${open === 1 ? '' : 's'} · 🏰 ${goals} goal${goals === 1 ? '' : 's'}${boss}`;
}

function heroLine(s, when) {
  const ago = when ? ` · saved ${timeAgo(when)}` : '';
  return `<b>${esc(s.hero.name)}</b> · Level ${s.hero.level} · 🪙 ${s.hero.gold} · 🏆 ${Object.keys(s.achievements || {}).length}<br>${progressLine(s)}${ago}`;
}

function askWhichHero(remote) {
  CLOUD.conflict = remote;
  clearTimeout(CLOUD.pushTimer);
  let cloudHero;
  try { cloudHero = sanitizeSave(remote.save); } catch { cloudHero = null; }
  if (!cloudHero) { CLOUD.conflict = null; cloudPush(); return; } // account copy is unreadable: keep ours
  $('#sync-cloud-info').innerHTML = heroLine(cloudHero, remote.at);
  $('#sync-local-info').innerHTML = heroLine(state, state.updatedAt);
  $('#sync-cloud-avatar').innerHTML = avatarSVG(cloudHero.avatar, cloudHero.equip, { cls: 'idle' });
  $('#sync-local-avatar').innerHTML = avatarSVG(state.avatar, state.equip, { cls: 'idle' });
  CLOUD.status = 'Choose which hero to keep.';
  renderAccount();
  $('#sync-dialog').showModal();
}

function resolveConflict(keep) {
  const remote = CLOUD.conflict;
  if (!remote) return;
  CLOUD.conflict = null;
  $('#sync-dialog').close();
  if (keep === 'cloud') {
    applyRemote(remote);
    toast(`☁️ Kept ${state.hero.name} from your account.`);
  } else {
    setDirty(true);
    cloudPush();
    toast(`☁️ Kept ${state.hero.name} from this device and saved it to your account.`);
  }
}

/* ---------- Sign in / out ---------- */
const AUTH_ERRORS = {
  'auth/invalid-email': 'That email address doesn\'t look right.',
  'auth/missing-password': 'Enter your password.',
  'auth/user-not-found': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/invalid-login-credentials': 'Wrong email or password.',
  'auth/email-already-in-use': 'An account with that email already exists. Try Sign in.',
  'auth/weak-password': 'Pick a password with at least 6 characters.',
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'auth/network-request-failed': 'No internet connection.',
  'auth/popup-blocked': 'The sign-in window was blocked. Allow pop-ups and try again.',
  'auth/operation-not-allowed': 'This sign-in method isn\'t switched on in Firebase yet.',
  'auth/unauthorized-domain': 'This web address isn\'t allowed to sign in yet (add it in Firebase → Authentication → Settings).',
  'auth/requires-recent-login': 'For safety, sign out and sign in again first.',
};
const authMessage = (err) => AUTH_ERRORS[err && err.code] || (err && err.message) || 'Something went wrong.';

// ok: true shows it as good news (green) instead of an error
function showAuthError(msg, ok = false) {
  const el = $('#acct-error');
  el.textContent = msg || '';
  el.hidden = !msg;
  el.classList.toggle('ok', !!ok);
}

async function emailAuth(mode) {
  const email = $('#acct-email').value.trim();
  const pass = $('#acct-pass').value;
  showAuthError('');
  try {
    if (mode === 'signup') await CLOUD.auth.createUserWithEmailAndPassword(email, pass);
    else await CLOUD.auth.signInWithEmailAndPassword(email, pass);
    $('#acct-pass').value = '';
    toast(mode === 'signup' ? '🔐 Account created! Your hero is being saved to it.' : '🔐 Signed in.');
  } catch (err) {
    showAuthError(authMessage(err));
  }
}

async function resetPassword() {
  const email = $('#acct-email').value.trim();
  if (!email) { showAuthError('Type your email above, then tap "Forgot password?" again.'); return; }
  try {
    await CLOUD.auth.sendPasswordResetEmail(email);
    // Shown on the login screen itself (a toast would sit behind it)
    showAuthError(`📧 If ${email} has a password, a reset link is on its way. Check your spam folder too. ` +
      'Signed up with Google? Then there is no password: tap "Continue with Google" instead.', true);
  } catch (err) {
    showAuthError(authMessage(err));
  }
}

// Google sign-in: a pop-up on the web; Android's own account picker in the app
const nativeGoogle = () => {
  const cap = window.Capacitor;
  return cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.FirebaseAuthentication;
};
const googleAvailable = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
  ? nativeGoogle() : CLOUD.enabled);

async function googleSignIn() {
  showAuthError('');
  try {
    const native = nativeGoogle();
    if (native) {
      const res = await native.signInWithGoogle();
      const idToken = res && res.credential && res.credential.idToken;
      if (!idToken) throw new Error('Google sign-in was cancelled.');
      await CLOUD.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(idToken));
    } else {
      const provider = new firebase.auth.GoogleAuthProvider();
      // Always show Google's account chooser: anyone already signed into Google in
      // this browser (e.g. Safari on iPhone) picks their account with one tap
      // instead of typing their email.
      provider.setCustomParameters({ prompt: 'select_account' });
      try { await CLOUD.auth.signInWithPopup(provider); }
      catch (err) {
        if (err.code === 'auth/popup-blocked') { await CLOUD.auth.signInWithRedirect(provider); return; }
        throw err;
      }
    }
    toast('🔐 Signed in with Google.');
  } catch (err) {
    if (err && (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request')) return;
    if (err && /cancel/i.test(err.message || '')) return;
    showAuthError(authMessage(err));
  }
}

// The hero lives in the account. When you sign out, this device forgets its copy,
// so the next person to sign in here starts from THEIR account, not yours.
function forgetLocalHero() {
  localStorage.removeItem(SAVE_KEY);
  setSyncMeta({ dirty: false, last: {} });
  state = freshState();
  save({ touch: false });
  render();
}

async function cloudSignOut() {
  if (!CLOUD.user) return;
  if (isDirty() && !CLOUD.conflict) await cloudPush(); // send the last changes first
  if (isDirty() && !confirm('Your latest progress hasn\'t reached your account yet (are you offline?).\n\nSign out anyway and lose those changes?')) return;
  try { const n = nativeGoogle(); if (n && n.signOut) await n.signOut(); } catch { /* not signed in natively */ }
  await CLOUD.auth.signOut();
  forgetLocalHero();
  toast('🚪 Signed out. Your hero is safe in your account.');
}

async function deleteAccount() {
  if (!CLOUD.user) return;
  if (!confirm('Delete your TaskCrawler account?\n\nThe hero saved in your account is erased. The copy on this device stays until you reset it.')) return;
  try {
    if (CLOUD.unsub) { CLOUD.unsub(); CLOUD.unsub = null; }
    if (typeof removeCard === 'function') await removeCard(); // take the hero off the leaderboard too
    if (typeof deleteSocialData === 'function') await deleteSocialData(); // friend code, shared quests, party, league (friends.js)
    await userDoc().delete();
    await CLOUD.user.delete();
    forgetLocalHero();
    toast('🗑️ Account deleted.');
  } catch (err) {
    toast(authMessage(err));
    if (CLOUD.user) onAuthChanged(CLOUD.user); // restart live sync
  }
}

async function syncNow() {
  if (!CLOUD.user) return;
  CLOUD.status = 'Syncing…';
  renderAccount();
  await cloudInitialSync();
}

/* ---------- Settings tab: the Account box ---------- */
function timeAgo(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function renderAccount() {
  const box = $('#account-box');
  if (!box) return;
  box.hidden = !cloudConfigured();
  $('#account-wrap').hidden = box.hidden; // the whole Account section in Settings
  if (box.hidden) return;
  let status, actions;
  if (!CLOUD.enabled) {
    status = CLOUD.status || 'Connecting…';
    actions = '';
  } else if (!CLOUD.user) {
    status = '☁️ Not signed in. Your progress is only saved on this device.<br><span class="acct-sync">Sign in to back up everything (quests, goals, boss battles, XP, gold, trophies and gear) and play on any device.</span>';
    actions = ''; // signing in happens on the login screen (gate.js)
  } else {
    const who = esc(CLOUD.user.email || CLOUD.user.displayName || 'your account');
    const sync = CLOUD.status ? esc(CLOUD.status) : (CLOUD.syncedAt ? `Synced ${timeAgo(CLOUD.syncedAt)}` : 'Synced');
    status = `☁️ Signed in as <b>${who}</b>${typeof meCreator === 'function' && meCreator() ? ' <span class="creator-badge">✦ CREATOR</span>' : ''}<br><span class="acct-sync">${sync}</span>` +
      `<div class="acct-saved">Saved to your account: everything. ${progressLine(state)} · Lv ${state.hero.level} · 🪙 ${state.hero.gold} · 🏆 ${Object.keys(state.achievements).length} · gear and look</div>` +
      `<div class="acct-id">Account ID: <code>${esc(CLOUD.user.uid)}</code></div>`;
    actions = '<button class="btn" data-action="acct-sync">🔄 Sync now</button>' +
              '<button class="btn" data-action="acct-signout">🚪 Sign out</button>';
  }
  $('#account-status').innerHTML = status;
  $('#account-actions').innerHTML = actions;
  $('#account-delete').hidden = !CLOUD.user;
  if (typeof renderGate === 'function') renderGate(); // gate.js: login / create-hero screens
}

/* ---------- Report a Bug ----------
   Reports go into the Firestore collection "bugReports" in your Firebase
   project. Read them in the Firebase console: Firestore Database → Data →
   bugReports. Players don't need an account to send one, and nobody can
   read reports from inside the app (the security rules only allow adding). */
function openBugDialog() {
  $('#bug-error').hidden = true;
  $('#bug-send').disabled = false;
  $('#bug-dialog').showModal();
}

// Facts that help you reproduce a bug. Nothing personal unless the player types it.
function bugDeviceInfo() {
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const platform = native ? 'android-app' : /iPad|iPhone|iPod/.test(navigator.userAgent) ? 'iphone-web' : /Android/.test(navigator.userAgent) ? 'android-web' : 'desktop-web';
  const installed = window.matchMedia && matchMedia('(display-mode: standalone)').matches;
  return {
    platform: platform + (installed && !native ? ' (home screen)' : ''),
    device: `${navigator.userAgent.slice(0, 300)} | screen ${screen.width}x${screen.height} | lang ${navigator.language}`,
    hero: `level ${state.hero.level}, ${state.quests.length} quests, ${state.goals.length} goals, boss: ${state.boss ? state.boss.status : 'none'}`,
    errors: (window.RECENT_ERRORS || []).slice(-10).join('\n').slice(0, 3000),
  };
}

async function sendBugReport() {
  const message = $('#bug-message').value.trim();
  const err = $('#bug-error');
  if (!message) return;
  if (!CLOUD.db) {
    err.textContent = navigator.onLine === false
      ? 'You seem to be offline. Connect to the internet and try again.'
      : 'Reports can\'t be sent right now. Please try again in a minute.';
    err.hidden = false;
    return;
  }
  const withDevice = $('#bug-device').checked;
  const info = withDevice ? bugDeviceInfo() : { platform: '', device: '', hero: '', errors: '' };
  const report = {
    type: $('#bug-type').value,
    message: message.slice(0, 2000),
    contact: $('#bug-contact').value.trim().slice(0, 200),
    version: APP_VERSION,
    platform: info.platform, device: info.device, hero: info.hero, errors: info.errors,
    uid: CLOUD.user ? CLOUD.user.uid : '',
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
  };
  $('#bug-send').disabled = true;
  err.hidden = true;
  try {
    await CLOUD.db.collection('bugReports').add(report);
    $('#bug-dialog').close();
    $('#bug-form').reset();
    toast('🐞 Report sent! The developer has been summoned. Thank you, ' + (state.hero.name || 'Crawler') + '.');
  } catch (e) {
    console.warn('Bug report failed', e);
    err.textContent = e && e.code === 'permission-denied'
      ? 'The report was blocked by the server. (Developer: update the Firestore rules for bugReports.)'
      : 'Couldn\'t send the report. Check your connection and try again.';
    err.hidden = false;
  } finally {
    $('#bug-send').disabled = false;
  }
}

$('#bug-form').addEventListener('submit', (e) => { e.preventDefault(); sendBugReport(); });

/* ---------- Wiring ---------- */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  switch (btn.dataset.action) {
    case 'bug-open':       openBugDialog(); break;
    case 'acct-google':    googleSignIn(); break;
    case 'acct-reset':     resetPassword(); break;
    case 'acct-sync':      syncNow(); break;
    case 'acct-signout':   cloudSignOut(); break;
    case 'acct-delete':    deleteAccount(); break;
    case 'sync-keep-cloud': resolveConflict('cloud'); break;
    case 'sync-keep-local': resolveConflict('local'); break;
  }
});

$('#acct-form').addEventListener('submit', (e) => {
  e.preventDefault();
  emailAuth(e.submitter && e.submitter.dataset.mode === 'signup' ? 'signup' : 'signin');
});

// The "which hero?" question must be answered: Escape doesn't dismiss it
$('#sync-dialog').addEventListener('cancel', (e) => e.preventDefault());

// Leaving the app? Send any waiting changes right away.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && CLOUD.pushTimer && CLOUD.user && !CLOUD.conflict) cloudPush();
});

// Keep "Synced 3m ago" fresh while the Settings tab is open
setInterval(() => { if (CLOUD.user && currentView === 'settings') renderAccount(); }, 30000);

initCloud();
