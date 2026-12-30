'use strict';
/* ==========================================================
   LEADERBOARD: global rankings in the Trophies tab.

   Every signed-in hero publishes a small PUBLIC card to Firestore
   (leaderboard/<user id>): name, race, class, level, trophy count,
   bosses slain and their look. No email, no quests.
   Players can hide themselves in Settings → Game.

   Scores are sent by each phone, so the Firestore rules (see
   FIREBASE-SETUP.md) only accept sensible values and only let
   each player change their own card.
   ========================================================== */

const LB = { tab: 'level', cache: {}, lastCard: '', lastAt: 0, timer: null, loading: false };
const LB_TABS = {
  level:    { label: '⚔️ Level',    field: 'lvlScore', value: (r) => `Lv ${r.level}` },
  trophies: { label: '🏆 Trophies', field: 'trophies', value: (r) => `${r.trophies} 🏆` },
  bosses:   { label: '👹 Bosses',   field: 'bosses',   value: (r) => `${r.bosses} 👹` },
};
const LB_SIZE = 50;
const lbDoc = (uid) => CLOUD.db.collection('leaderboard').doc(uid);
const lbOn = () => state.settings.leaderboard !== false;

/* ---------- Publishing your own card ---------- */
function heroCard() {
  const h = state.hero;
  const xp = Math.min(Math.max(0, Math.floor(h.xp)), 999999);
  return {
    name: h.name.slice(0, 20), race: state.avatar.race, cls: h.cls.slice(0, 20),
    level: h.level, xp, lvlScore: h.level * 1000000 + xp,
    trophies: Object.keys(state.achievements).length,
    bosses: state.counters.bossesDefeated,
    look: JSON.stringify(state.avatar), gear: JSON.stringify(state.equip),
  };
}

// Called after every successful cloud save. Sends the card only when it
// changed, and at most every 15 seconds (the rules also enforce a gap).
function publishCard() {
  if (!CLOUD.user || !state.hero.locked || !lbOn()) return;
  const card = heroCard();
  const key = JSON.stringify(card);
  if (key === LB.lastCard) return;
  const wait = LB.lastAt + 15000 - Date.now();
  if (wait > 0) { clearTimeout(LB.timer); LB.timer = setTimeout(publishCard, wait); return; }
  LB.lastAt = Date.now();
  lbDoc(CLOUD.user.uid).set({ ...card, updatedAt: firebase.firestore.FieldValue.serverTimestamp() })
    .then(() => { LB.lastCard = key; LB.cache = {}; })
    .catch((err) => console.warn('Leaderboard update failed', err));
}

async function removeCard() {
  clearTimeout(LB.timer);
  LB.lastCard = '';
  LB.cache = {};
  if (!CLOUD.user) return;
  try { await lbDoc(CLOUD.user.uid).delete(); } catch (err) { console.warn('Could not remove leaderboard entry', err); }
}

/* ---------- Reading other players (treat every field as untrusted) ---------- */
function safeLook(json) {
  let raw = {};
  try { raw = JSON.parse(json) || {}; } catch { /* bad data: use the default look */ }
  if (raw && raw.marks === 'glasses') { raw.marks = 'none'; if (!raw.eyewear || raw.eyewear === 'none') raw.eyewear = 'round'; } // heroes saved before Eyewear
  return Object.fromEntries(Object.entries(LOOK_OPTIONS)
    .map(([k, opts]) => [k, opts.includes(raw[k]) ? raw[k] : DEFAULT_LOOK[k]]));
}
function safeGear(json, uid) {
  let raw = {};
  try { raw = JSON.parse(json) || {}; } catch { /* ignore */ }
  return Object.fromEntries(Object.keys(EMPTY_EQUIP).map((slot) => {
    const it = itemById(raw[slot]);
    return [slot, it && it.slot === slot && (!it.creatorOnly || isCreator(uid)) ? it.id : null]; // creator gear only on the creator's row
  }));
}
const int = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
function safeRow(id, d) {
  return {
    id,
    name: typeof d.name === 'string' && d.name.trim() ? d.name.slice(0, 20) : 'Unknown Crawler',
    race: RACES[d.race] ? d.race : 'human',
    cls: typeof d.cls === 'string' && (d.cls !== 'Creator' || isCreator(id)) ? d.cls.slice(0, 20) : '',
    level: Math.max(1, int(d.level, 500)), trophies: int(d.trophies, 100), bosses: int(d.bosses, 500),
    look: safeLook(d.look), gear: safeGear(d.gear, id),
  };
}

async function loadBoard(force = false) {
  const tab = LB.tab;
  const cached = LB.cache[tab];
  if (!force && cached && Date.now() - cached.at < 60000) return renderBoard();
  if (!CLOUD.user || !CLOUD.db) return renderBoard();
  LB.loading = true; renderBoard();
  try {
    const snap = await CLOUD.db.collection('leaderboard').orderBy(LB_TABS[tab].field, 'desc').limit(LB_SIZE).get();
    const rows = snap.docs.map((doc) => safeRow(doc.id, doc.data()));
    LB.cache[tab] = { at: Date.now(), rows, error: '' };
  } catch (err) {
    console.warn('Leaderboard load failed', err);
    LB.cache[tab] = { at: 0, rows: [], error: err && err.code === 'permission-denied'
      ? 'The leaderboard isn\'t switched on in Firebase yet (developer: add the leaderboard rules from FIREBASE-SETUP.md).'
      : 'Could not reach the leaderboard. Check your connection and try again.' };
  }
  LB.loading = false;
  renderBoard();
}

/* ---------- Drawing ---------- */
const MEDALS = ['🥇', '🥈', '🥉'];
function boardRow(r, rank, me) {
  const race = RACES[r.race];
  return `
    <li class="lb-row ${me ? 'me' : ''} ${isCreator(r.id) ? 'creator' : ''}">
      <span class="lb-rank">${rank >= 1 && rank <= 3 ? MEDALS[rank - 1] : rank ? '#' + rank : '–'}</span>
      <div class="lb-av">${avatarSVG(r.look, r.gear, { customBody: false, view: '10 -10 180 160' })}</div>
      <div class="lb-who">
        <b>${esc(me ? r.name : displayName(r.name))}${creatorBadge(r.id)}${me ? ' <span class="lb-you">YOU</span>' : ''}</b>
        <small>Lv ${r.level} · ${r.race === 'human' ? '' : esc(race.label) + ' '}${esc(r.cls)}</small>
      </div>
      <span class="lb-val">${LB_TABS[LB.tab].value(r)}</span>
    </li>`;
}

function renderBoard() {
  const box = $('#leaderboard');
  if (!box || box.hidden) return;
  $$('#lb-tabs .chip-btn').forEach((b) => b.classList.toggle('sel', b.dataset.tab === LB.tab));
  const status = $('#lb-status'), list = $('#lb-list');
  const meId = CLOUD.user && CLOUD.user.uid;

  if (!meId) { status.textContent = 'Sign in to see the global leaderboard.'; list.innerHTML = ''; return; }
  const data = LB.cache[LB.tab];
  if (!data) { status.textContent = LB.loading ? 'Summoning the rankings…' : ''; list.innerHTML = ''; return; }
  if (data.error) { status.textContent = data.error; list.innerHTML = ''; return; }

  const rows = data.rows;
  const myRank = rows.findIndex((r) => r.id === meId) + 1;
  let html = rows.map((r, i) => boardRow(r, i + 1, r.id === meId)).join('');
  // Not in the top 50 (or hidden)? Show your own hero underneath anyway
  if (!myRank) {
    const me = safeRow(meId, { ...heroCard() });
    html += `<li class="lb-gap">${lbOn() ? `You're not in the top ${LB_SIZE} yet. Keep crawling!` : 'Your hero is hidden from the leaderboard (Settings → Game).'}</li>` + boardRow(me, 0, true);
  }
  list.innerHTML = html;
  status.textContent = rows.length ? (LB.loading ? 'Refreshing…' : '') : 'No heroes on the board yet. Be the first!';
}

function showTrophySeg(seg) {
  $$('#trophy-seg button').forEach((b) => b.classList.toggle('sel', b.dataset.seg === seg));
  $('#my-trophies').hidden = seg !== 'mine';
  $('#leaderboard').hidden = seg !== 'board';
  if ($('#league')) $('#league').hidden = seg !== 'league';
  if (seg === 'board') { publishCard(); loadBoard(); }
  if (seg === 'league' && typeof loadLeague === 'function') loadLeague(); // social.js
}

function renderLeaderboardSetting() {
  const t = $('#leaderboard-toggle');
  if (t) t.checked = lbOn();
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  if (btn.dataset.action === 'trophy-seg') showTrophySeg(btn.dataset.seg);
  if (btn.dataset.action === 'lb-tab') { LB.tab = btn.dataset.tab; loadBoard(); }
  if (btn.dataset.action === 'lb-refresh') loadBoard(true);
});

$('#leaderboard-toggle').addEventListener('change', (e) => {
  state.settings.leaderboard = e.target.checked;
  save();
  if (e.target.checked) { LB.lastCard = ''; publishCard(); toast('🏅 Your hero is back on the leaderboard.'); }
  else { removeCard(); toast('🙈 Your hero is hidden from the leaderboard.'); }
});
renderLeaderboardSetting();
