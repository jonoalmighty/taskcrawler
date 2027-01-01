'use strict';
/* ==========================================================
   social.js: Weekly Leagues + Party Raids (Firestore)
   ----------------------------------------------------------
   1. LEAGUES: each week you're ranked against everyone in your
      tier by the XP you earn that week.
        leagues/<monday>-<tier>/players/<uid>  (public card + xp)
      When the week ends, your phone looks up your final rank:
      top 10 with 150+ XP move up, under 50 XP moves down.
   2. PARTY RAIDS: up to 6 friends share one elite boss a week.
        parties/<CODE>  { name, createdAt, members: { uid: {...dmg} } }
      Each member may only change their OWN entry (Firestore rules
      in FIREBASE-SETUP.md). The boss and its HP come from the code
      and the week, so nobody has to "start" a raid.

   Everything read from other players is treated as untrusted.
   Uses the leaderboard's privacy switch: hidden heroes don't join
   the league board (raids only share with people who have the code).
   ========================================================== */

/* ---------- Shared bits ---------- */
const socialOn = () => !!(CLOUD.user && CLOUD.db && state.hero.locked);
const serverTime = () => firebase.firestore.FieldValue.serverTimestamp();
function hashStr(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const daysLeftInWeek = () => Math.max(0, Math.ceil((weekEnd() - Date.now()) / 864e5));

/* ======================= 1. LEAGUES ======================= */
const LEAGUE_TIERS = [
  { key: 'bronze',   name: 'Bronze',   icon: '🥉', color: '#cd7f32', gold: 25 },
  { key: 'silver',   name: 'Silver',   icon: '🥈', color: '#c9ced6', gold: 50 },
  { key: 'gold',     name: 'Gold',     icon: '🥇', color: '#f2c14e', gold: 80 },
  { key: 'platinum', name: 'Platinum', icon: '💠', color: '#7fd8e8', gold: 120 },
  { key: 'diamond',  name: 'Diamond',  icon: '💎', color: '#6bb8ff', gold: 170 },
  { key: 'mythic',   name: 'Mythic',   icon: '🔮', color: '#c27bff', gold: 250 },
];
const LEAGUE_UP_RANK = 10, LEAGUE_UP_XP = 150, LEAGUE_DOWN_XP = 50, LEAGUE_SIZE = 50;
const LG = { rows: null, at: 0, loading: false, error: '', lastSent: '', lastAt: 0, timer: 0 };
const leagueGroup = (week, tier) => `${week}-${LEAGUE_TIERS[tier].key}`;
const leaguePlayers = (week, tier) => CLOUD.db.collection('leagues').doc(leagueGroup(week, tier)).collection('players');

// A new week? Park last week's result so it can be settled (needs the network)
function ensureLeagueWeek() {
  const L = state.league, wk = weekKey();
  if (L.week === wk) return;
  if (L.week && !L.pending && (L.xp > 0)) L.pending = { week: L.week, xp: L.xp, tier: L.tier };
  L.week = wk;
  L.xp = 0;
  LG.rows = null; LG.lastSent = '';
}

// grantRewards / takeBackRewards (app.js) report every XP change here
function leagueAddXp(n) {
  ensureLeagueWeek();
  state.league.xp = Math.max(0, state.league.xp + n);
  scheduleLeaguePublish();
}

function leagueCard() {
  const h = state.hero;
  return { name: h.name.slice(0, 20), race: state.avatar.race, cls: h.cls, level: h.level,
    look: JSON.stringify(state.avatar), gear: JSON.stringify(state.equip), xp: Math.min(100000, Math.floor(state.league.xp)) };
}
function scheduleLeaguePublish() {
  clearTimeout(LG.timer);
  LG.timer = setTimeout(publishLeague, Math.max(2000, LG.lastAt + 15000 - Date.now()));
}
async function publishLeague() {
  if (!socialOn() || !lbOn()) return;
  ensureLeagueWeek();
  if (state.league.xp <= 0) return; // only heroes who've crawled this week show up
  const card = leagueCard();
  const key = JSON.stringify(card) + state.league.week + state.league.tier;
  if (key === LG.lastSent) return;
  LG.lastAt = Date.now();
  try {
    await leaguePlayers(state.league.week, state.league.tier).doc(CLOUD.user.uid).set({ ...card, updatedAt: serverTime() });
    LG.lastSent = key;
    LG.at = 0; // refresh the board next time
  } catch (err) { console.warn('League update failed', err); }
}

// Settle last week: find your rank, move tiers, hand out rewards
async function settleLeague() {
  const L = state.league, p = L.pending;
  if (!p || !socialOn()) return;
  let rank = null;
  if (lbOn()) {
    try {
      const snap = await leaguePlayers(p.week, p.tier).orderBy('xp', 'desc').limit(LEAGUE_SIZE).get();
      const ids = snap.docs.map((d) => d.id);
      const i = ids.indexOf(CLOUD.user.uid);
      rank = i >= 0 ? i + 1 : ids.length + 1;
    } catch (err) { console.warn('League results unavailable', err); return; } // try again later
  }
  if (state.league.pending !== p) return; // settled meanwhile
  const up = p.tier < LEAGUE_TIERS.length - 1 && p.xp >= LEAGUE_UP_XP && (rank ? rank <= LEAGUE_UP_RANK : p.xp >= LEAGUE_UP_XP * 2);
  const down = !up && p.tier > 0 && p.xp < LEAGUE_DOWN_XP;
  const t = LEAGUE_TIERS[p.tier];
  const gold = Math.round(t.gold * (rank && rank <= 3 ? 2 : 1));
  const chest = rank && rank <= 3 ? 'epic' : up ? 'rare' : null;
  L.tier = up ? p.tier + 1 : down ? p.tier - 1 : p.tier;
  L.best = Math.max(L.best || 0, L.tier);
  L.last = { week: p.week, rank, xp: p.xp, move: up ? 'up' : down ? 'down' : 'stay', from: p.tier };
  L.pending = null;
  state.hero.gold += gold;
  if (chest) state.chests.push({ id: uid(), rarity: chest, at: Date.now() });
  const nt = LEAGUE_TIERS[L.tier];
  queuePopup({ kind: 'item', tier: up ? 'legendary' : 'gold', banner: up ? 'PROMOTED!' : down ? 'LEAGUE RESULTS' : 'LEAGUE RESULTS',
    icon: nt.icon, name: up ? `Welcome to ${nt.name} League` : down ? `Back to ${nt.name} League` : `${t.name} League: ${rank ? `#${rank}` : 'week complete'}`,
    desc: `Last week: ${p.xp} XP${rank ? `, finished #${rank}` : ''} in ${t.name}.`,
    quip: up ? 'The crowd goes wild. Mostly goblins, but still.' : down ? 'A quiet week. The dungeon will be here when you are ready.' : 'Solid work. Top 10 with 150+ XP moves up.',
    reward: `+${gold} 🪙${chest ? ` · ${CHEST_TIERS[chest].label} chest` : ''}`, button: 'Onward' });
  checkAchievements();
  save(); render();
}

async function loadLeague(force = false) {
  if (!socialOn()) return renderLeague();
  ensureLeagueWeek();
  if (!force && LG.rows && Date.now() - LG.at < 60000) return renderLeague();
  LG.loading = true; renderLeague();
  await publishLeague();
  try {
    const snap = await leaguePlayers(state.league.week, state.league.tier).orderBy('xp', 'desc').limit(LEAGUE_SIZE).get();
    LG.rows = snap.docs.map((d) => ({ ...safeRow(d.id, d.data()), xp: int(d.data().xp, 100000) }));
    LG.error = '';
    LG.at = Date.now();
  } catch (err) {
    console.warn('League load failed', err);
    LG.rows = null;
    LG.error = err && err.code === 'permission-denied'
      ? 'Leagues aren\'t switched on in Firebase yet (developer: publish the new rules from FIREBASE-SETUP.md).'
      : 'Could not reach the league. Check your connection and try again.';
  }
  LG.loading = false;
  renderLeague();
}

function renderLeague() {
  const box = $('#league');
  if (!box || box.hidden) return;
  ensureLeagueWeek();
  const L = state.league, t = LEAGUE_TIERS[L.tier], next = LEAGUE_TIERS[L.tier + 1];
  const head = `
    <div class="league-head" style="--tier:${t.color}">
      <span class="league-badge">${t.icon}</span>
      <div><div class="league-name">${t.name} League</div>
        <div class="league-sub">Your XP this week: <b>${L.xp}</b> · ends in ${daysLeftInWeek()} day${daysLeftInWeek() === 1 ? '' : 's'}</div></div>
      <button type="button" class="chip-btn lb-refresh" data-action="league-refresh" aria-label="Refresh league">↻</button>
    </div>
    <p class="hint">${next ? `Top ${LEAGUE_UP_RANK} with ${LEAGUE_UP_XP}+ XP move up to ${next.icon} ${next.name}.` : 'The highest league. Stay on top!'}
      ${L.tier > 0 ? `Under ${LEAGUE_DOWN_XP} XP moves down.` : ''} Top 3 win an Epic chest.</p>`;
  let body;
  if (!CLOUD.user) body = '<p class="hint">Sign in to join a league.</p>';
  else if (!lbOn()) body = '<p class="hint">Your hero is hidden from leaderboards (Settings → Game), so you won\'t appear here. You can still move up by earning 300+ XP in a week.</p>';
  else if (LG.error) body = `<p class="hint">${esc(LG.error)}</p>`;
  else if (!LG.rows) body = `<p class="hint">${LG.loading ? 'Gathering the competitors…' : ''}</p>`;
  else {
    const me = CLOUD.user.uid;
    const rows = LG.rows.slice();
    if (L.xp > 0 && !rows.some((r) => r.id === me)) rows.push({ ...safeRow(me, leagueCard()), xp: L.xp });
    rows.sort((a, b) => b.xp - a.xp);
    body = rows.length ? `<ol class="lb-list league-list">${rows.map((r, i) => {
      const mine = r.id === me, zone = next && i < LEAGUE_UP_RANK && r.xp >= LEAGUE_UP_XP ? 'up' : '';
      return `<li class="lb-row ${mine ? 'me' : ''} ${zone ? 'zone-up' : ''} ${isCreator(r.id) ? 'creator' : ''}">
        <span class="lb-rank">${i < 3 ? MEDALS[i] : '#' + (i + 1)}</span>
        <div class="lb-av">${avatarSVG(r.look, r.gear, { customBody: false, view: '10 -10 180 160' })}</div>
        <div class="lb-who"><b>${esc(mine ? r.name : displayName(r.name))}${creatorBadge(r.id)}${mine ? ' <span class="lb-you">YOU</span>' : ''}</b>
          <small>Lv ${r.level} · ${esc(r.cls)}${zone ? ' · ⬆ moving up' : ''}</small></div>
        <span class="lb-val">${r.xp} XP</span></li>`;
    }).join('')}</ol>` : '<p class="hint">Nobody has earned XP in this league yet this week. Finish a quest to take first place!</p>';
  }
  box.innerHTML = head + body;
}

/* ======================= 2. PARTY RAIDS ======================= */
const RAID_DMG = { trivial: 5, easy: 10, medium: 20, hard: 35, deadly: 50 };
const RAID_STEP_DMG = 25;            // a weekly-boss attack also hits the raid boss
const RAID_HP_PER_MEMBER = 300;
const PARTY_MAX = 6;
const RAID = { doc: null, unsub: null, code: null, lastAt: 0, timer: 0, lastSent: '', error: '' };
const partyDoc = (code) => CLOUD.db.collection('parties').doc(code);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');

// This week's raid boss: decided by the party code + week, the same on every phone
function raidBoss(code, week = weekKey()) { return RAID_BOSSES[hashStr(code + week) % RAID_BOSSES.length]; } // boss-art.js

function safeMember(id, m) {
  m = m && typeof m === 'object' ? m : {};
  return { id, name: typeof m.name === 'string' && m.name.trim() ? m.name.slice(0, 20) : 'Unknown Crawler',
    race: RACES[m.race] ? m.race : 'human', cls: CLASSES.includes(m.cls) || (m.cls === 'Creator' && isCreator(id)) ? m.cls : '',
    level: Math.max(1, int(m.level, 500)), dmg: m.week === weekKey() ? int(m.dmg, 100000) : 0,
    focus: Number.isFinite(m.focus) && m.focus > Date.now() && m.focus < Date.now() + 3 * 3600e3 ? m.focus : 0 };
}
// Body doubling: when your Focus Expedition or quest timer ends (0 = not focusing)
function myFocusEnd() {
  const ends = [state.focus && state.focus.end, state.qtimer && state.qtimer.end].filter((t) => t > Date.now());
  return ends.length ? Math.max(...ends) : 0;
}
function raidState() {
  const d = RAID.doc;
  if (!d) return null;
  const members = Object.entries(d.members || {}).slice(0, PARTY_MAX).map(([id, m]) => safeMember(id, m));
  const hp = RAID_HP_PER_MEMBER * Math.max(1, members.length);
  const dmg = members.reduce((s, m) => s + m.dmg, 0);
  return { name: typeof d.name === 'string' ? d.name.slice(0, 24) : 'Party', members, hp, dmg, left: Math.max(0, hp - dmg), boss: raidBoss(RAID.code) };
}

function myMember() {
  const h = state.hero;
  const m = { name: h.name.slice(0, 20), race: state.avatar.race, cls: h.cls, level: h.level,
    dmg: Math.min(100000, Math.floor(state.raid.dmg)), week: state.raid.week };
  if (!RAID.noFocus) m.focus = Math.floor(myFocusEnd()); // older Firestore rules don't allow it: see publishRaid
  return m;
}

// Quest done (or undone): your share of damage
function raidAddDmg(n) {
  if (!state.raid.code) return 0;
  const wk = weekKey();
  if (state.raid.week !== wk) { state.raid.week = wk; state.raid.dmg = 0; }
  state.raid.dmg = Math.max(0, state.raid.dmg + n);
  scheduleRaidPublish();
  return n;
}
function raidDamageFor(q, crit) { return (RAID_DMG[q.difficulty] || 10) * (crit ? 2 : 1); }

function scheduleRaidPublish() {
  clearTimeout(RAID.timer);
  RAID.timer = setTimeout(publishRaid, Math.max(1500, RAID.lastAt + 8000 - Date.now()));
}
async function publishRaid() {
  if (!socialOn() || !state.raid.code || !RAID.doc) return;
  if (state.raid.week !== weekKey()) { state.raid.week = weekKey(); state.raid.dmg = 0; }
  const m = myMember();
  const key = JSON.stringify(m);
  if (key === RAID.lastSent) return;
  RAID.lastAt = Date.now();
  try {
    await partyDoc(state.raid.code).update({ [`members.${CLOUD.user.uid}`]: { ...m, at: serverTime() } });
    RAID.lastSent = key;
    RAID.focusFails = 0;
  } catch (err) {
    // Firestore rules from before body doubling reject the "focus" field. One refusal can just be
    // "too soon after the last update", so only after two in a row do we stop sending it.
    if (!RAID.noFocus && 'focus' in m && /permission/i.test(String(err && (err.code || err.message)))) {
      RAID.focusFails = (RAID.focusFails || 0) + 1;
      if (RAID.focusFails >= 2) RAID.noFocus = true;
      scheduleRaidPublish();
      return;
    }
    console.warn('Raid update failed', err);
  }
}

function watchParty() {
  if (RAID.unsub) { RAID.unsub(); RAID.unsub = null; }
  RAID.doc = null; RAID.code = null; RAID.lastSent = '';
  const code = state.raid.code;
  if (!socialOn() || !code) { renderRaid(); return; }
  RAID.code = code;
  RAID.unsub = partyDoc(code).onSnapshot((snap) => {
    if (!snap.exists || !(snap.data().members || {})[CLOUD.user.uid]) {
      // the party was disbanded, or the leader removed us
      const removed = snap.exists && (snap.data().banned || []).includes(CLOUD.user.uid);
      if (RAID.code === code) {
        state.raid.code = null; save();
        toast(removed ? 'The party leader removed you from the party.' : 'Your party has disbanded.');
        watchParty();
      }
      return;
    }
    RAID.doc = snap.data();
    claimLeaderIfNeeded(code);
    RAID.error = '';
    if (state.raid.week !== weekKey()) { state.raid.week = weekKey(); state.raid.dmg = 0; }
    // our own entry is behind (another device of ours sent more)? keep the higher
    const mine = safeMember(CLOUD.user.uid, RAID.doc.members[CLOUD.user.uid]);
    if (mine.dmg > state.raid.dmg) state.raid.dmg = mine.dmg;
    scheduleRaidPublish();
    checkRaidWin();
    renderRaid();
  }, (err) => {
    console.warn('Party watch failed', err);
    RAID.error = err && err.code === 'permission-denied'
      ? 'Raids aren\'t switched on in Firebase yet (developer: publish the new rules from FIREBASE-SETUP.md).'
      : 'Lost touch with your party. Pull down or reopen the Boss tab to retry.';
    renderRaid();
  });
}

function checkRaidWin() {
  const r = raidState();
  if (!r || r.left > 0) return;
  const wk = weekKey();
  if (state.raid.claimed === wk) return;
  if (state.raid.dmg <= 0) return; // only heroes who landed a hit get loot
  state.raid.claimed = wk;
  state.counters.raidsWon = (state.counters.raidsWon || 0) + 1;
  const gold = Math.round(100 * goldMult());
  state.chests.push({ id: uid(), rarity: 'epic', at: Date.now() });
  grantRewards({ xp: 150, gold });
  queuePopup({ kind: 'boss', tier: 'boss', banner: 'RAID BOSS DEFEATED!', iconHtml: raidArtSVG(r.boss.key, 2),
    name: r.boss.name, desc: `${r.name} brought it down together. You dealt ${state.raid.dmg} damage.`,
    quip: 'Teamwork makes the dream work. Also the screaming.', reward: `+150 XP · +${gold} 🪙 · Epic chest`, button: 'Victory!' });
  checkAchievements();
  save(); render();
}

async function createParty() {
  if (!socialOn()) return toast('Sign in to start a party.');
  const name = (prompt('Name your party:', `${state.hero.name}'s Party`) || '').trim().slice(0, 24);
  if (!name) return;
  if (name.length < 2) return toast('Party names need at least 2 characters.');
  if (typeof isRudeName === 'function' && isRudeName(name)) return toast("That name isn't allowed in the dungeon.");
  state.raid.week = weekKey(); state.raid.dmg = 0;
  for (let tries = 0; tries < 4; tries++) {
    const code = newCode();
    try {
      // create only if the code is free (the rules refuse to overwrite another party)
      await CLOUD.db.runTransaction(async (tx) => {
        const ref = partyDoc(code);
        if ((await tx.get(ref)).exists) throw new Error('taken');
        tx.set(ref, { name, createdAt: serverTime(), leader: CLOUD.user.uid, banned: [],
          members: { [CLOUD.user.uid]: { ...myMember(), at: serverTime() } } });
      });
      state.raid.code = code;
      save();
      toast(`🎉 Party created! Share the code ${code} with up to ${PARTY_MAX - 1} friends.`);
      watchParty();
      return;
    } catch (err) {
      if (err.message === 'taken') continue;
      console.warn('Create party failed', err);
      return toast(err.code === 'permission-denied' ? 'Raids aren\'t switched on in Firebase yet.' : 'Could not create the party. Check your connection.');
    }
  }
  toast('Could not find a free party code. Try again.');
}

async function joinParty() {
  if (!socialOn()) return toast('Sign in to join a party.');
  const code = ($('#raid-code').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z2-9]{6}$/.test(code)) return toast('Party codes are 6 letters and numbers.');
  try {
    const snap = await partyDoc(code).get();
    if (!snap.exists) return toast('No party with that code. Check it and try again.');
    const members = snap.data().members || {};
    if (!members[CLOUD.user.uid] && (snap.data().banned || []).includes(CLOUD.user.uid)) return toast("You were removed from that party, so you can't rejoin it.");
    if (!members[CLOUD.user.uid] && Object.keys(members).length >= PARTY_MAX) return toast(`That party is full (${PARTY_MAX} heroes).`);
    if (!members[CLOUD.user.uid]) { state.raid.week = weekKey(); state.raid.dmg = 0; } // a new party: fresh damage count
    else if (state.raid.week !== weekKey()) { state.raid.week = weekKey(); state.raid.dmg = 0; }
    await partyDoc(code).update({ [`members.${CLOUD.user.uid}`]: { ...myMember(), at: serverTime() } });
    state.raid.code = code;
    save();
    toast(`⚔️ You joined ${String(snap.data().name || 'the party').slice(0, 24)}!`);
    checkAchievements();
    watchParty();
  } catch (err) {
    console.warn('Join party failed', err);
    toast(err.code === 'permission-denied' ? 'Could not join (the party may be full).' : 'Could not join. Check your connection.');
  }
}

async function leaveParty() {
  const code = state.raid.code;
  if (!code || !confirm('Leave your party? Your damage this week stays with them.')) return;
  const r = raidState();
  if (RAID.unsub) { RAID.unsub(); RAID.unsub = null; } // stop listening first (no "disbanded" message)
  RAID.code = null;
  try {
    const ref = partyDoc(code);
    if (r && r.members.length <= 1) await ref.delete(); // last one out turns off the lights
    else await ref.update({ [`members.${CLOUD.user.uid}`]: firebase.firestore.FieldValue.delete() });
  } catch (err) { console.warn('Leave party failed', err); }
  state.raid.code = null;
  save();
  watchParty();
  toast('You left the party.');
}

/* ---------- Party leader: remove members, disband ----------
   The hero who starts a party leads it. If the leader leaves (or the party is from
   before leaders existed), the member with the lowest id takes over, so only one phone tries. */
const partyLeader = () => {
  const d = RAID.doc;
  return d && typeof d.leader === 'string' && d.members && d.members[d.leader] ? d.leader : null;
};
const iLead = () => !!CLOUD.user && partyLeader() === CLOUD.user.uid;
function claimLeaderIfNeeded(code) {
  const d = RAID.doc;
  if (!d || partyLeader() || RAID.claiming) return;
  const next = Object.keys(d.members || {}).sort()[0];
  if (next !== CLOUD.user.uid) return;
  RAID.claiming = true;
  partyDoc(code).update({ leader: CLOUD.user.uid }).catch((err) => console.warn('Leader claim failed', err))
    .finally(() => { RAID.claiming = false; });
}

async function removeMember(uid) {
  const r = raidState();
  const m = r && r.members.find((x) => x.id === uid);
  if (!m || !iLead() || uid === CLOUD.user.uid) return;
  if (!confirm(`Remove ${displayName(m.name)} from the party? They won't be able to rejoin with the code.`)) return;
  try {
    await partyDoc(RAID.code).update({
      [`members.${uid}`]: firebase.firestore.FieldValue.delete(),
      banned: firebase.firestore.FieldValue.arrayUnion(uid),
    });
    toast(`${displayName(m.name)} was removed from the party.`);
  } catch (err) {
    console.warn('Remove member failed', err);
    toast(err.code === 'permission-denied' ? 'Only the party leader can remove heroes.' : "Couldn't remove them. Check your connection.");
  }
}

async function disbandParty() {
  const code = state.raid.code;
  if (!code || !iLead()) return;
  if (!confirm('Disband the party for everyone? This week\'s raid progress is lost and the code stops working.')) return;
  if (RAID.unsub) { RAID.unsub(); RAID.unsub = null; }
  RAID.code = null;
  try { await partyDoc(code).delete(); }
  catch (err) {
    console.warn('Disband failed', err);
    toast(err.code === 'permission-denied' ? 'Only the party leader can disband the party.' : "Couldn't disband. Check your connection.");
    watchParty();
    return;
  }
  state.raid.code = null;
  save();
  watchParty();
  toast('🏳️ Party disbanded.');
}

async function shareParty() {
  const code = state.raid.code;
  if (!code) return;
  const text = `Join my TaskCrawler party! Code: ${code}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(code); toast('📋 Party code copied.'); }
  } catch (err) { /* cancelled */ }
}

function renderRaid() {
  const box = $('#raid');
  if (!box) return;
  if (!CLOUD.user) { box.innerHTML = '<p class="hint">Sign in to raid with friends.</p>'; return; }
  if (!state.raid.code) {
    box.innerHTML = `
      <p class="raid-pitch">Team up with up to ${PARTY_MAX - 1} friends. Every week your party faces an <b>elite raid boss</b> with shared HP, and everyone's quests chip away at it. Bring it down for an <b>Epic chest</b>.</p>
      <button type="button" class="btn btn-gold raid-btn" data-action="raid-create">⚔️ Start a party</button>
      <div class="raid-join"><input id="raid-code" type="text" maxlength="6" placeholder="Party code" autocomplete="off" autocapitalize="characters" spellcheck="false">
        <button type="button" class="btn" data-action="raid-join">Join</button></div>`;
    return;
  }
  const r = raidState();
  if (!r) { box.innerHTML = `<p class="hint">${RAID.error ? esc(RAID.error) : 'Finding your party…'}</p>`; return; }
  const pct = Math.max(0, (r.left / r.hp) * 100);
  const stage = pct <= 0 ? 2 : pct < 34 ? 2 : pct < 67 ? 1 : 0;
  const top = r.members.slice().sort((a, b) => b.dmg - a.dmg);
  const maxDmg = Math.max(1, top[0]?.dmg || 0);
  box.innerHTML = `
    <div class="raid-top">
      <div><div class="raid-party">${esc(displayName(r.name))}</div><div class="raid-sub">${r.members.length}/${PARTY_MAX} heroes · ${daysLeftInWeek()} day${daysLeftInWeek() === 1 ? '' : 's'} left</div></div>
      <button type="button" class="raid-code" data-action="raid-share" aria-label="Share party code ${RAID.code}">${RAID.code} <span>📤</span></button>
    </div>
    <div class="raid-boss ${r.left <= 0 ? 'slain' : ''}">
      <div class="raid-art">${raidArtSVG(r.boss.key, stage)}</div>
      <div class="raid-boss-name">${esc(r.boss.name)}</div>
      <div class="raid-boss-line">${esc(r.boss.line)}</div>
      <div class="hp-bar raid-hp"><div class="hp-fill" style="width:${pct}%"></div></div>
      <div class="raid-hp-text">${r.left <= 0 ? (state.raid.claimed === weekKey() ? '💀 Slain! Loot claimed.' : '💀 Slain! Land a hit this week to claim loot.') : `${r.left} / ${r.hp} HP`}</div>
    </div>
    <ul class="raid-members">${top.map((m) => `
      <li class="${m.id === CLOUD.user.uid ? 'me' : ''}"><span class="rm-name">${m.id === partyLeader() ? '<span class="rm-crown" title="Party leader">👑</span>' : ''}${esc(m.id === CLOUD.user.uid ? m.name : displayName(m.name))}${creatorBadge(m.id)}</span>
        ${m.id !== CLOUD.user.uid ? `<span class="rm-acts">
          <button type="button" class="icon-btn rm-act" data-action="report-open" data-id="${esc(m.id)}" data-name="${esc(m.name)}" data-ctx="party" aria-label="Report ${esc(m.name)}">⚑</button>
          ${iLead() ? `<button type="button" class="icon-btn rm-act" data-action="raid-kick" data-id="${esc(m.id)}" aria-label="Remove ${esc(m.name)} from the party">✕</button>` : ''}</span>` : ''}
        <span class="rm-cls">Lv ${m.level} ${esc(m.cls)}${m.focus ? ` · <span class="rm-focus">🕯️ focusing, ${Math.max(1, Math.round((m.focus - Date.now()) / 6e4))}m left</span>` : ''}</span>
        <span class="rm-bar"><span style="width:${(m.dmg / maxDmg) * 100}%"></span></span><b class="rm-dmg">${m.dmg}</b></li>`).join('')}</ul>
    ${(() => {
      const others = r.members.filter((m) => m.focus && m.id !== CLOUD.user.uid);
      return others.length ? `<div class="body-double">👥 ${others.map((m) => esc(displayName(m.name))).join(', ')} ${others.length === 1 ? 'is' : 'are'} focusing right now.
        ${myFocusEnd() ? '<b>You\'re focusing together.</b>' : '<button type="button" class="chip-btn" data-action="focus-join">🕯️ Focus with them</button>'}</div>` : '';
    })()}
    <p class="hint">Quests hit the raid boss too: Trivial 5 · Easy 10 · Medium 20 · Hard 35 · Deadly 50 (crits double). Each weekly-boss attack adds ${RAID_STEP_DMG}.</p>
    ${RAID.error ? `<p class="hint">${esc(RAID.error)}</p>` : ''}
    <p class="hint">${iLead() ? '👑 You lead this party: tap ✕ to remove a hero, ⚑ to report one.' : '⚑ Report a hero who is being rude or cheating.'}</p>
    <div class="raid-foot">
      <button type="button" class="btn raid-leave" data-action="raid-leave">Leave party</button>
      ${iLead() ? '<button type="button" class="btn raid-disband" data-action="raid-disband">🏳️ Disband party</button>' : ''}
    </div>`;
}

/* ---------- Wiring ---------- */
function onSocialSignIn() {
  ensureLeagueWeek();
  settleLeague();
  publishLeague();
  watchParty();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  const a = t.dataset.action;
  if (a === 'league-refresh') loadLeague(true);
  else if (a === 'raid-create') createParty();
  else if (a === 'raid-join') joinParty();
  else if (a === 'raid-leave') leaveParty();
  else if (a === 'focus-join') { openFocusScreen(); toast('🕯️ Pick a length. Your party will see you working alongside them.'); }
  else if (a === 'raid-share') shareParty();
  else if (a === 'raid-kick') removeMember(t.dataset.id);
  else if (a === 'raid-disband') disbandParty();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'raid-code') joinParty(); });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !socialOn()) return;
  ensureLeagueWeek();
  settleLeague();
  renderRaid();
});

ensureLeagueWeek();
renderRaid();
