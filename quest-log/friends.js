'use strict';
/* ==========================================================
   friends.js: friends and shared quests (Hero tab → Friends)
   ----------------------------------------------------------
   - Everyone gets a FRIEND CODE (8 letters). Enter a friend's code
     to add them. They get a note so they can add you back.
   - SEND A QUEST to a friend (or your whole party). It lands in
     their inbox at the top of the Quests tab: Accept or Decline.
   - When they finish it, you hear about it.
   Firestore (see quest-log-android/firestore.rules):
     friendCodes/<CODE>  { uid, name, at }        who owns a code
     inbox/<id>          { from, fromName, to, kind: friend|quest,
                           quest?, status, at }   notes between players
   Everything read from other players is treated as untrusted.
   ========================================================== */

const FRIENDS_MAX = 50;
const FR = { uid: null, unsubIn: null, unsubOut: null, inbox: [], sent: [], cards: {}, error: '', seenDone: new Set() };
const FRIEND_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newFriendCode = () => Array.from({ length: 8 }, () => FRIEND_CODE_CHARS[Math.floor(Math.random() * FRIEND_CODE_CHARS.length)]).join('');
const friendsOn = () => !!(typeof CLOUD !== 'undefined' && CLOUD.user && CLOUD.db && state.hero.locked);
const serverNow = () => firebase.firestore.FieldValue.serverTimestamp();
const inboxCol = () => CLOUD.db.collection('inbox');
const myName = () => (state.hero.name || 'Crawler').slice(0, 20).padEnd(2, '.');
const isFriend = (uid) => (state.friends || []).some((f) => f.uid === uid);
const cleanText = (t, max) => (typeof t === 'string' ? t.replace(/[<>]/g, '').trim().slice(0, max) : '');
const safeTitle = (t) => { const s = cleanText(t, 80); return !s || (typeof isRudeName === 'function' && isRudeName(s)) ? '(a quest with a rude name)' : s; };
const permDenied = (err) => /permission/i.test(String(err && (err.code || err.message)));

/* ---------- start / stop with sign-in ---------- */
async function friendsSignIn() {
  if (!friendsOn() || FR.uid === CLOUD.user.uid) return;
  friendsStop();
  FR.uid = CLOUD.user.uid;
  state.friends = state.friends || [];
  await ensureFriendCode();
  FR.unsubIn = inboxCol().where('to', '==', FR.uid).onSnapshot((snap) => {
    FR.inbox = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((m) => !(state.blocked || []).includes(m.from));
    FR.error = '';
    renderInbox(); renderFriends();
  }, (err) => { FR.error = permDenied(err) ? 'rules' : 'offline'; renderFriends(); });
  FR.unsubOut = inboxCol().where('from', '==', FR.uid).onSnapshot((snap) => {
    FR.sent = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    for (const m of FR.sent) {
      if (m.kind === 'quest' && m.status === 'done' && !FR.seenDone.has(m.id)) { // a friend finished a quest you sent
        FR.seenDone.add(m.id);
        toast(`🤝 ${displayName(cleanText(friendName(m.to), 20) || 'A friend')} finished "${safeTitle(m.quest && m.quest.title)}", the quest you sent them!`);
        inboxCol().doc(m.id).delete().catch(() => {});
      }
    }
    renderFriends();
  }, () => {});
  loadFriendCards();
}
function friendsStop() {
  if (FR.unsubIn) FR.unsubIn();
  if (FR.unsubOut) FR.unsubOut();
  Object.assign(FR, { uid: null, unsubIn: null, unsubOut: null, inbox: [], sent: [] });
}

// Your own code: made once, kept in your save, registered in friendCodes
async function ensureFriendCode() {
  for (let tries = 0; tries < 4; tries++) {
    if (!state.friendCode) { state.friendCode = newFriendCode(); save(); }
    try {
      await CLOUD.db.collection('friendCodes').doc(state.friendCode).set({ uid: CLOUD.user.uid, name: myName(), at: serverNow() });
      return;
    } catch (err) {
      if (permDenied(err)) {
        // Taken by someone else (or the rules aren't published yet): try a fresh code once or twice
        const snap = await CLOUD.db.collection('friendCodes').doc(state.friendCode).get().catch(() => null);
        if (snap && snap.exists && snap.data().uid !== CLOUD.user.uid) { state.friendCode = null; continue; }
        FR.error = 'rules';
      }
      return;
    }
  }
}

/* ---------- adding and removing friends ---------- */
async function addFriendByCode(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!friendsOn()) return toast('Sign in to add friends.');
  if (code.length !== 8) return toast('A friend code is 8 letters and numbers.');
  if (code === state.friendCode) return toast("That's your own code. You're already your own best friend. 💛");
  try {
    const snap = await CLOUD.db.collection('friendCodes').doc(code).get();
    if (!snap.exists) return toast('No hero has that code. Check it and try again.');
    const d = snap.data();
    addFriend(d.uid, cleanText(d.name, 20));
    $('#friend-code-input') && ($('#friend-code-input').value = '');
  } catch (err) { toast(permDenied(err) ? 'Friends need the updated Firestore rules (see the developer notes).' : "Couldn't reach the dungeon. Check your connection."); }
}

function addFriend(uid, name, { quiet = false } = {}) {
  if (typeof uid !== 'string' || !uid || uid === CLOUD.user.uid) return;
  state.friends = state.friends || [];
  if (isFriend(uid)) { if (!quiet) toast(`${displayName(name)} is already your friend.`); return; }
  if (state.friends.length >= FRIENDS_MAX) return toast(`You can have up to ${FRIENDS_MAX} friends.`);
  state.friends.push({ uid, name: name || 'Crawler' });
  state.blocked = (state.blocked || []).filter((b) => b !== uid);
  save();
  // Let them know, so they can add you back
  inboxCol().add({ from: CLOUD.user.uid, fromName: myName(), to: uid, kind: 'friend', status: 'sent', at: serverNow() }).catch(() => {});
  if (!quiet) toast(`🤝 ${displayName(name)} added! They'll get a note so they can add you back.`);
  loadFriendCards();
  renderFriends();
}

function removeFriend(uid) {
  const f = (state.friends || []).find((x) => x.uid === uid);
  if (!f || !confirm(`Remove ${displayName(f.name)} from your friends?`)) return;
  state.friends = state.friends.filter((x) => x.uid !== uid);
  save(); renderFriends();
}

const friendName = (uid) => ((state.friends || []).find((f) => f.uid === uid) || {}).name
  || (FR.cards[uid] && FR.cards[uid].name) || '';

// Their public leaderboard card, if they have one: level, class, look
async function loadFriendCards() {
  if (!friendsOn()) return;
  for (const f of state.friends || []) {
    if (FR.cards[f.uid]) continue;
    FR.cards[f.uid] = { loading: true };
    CLOUD.db.collection('leaderboard').doc(f.uid).get().then((snap) => {
      FR.cards[f.uid] = snap.exists && typeof safeRow === 'function' ? safeRow(f.uid, snap.data()) : { none: true };
      renderFriends();
    }).catch(() => { FR.cards[f.uid] = { none: true }; });
  }
}

/* ---------- sending quests ---------- */
function partyMates() {
  if (typeof raidState !== 'function' || !state.raid.code) return [];
  const r = raidState();
  return r ? r.members.filter((m) => m.id !== CLOUD.user.uid) : [];
}

function openShareQuest(questId, toUid = '') {
  const q = state.quests.find((x) => x.id === questId);
  if (!friendsOn()) return toast('Sign in to share quests with friends.');
  const friends = state.friends || [];
  const mates = partyMates().filter((m) => !isFriend(m.id));
  if (!friends.length && !mates.length) return toast('Add a friend first: Hero tab → Friends.');
  const row = (uid, name, tag) => `<label class="checkline share-pick"><input type="checkbox" value="${esc(uid)}" ${uid === toUid ? 'checked' : ''}>
    <span>${esc(displayName(name))}${tag ? ` <small>${tag}</small>` : ''}</span></label>`;
  kindDialog('share-dialog', `
    <h2>📜 Send a quest</h2>
    ${q ? `<p class="hint">"${esc(q.title)}": they'll get their own copy to accept. It won't change yours.</p>`
        : `<label class="field"><span>Quest</span><input id="share-title" type="text" maxlength="80" placeholder="e.g. Call grandma"></label>`}
    <div class="share-list">
      ${partyMates().length ? `<label class="checkline share-pick share-all"><input type="checkbox" id="share-party"> <span>⚔️ My whole party (${partyMates().length})</span></label>` : ''}
      ${friends.map((f) => row(f.uid, f.name, '')).join('')}
      ${mates.map((m) => row(m.id, m.name, 'party')).join('')}
    </div>
    <div class="actions">
      <button type="button" class="btn" data-action="kind-close" data-dialog="share-dialog">Cancel</button>
      <button type="button" class="btn btn-gold" data-action="share-send" data-id="${q ? q.id : ''}">Send</button>
    </div>`);
  $('#share-party')?.addEventListener('change', (e) => {
    const ids = new Set(partyMates().map((m) => m.id));
    document.querySelectorAll('#share-dialog .share-pick input[value]').forEach((i) => { if (ids.has(i.value)) i.checked = e.target.checked; });
  });
}

async function sendSharedQuest(questId) {
  const q = state.quests.find((x) => x.id === questId);
  const title = q ? q.title : cleanText($('#share-title')?.value, 80);
  if (!title) return toast('Give the quest a name first.');
  const to = [...document.querySelectorAll('#share-dialog .share-pick input[value]:checked')].map((i) => i.value).slice(0, 10);
  if (!to.length) return toast('Pick at least one friend.');
  const quest = q
    ? { title: q.title.slice(0, 80), stat: q.stat, difficulty: q.difficulty, due: q.due && !q.daily ? q.due : null,
        steps: q.steps > 1 ? q.steps : null, chunk: q.chunk || null, stepNames: q.stepNames || null }
    : { title, stat: 'DEX', difficulty: 'easy', due: null, steps: null, chunk: null, stepNames: null };
  closeKindDialog('share-dialog');
  let sent = 0;
  for (const uid of to) {
    try {
      await inboxCol().add({ from: CLOUD.user.uid, fromName: myName(), to: uid, kind: 'quest', quest, status: 'sent', at: serverNow() });
      sent++;
    } catch (err) { if (permDenied(err)) { toast('Sharing needs the updated Firestore rules (see the developer notes).'); return; } }
  }
  toast(sent ? `📜 Quest sent to ${sent} friend${sent === 1 ? '' : 's'}. You'll hear when they finish it.` : "Couldn't send. Check your connection.");
}

/* ---------- the inbox (top of the Quests tab) ---------- */
function acceptShared(id) {
  const m = FR.inbox.find((x) => x.id === id);
  if (!m) return;
  if (m.kind === 'friend') {
    addFriend(m.from, cleanText(m.fromName, 20), { quiet: true });
    toast(`🤝 You and ${displayName(cleanText(m.fromName, 20))} are friends now.`);
    inboxCol().doc(id).delete().catch(() => {});
    return;
  }
  const s = m.quest || {};
  const steps = Math.floor(Number(s.steps)) || 0;
  const names = Array.isArray(s.stepNames) ? s.stepNames.slice(0, 12).map((t) => cleanText(t, 60)).filter(Boolean) : null;
  addQuest({
    title: safeTitle(s.title),
    stat: STATS[s.stat] ? s.stat : 'DEX',
    difficulty: DIFFICULTIES[s.difficulty] ? s.difficulty : 'easy',
    repeat: 'none',
    due: Number.isFinite(s.due) && s.due > Date.now() ? s.due : null,
    steps: names && names.length > 1 ? names.length : steps > 1 && steps <= 10 ? steps : 1,
    chunk: cleanText(s.chunk, 24), stepNames: names && names.length > 1 ? names : undefined,
  }, { quiet: true });
  state.quests[0].sharedFrom = { uid: m.from, name: cleanText(m.fromName, 20), doc: id };
  save(); render();
  inboxCol().doc(id).update({ status: 'accepted' }).catch(() => {});
  toast(`📜 Quest accepted from ${displayName(cleanText(m.fromName, 20))}. Go get it!`);
}
function declineShared(id, block) {
  const m = FR.inbox.find((x) => x.id === id);
  if (!m) return;
  if (block) {
    if (!confirm(`Block ${displayName(cleanText(m.fromName, 20))}? You won't see anything they send.`)) return;
    state.blocked = [...new Set([...(state.blocked || []), m.from])].slice(-200);
    state.friends = (state.friends || []).filter((f) => f.uid !== m.from);
    save();
  }
  FR.inbox = FR.inbox.filter((x) => x.id !== id);
  inboxCol().doc(id).delete().catch(() => {});
  renderInbox(); renderFriends();
}
// Called by completeQuest() for a quest a friend sent you
function sharedQuestDone(q) {
  if (!q.sharedFrom || !friendsOn()) return;
  inboxCol().doc(q.sharedFrom.doc).update({ status: 'done' }).catch(() => {});
}

function renderInbox() {
  let box = $('#quest-inbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'quest-inbox';
    box.className = 'quest-inbox';
    $('#quest-list').before(box);
  }
  const open = FR.inbox.filter((m) => m.status === 'sent');
  box.hidden = !open.length;
  const dot = $('#friends-dot'); // friend requests waiting: show a dot on Hero → Friends
  if (dot) dot.hidden = !open.some((m) => m.kind === 'friend' && !isFriend(m.from));
  box.innerHTML = open.slice(0, 5).map((m) => {
    const who = esc(displayName(cleanText(m.fromName, 20) || 'A hero'));
    if (m.kind === 'friend') {
      return `<div class="inbox-item"><div class="inbox-text">🤝 <b>${who}</b> added you as a friend.</div>
        <div class="inbox-acts">${isFriend(m.from) ? '' : `<button type="button" class="chip-btn" data-action="inbox-accept" data-id="${m.id}">Add back</button>`}
        <button type="button" class="chip-btn ghost-btn" data-action="inbox-decline" data-id="${m.id}">${isFriend(m.from) ? 'OK' : 'Dismiss'}</button></div></div>`;
    }
    const s = m.quest || {};
    const d = DIFFICULTIES[s.difficulty] ? DIFFICULTIES[s.difficulty].label : 'Easy';
    return `<div class="inbox-item"><div class="inbox-text">📬 <b>${who}</b> sent you a quest: <b>"${esc(safeTitle(s.title))}"</b>
        <small>${STATS[s.stat] ? STATS[s.stat].icon + ' ' + s.stat : ''} · ${d}${Number.isFinite(s.due) && s.due > Date.now() ? ` · due in ${fmtCountdown(s.due - Date.now()).replace(' left', '')}` : ''}</small></div>
      <div class="inbox-acts"><button type="button" class="chip-btn on" data-action="inbox-accept" data-id="${m.id}">Accept</button>
        <button type="button" class="chip-btn ghost-btn" data-action="inbox-decline" data-id="${m.id}">Decline</button>
        <button type="button" class="chip-btn ghost-btn" data-action="report-open" data-id="${esc(m.from)}" data-name="${esc(cleanText(m.fromName, 20))}" data-ctx="quest" data-title="${esc(safeTitle(s.title))}" aria-label="Report">⚑</button>
        ${isFriend(m.from) ? '' : `<button type="button" class="chip-btn ghost-btn" data-action="inbox-block" data-id="${m.id}" aria-label="Block">🚫</button>`}</div></div>`;
  }).join('') + (open.length > 5 ? `<p class="hint">…and ${open.length - 5} more.</p>` : '');
}

/* ---------- the Friends panel (Hero tab) ---------- */
function renderFriends() {
  const box = $('#friends');
  if (!box) return;
  if (!friendsOn()) { box.innerHTML = '<p class="hint">Sign in to add friends and share quests.</p>'; return; }
  const friends = state.friends || [];
  const mates = partyMates().filter((m) => !isFriend(m.id));
  const sentOpen = FR.sent.filter((m) => m.kind === 'quest' && m.status !== 'done');
  box.innerHTML = `
    ${FR.error === 'rules' ? '<p class="hint warn">⚠️ Friends need the updated Firestore rules. (Developer: publish quest-log-android/firestore.rules.)</p>' : ''}
    <div class="friend-code">
      <div><div class="fc-label">Your friend code</div><div class="fc-code">${esc(state.friendCode || '…')}</div></div>
      <button type="button" class="chip-btn" data-action="friend-code-share">📋 Share</button>
    </div>
    <div class="friend-add">
      <input id="friend-code-input" type="text" maxlength="9" placeholder="Their code" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button type="button" class="btn" data-action="friend-add">Add friend</button>
    </div>
    ${mates.length ? `<div class="friend-mates">From your party: ${mates.map((m) => `<button type="button" class="chip-btn" data-action="friend-add-uid" data-id="${esc(m.id)}" data-name="${esc(m.name)}">＋ ${esc(displayName(m.name))}</button>`).join(' ')}</div>` : ''}
    ${friends.length ? `<ul class="friend-list">${friends.map((f) => {
      const c = FR.cards[f.uid] || {};
      const sub = c.level ? `Lv ${c.level} ${esc(c.cls || '')}` : c.loading ? '…' : 'Hero';
      return `<li><span class="fr-name">${esc(displayName(c.name || f.name))}${typeof creatorBadge === 'function' ? creatorBadge(f.uid) : ''}<small>${sub}</small></span>
        <button type="button" class="chip-btn" data-action="friend-send" data-id="${esc(f.uid)}">📜 Send quest</button>
        <button type="button" class="icon-btn" data-action="report-open" data-id="${esc(f.uid)}" data-name="${esc(c.name || f.name)}" data-ctx="friend" aria-label="Report">⚑</button>
        <button type="button" class="icon-btn" data-action="friend-remove" data-id="${esc(f.uid)}" aria-label="Remove friend">✕</button></li>`;
    }).join('')}</ul>` : '<p class="hint">No friends yet. Share your code, or enter theirs above.</p>'}
    ${sentOpen.length ? `<div class="friend-sent"><div class="fc-label">Quests you sent</div>${sentOpen.slice(0, 8).map((m) =>
      `<div class="sent-row">${m.status === 'accepted' ? '⚔️' : '📨'} "${esc(safeTitle(m.quest && m.quest.title))}" → ${esc(displayName(friendName(m.to) || 'friend'))}
        <small>${m.status === 'accepted' ? 'on it' : 'waiting'}</small></div>`).join('')}</div>` : ''}`;
}

async function shareFriendCode() {
  const code = state.friendCode;
  if (!code) return;
  const text = `Add me on TaskCrawler! My friend code: ${code}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(code); toast('📋 Friend code copied.'); }
  } catch (err) { /* cancelled */ }
}

/* ---------- reporting a player ----------
   Reports go to the Firestore collection "reports". Nobody can read them from the app:
   the developer reads them in the Firebase console (Firestore → reports). */
const REPORT_REASONS = [['name', 'Rude or offensive name'], ['harass', 'Harassment or bullying'], ['spam', 'Spam'],
  ['cheat', 'Cheating'], ['content', 'Offensive quest text'], ['other', 'Something else']];
function openReport(uid, name, ctx, title) {
  if (!friendsOn()) return toast('Sign in to report a player.');
  REPORT_CTX = { uid, name: cleanText(name, 20), ctx, title: cleanText(title, 80) };
  kindDialog('report-dialog', `
    <h2>⚑ Report ${esc(displayName(REPORT_CTX.name || 'this hero'))}</h2>
    <p class="hint">Reports are private. The player is never told who reported them.</p>
    <label class="field"><span>What's wrong?</span>
      <select id="report-reason">${REPORT_REASONS.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
    <label class="field"><span>Details (optional)</span>
      <textarea id="report-details" maxlength="500" rows="3" placeholder="What happened?"></textarea></label>
    <label class="checkline"><input type="checkbox" id="report-block" checked> <span>Also block them${ctx === 'party' && typeof iLead === 'function' && iLead() ? ' and remove them from my party' : ''}</span></label>
    <div class="actions">
      <button type="button" class="btn" data-action="kind-close" data-dialog="report-dialog">Cancel</button>
      <button type="button" class="btn btn-gold" data-action="report-send">Send report</button>
    </div>`);
}
let REPORT_CTX = null;
async function sendReport() {
  const r = REPORT_CTX;
  if (!r) return;
  const block = $('#report-block').checked;
  const report = {
    from: CLOUD.user.uid, about: r.uid, name: r.name || '', reason: $('#report-reason').value,
    details: cleanText($('#report-details').value, 500), context: r.ctx, quest: r.title || '',
    party: r.ctx === 'party' && state.raid.code ? state.raid.code : '', version: APP_VERSION,
    at: serverNow(),
  };
  closeKindDialog('report-dialog');
  try { await CLOUD.db.collection('reports').add(report); }
  catch (err) { return toast(permDenied(err) ? 'Reports need the updated Firestore rules.' : "Couldn't send the report. Check your connection."); }
  if (block) {
    state.blocked = [...new Set([...(state.blocked || []), r.uid])].slice(-200);
    state.friends = (state.friends || []).filter((f) => f.uid !== r.uid);
    FR.inbox = FR.inbox.filter((m) => m.from !== r.uid);
    save(); renderInbox(); renderFriends();
    if (r.ctx === 'party' && typeof iLead === 'function' && iLead()) {
      const m = raidState()?.members.find((x) => x.id === r.uid);
      if (m) partyDoc(RAID.code).update({ [`members.${r.uid}`]: firebase.firestore.FieldValue.delete(),
        banned: firebase.firestore.FieldValue.arrayUnion(r.uid) }).catch(() => {});
    }
  }
  toast(`⚑ Thanks. Your report was sent${block ? ' and they are blocked' : ''}.`);
}

// Delete my account: clear what other players could still see of me (called by cloud.js)
async function deleteSocialData() {
  if (!CLOUD.user || !CLOUD.db) return;
  const uid = CLOUD.user.uid;
  const tasks = [];
  if (state.friendCode) tasks.push(CLOUD.db.collection('friendCodes').doc(state.friendCode).delete());
  for (const f of ['to', 'from']) {
    tasks.push(inboxCol().where(f, '==', uid).get().then((snap) => Promise.all(snap.docs.map((d) => d.ref.delete()))));
  }
  if (state.raid && state.raid.code) {
    const ref = CLOUD.db.collection('parties').doc(state.raid.code);
    tasks.push(ref.get().then((snap) => {
      if (!snap.exists) return;
      const left = Object.keys(snap.data().members || {}).filter((k) => k !== uid);
      return left.length ? ref.update({ [`members.${uid}`]: firebase.firestore.FieldValue.delete() }) : ref.delete();
    }));
  }
  if (state.league && state.league.week && typeof leaguePlayers === 'function') {
    tasks.push(leaguePlayers(state.league.week, state.league.tier).doc(uid).delete());
  }
  friendsStop();
  if (typeof RAID !== 'undefined' && RAID.unsub) { RAID.unsub(); RAID.unsub = null; }
  await Promise.allSettled(tasks);
}

/* ---------- wiring ---------- */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b) return;
  const { action, id } = b.dataset;
  switch (action) {
    case 'friend-add':        addFriendByCode($('#friend-code-input').value); break;
    case 'friend-add-uid':    addFriend(id, b.dataset.name); break;
    case 'friend-remove':     removeFriend(id); break;
    case 'friend-send':       openShareQuest(null, id); break;
    case 'friend-code-share': shareFriendCode(); break;
    case 'quest-share':       openShareQuest(id); break;
    case 'share-send':        sendSharedQuest(id); break;
    case 'inbox-accept':      acceptShared(id); break;
    case 'inbox-decline':     declineShared(id, false); break;
    case 'inbox-block':       declineShared(id, true); break;
    case 'report-open':       openReport(id, b.dataset.name, b.dataset.ctx, b.dataset.title); break;
    case 'report-send':       sendReport(); break;
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'friend-code-input') addFriendByCode(e.target.value); });
// Sign-in happens after load: check now and then (cheap), and on every render of the Hero tab
setInterval(() => { if (friendsOn() && FR.uid !== CLOUD.user.uid) friendsSignIn(); else if (!friendsOn() && FR.uid) { friendsStop(); renderFriends(); } }, 3000);
renderFriends();
