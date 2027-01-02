/* ==========================================================
   play.js: extra "game feel" for completing quests
   ----------------------------------------------------------
   1. LOOT CHESTS: quests can drop a chest (Common to Legendary).
      Tap it three times to crack it open for gold, and sometimes
      a piece of gear you don't own yet.
   2. COMBO METER: finish quests within 10 minutes of each other
      for bonus XP (+10% per step, up to +50%).
   3. SWIPE TO STRIKE: swipe a quest card to the right to slash
      it (the same as ticking its box).

   app.js calls dropChest(), comboStep() and renderChestTray().
   ========================================================== */

/* ---------- 1. Loot chests ---------- */
const CHEST_TIERS = {
  common:    { label: 'Common',    color: '#c9a36a', glow: '#ffe0a8', gold: [10, 20],   itemChance: 0.10, items: ['common', 'uncommon'], popTier: 'bronze' },
  rare:      { label: 'Rare',      color: '#42a5f5', glow: '#a8dcff', gold: [30, 60],   itemChance: 0.25, items: ['rare'],               popTier: 'rare' },
  epic:      { label: 'Epic',      color: '#b57bff', glow: '#e3cfff', gold: [80, 150],  itemChance: 0.40, items: ['epic'],               popTier: 'legendary' },
  legendary: { label: 'Legendary', color: '#ff9f43', glow: '#fff0b3', gold: [200, 400], itemChance: 0.60, items: ['legendary'],          popTier: 'mythic' },
};
const CHEST_ORDER = ['common', 'rare', 'epic', 'legendary'];
// Chance a quest drops a chest, by difficulty. A Nat 20 always drops one (one rarity higher).
const CHEST_DROP = { trivial: 0.10, easy: 0.20, medium: 0.30, hard: 0.45, deadly: 0.65 };

const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

function rollChestRarity() {
  const r = Math.random();
  return r < 0.03 ? 'legendary' : r < 0.13 ? 'epic' : r < 0.40 ? 'rare' : 'common';
}

// Called by completeQuest(). Returns the new chest, or null.
// bonus: extra drop chance (gear + Finesse skill); force: Hunter's Mark
function dropChest(q, roll, { bonus = 0, force = false } = {}) {
  if (!force && roll !== 20 && Math.random() >= (CHEST_DROP[q.difficulty] || 0.2) + bonus) return null;
  let rarity = rollChestRarity();
  if (roll === 20) rarity = CHEST_ORDER[Math.min(CHEST_ORDER.length - 1, CHEST_ORDER.indexOf(rarity) + 1)];
  const chest = { id: uid(), rarity, at: Date.now() };
  state.chests.push(chest);
  return chest;
}

// The chest picture (SVG), colored by rarity
function chestSVG(rarity, open = false) {
  const t = CHEST_TIERS[rarity] || CHEST_TIERS.common;
  const lid = open
    ? `<g class="chest-lid open"><path d="M18 40 Q50 8 82 40 L82 46 L18 46Z" fill="${t.color}" stroke="#2a1a0a" stroke-width="3"/></g>`
    : `<g class="chest-lid"><path d="M14 44 Q50 14 86 44 L86 52 L14 52Z" fill="${t.color}" stroke="#2a1a0a" stroke-width="3"/>
         <path d="M14 48 L86 48" stroke="#2a1a0a" stroke-width="2" opacity=".5"/>
         <rect x="44" y="38" width="12" height="16" rx="2" fill="#f2c14e" stroke="#2a1a0a" stroke-width="2.5"/></g>`;
  return `<svg class="chest-svg" viewBox="0 0 100 100" aria-hidden="true">
    <ellipse cx="50" cy="92" rx="38" ry="5" fill="#000" opacity=".35"/>
    ${open ? `<ellipse cx="50" cy="50" rx="30" ry="9" fill="${t.glow}" opacity=".9"/>` : ''}
    <rect x="14" y="50" width="72" height="38" rx="5" fill="${t.color}" stroke="#2a1a0a" stroke-width="3"/>
    <rect x="14" y="50" width="72" height="10" fill="#0003"/>
    <rect x="22" y="50" width="8" height="38" fill="#f2c14e" stroke="#2a1a0a" stroke-width="2"/>
    <rect x="70" y="50" width="8" height="38" fill="#f2c14e" stroke="#2a1a0a" stroke-width="2"/>
    <rect x="42" y="56" width="16" height="14" rx="3" fill="#f2c14e" stroke="#2a1a0a" stroke-width="2.5"/>
    <circle cx="50" cy="63" r="2.5" fill="#2a1a0a"/>
    ${lid}
  </svg>`;
}

// The "🎁 3 chests" button at the top of the Quests tab
function renderChestTray() {
  const tray = $('#chest-tray');
  if (!tray) return;
  const n = state.chests.length;
  tray.hidden = n === 0;
  if (!n) return;
  const best = state.chests.reduce((a, c) => (CHEST_ORDER.indexOf(c.rarity) > CHEST_ORDER.indexOf(a) ? c.rarity : a), 'common');
  tray.style.setProperty('--chest', CHEST_TIERS[best].color);
  tray.innerHTML = `<span class="chest-tray-icon">${chestSVG(best)}</span>
    <span class="chest-tray-text"><b>${n === 1 ? `${CHEST_TIERS[state.chests[0].rarity].label} chest` : `${n} chests`}</b> waiting</span>
    <span class="chest-tray-go">Open ›</span>`;
}

/* The opening screen: tap three times (shake, crack, burst) */
let chestOpening = null; // { chest, taps, done }

function openChestScreen() {
  const chest = state.chests[0];
  if (!chest) return;
  chestOpening = { chest, taps: 0, done: false };
  const t = CHEST_TIERS[chest.rarity];
  const el = $('#chest-screen');
  el.style.setProperty('--chest', t.color);
  el.style.setProperty('--chest-glow', t.glow);
  el.dataset.rarity = chest.rarity;
  $('#chest-title').textContent = `${t.label} Chest`;
  $('#chest-hint').textContent = 'Tap the chest to open it';
  $('#chest-box').className = 'chest-box';
  $('#chest-box').innerHTML = chestSVG(chest.rarity);
  $('#chest-reward').hidden = true;
  $('#chest-actions').hidden = true;
  el.hidden = false;
}

function tapChest() {
  const o = chestOpening;
  if (!o || o.done) return;
  o.taps += 1;
  const box = $('#chest-box');
  const r = box.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const t = CHEST_TIERS[o.chest.rarity];
  if (o.taps < 3) {
    box.className = `chest-box shake${o.taps}`;
    void box.offsetWidth;
    playChestSound(o.taps);
    navigator.vibrate?.(o.taps * 25);
    burst(cx, cy, { count: 8 * o.taps, colors: [t.color, t.glow], power: 3 + o.taps * 2 });
    $('#chest-hint').textContent = o.taps === 1 ? 'It rattles… tap again!' : 'Something glows inside… one more!';
    return;
  }
  o.done = true;
  const loot = claimChest(o.chest);
  box.className = 'chest-box opened';
  box.innerHTML = chestSVG(o.chest.rarity, true);
  playChestSound(3);
  navigator.vibrate?.([40, 50, 120]);
  burst(cx, cy, { count: 90, colors: [t.color, t.glow, '#f2c14e', '#fff'], power: 12 });
  setTimeout(() => burst(cx, cy - 40, { count: 40, colors: [t.glow, '#fff'], power: 8 }), 200);

  const item = loot.item;
  $('#chest-hint').textContent = '';
  $('#chest-reward').innerHTML = `
    <div class="chest-gold">+${loot.gold} 🪙</div>
    ${item ? `<div class="chest-item" style="--rarity:${RARITY[item.rarity].color}">
        <div class="chest-item-art">${avatarSVG(state.avatar, { ...EMPTY_EQUIP, [item.slot]: item.id }, { view: '-22 -14 244 250', customBody: false })}</div>
        <div><div class="chest-item-rar">${RARITY[item.rarity].label} ${SLOTS[item.slot].label}</div>
        <div class="chest-item-name">${esc(item.name)}</div>
        <div class="chest-item-note">Added to your gear. Equip it on the Hero tab.</div></div>
      </div>` : ''}`;
  $('#chest-reward').hidden = false;
  const left = state.chests.length;
  $('#chest-next').hidden = left === 0;
  $('#chest-next').textContent = `Open next (${left})`;
  $('#chest-actions').hidden = false;
}

// Pay out a chest: gold, and maybe a piece of gear you don't own yet
function claimChest(chest) {
  const t = CHEST_TIERS[chest.rarity];
  state.chests = state.chests.filter((c) => c.id !== chest.id);
  const gold = randInt(t.gold[0], t.gold[1]);
  state.hero.gold += gold;
  let item = null;
  if (Math.random() < t.itemChance) {
    const pool = ITEMS.filter((i) => t.items.includes(i.rarity) && !i.bossOnly && !i.season && !state.inventory.includes(i.id));
    if (pool.length) {
      item = pool[Math.floor(Math.random() * pool.length)];
      state.inventory.push(item.id);
    }
  }
  const c = state.counters;
  c.chestsOpened += 1;
  if (chest.rarity === 'legendary') c.legendaryChests += 1;
  checkAchievements();
  save(); render();
  return { gold, item };
}

function closeChestScreen() {
  $('#chest-screen').hidden = true;
  chestOpening = null;
  bumpChip('#hud-gold');
}

/* ---------- 2. Combo meter ---------- */
const COMBO_WINDOW = 10 * 60 * 1000; // 10 minutes between quests keeps the combo going
const comboWindow = () => COMBO_WINDOW + (typeof bonuses === 'function' ? bonuses().comboMin : 0) * 60000; // + back-slot gear
const comboBonus = (n) => Math.min(0.5, (n - 1) * 0.1); // x2 = +10% ... x6+ = +50%

// Called by completeQuest(). Returns the new combo count.
function comboStep() {
  const c = state.combo, now = Date.now();
  c.n = c.last && now - c.last <= comboWindow() ? c.n + 1 : 1;
  c.last = now;
  state.counters.bestCombo = Math.max(state.counters.bestCombo, c.n);
  return c.n;
}

let comboTimer = null;
function renderCombo(pop = false) {
  const el = $('#combo');
  if (!el) return;
  const c = state.combo;
  const left = c.last + comboWindow() - Date.now();
  clearTimeout(comboTimer);
  if (c.n < 2 || left <= 0) { el.hidden = true; return; }
  el.hidden = false;
  $('#combo-n').textContent = `×${c.n}`;
  $('#combo-bonus').textContent = `+${Math.round(comboBonus(c.n) * 100)}% XP`;
  const bar = $('#combo-bar');
  bar.style.animation = 'none'; void bar.offsetWidth;
  bar.style.animation = `combo-drain ${left}ms linear forwards`;
  bar.style.setProperty('--start', `${(left / comboWindow()) * 100}%`);
  if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  comboTimer = setTimeout(() => { el.hidden = true; }, left);
}

/* ---------- Sounds ---------- */
function playComboSound(n) {
  if (!state.settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + 0.02;
    const base = 440 * Math.pow(2, Math.min(n, 8) / 12 * 2); // higher with every step
    tone(audioCtx, { freq: base, start: t0, len: 0.08, type: 'square', vol: 0.06 });
    tone(audioCtx, { freq: base * 1.5, start: t0 + 0.07, len: 0.12, type: 'square', vol: 0.06 });
  } catch (err) { /* no audio */ }
}

function playChestSound(step) {
  if (!state.settings.sound) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime + 0.02;
    if (step < 3) { // wooden thunk
      tone(audioCtx, { freq: 140 + step * 30, start: t0, len: 0.12, type: 'triangle', vol: 0.12, slideTo: 90 });
      return;
    }
    // burst open: bright rising sparkle
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(audioCtx, { freq: f, start: t0 + i * 0.06, len: 0.18, type: 'triangle', vol: 0.06 }));
    tone(audioCtx, { freq: 2093, start: t0 + 0.32, len: 0.5, type: 'sine', vol: 0.04, vibrato: 10 });
  } catch (err) { /* no audio */ }
}

/* ---------- 3. Swipe to strike ---------- */
(() => {
  let s = null, swallowClick = false;
  document.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('#quest-list .card.quest');
    if (!card || card.classList.contains('completing') || e.target.closest('button')) return;
    s = { card, x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, active: false };
  });
  document.addEventListener('pointermove', (e) => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.active) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { s = null; return; } // scrolling
      if (dx < 14 || dx < Math.abs(dy) * 1.3) return;
      s.active = true;
      s.card.classList.add('swiping');
      try { s.card.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    s.dx = Math.max(0, dx);
    const p = Math.min(1, s.dx / (s.card.offsetWidth * 0.4));
    s.card.style.transform = `translateX(${Math.round(s.dx * 0.55)}px)`;
    s.card.style.setProperty('--swipe', p.toFixed(2));
    s.card.classList.toggle('swipe-ready', p >= 1);
  });
  const end = (e) => {
    if (!s || e.pointerId !== s.id) return;
    const { card, dx, active } = s;
    s = null;
    if (!active) return;
    swallowClick = true;
    card.classList.remove('swiping', 'swipe-ready');
    card.style.transform = '';
    card.style.removeProperty('--swipe');
    if (dx >= card.offsetWidth * 0.4) strikeCard(card);
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener('click', (e) => {
    if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); }
  }, true);
})();

function strikeCard(card) {
  const check = card.querySelector('.check');
  if (!check) return;
  const slash = document.createElement('div');
  slash.className = 'strike-slash';
  card.appendChild(slash);
  card.classList.add('struck');
  playSound('swing');
  navigator.vibrate?.(35);
  setTimeout(() => completeQuest(card.dataset.id, card, check), 180);
}

/* ---------- Support: tip jar ---------- */
const TIP_URL = 'https://ko-fi.com/jono43410';
function openTip() {
  if (typeof STORE_BUILD !== 'undefined' && STORE_BUILD) return; // store builds have no outside payments (updater.js)
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) window.location.href = TIP_URL; // the app hands outside links to the phone's browser
  else window.open(TIP_URL, '_blank', 'noopener');
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-action="tip"]')) openTip(); });
// The privacy policy lives on the website (the stores link to the same page)
const PRIVACY_URL = 'https://dungeon-quest-log.netlify.app/privacy.html';
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-action="privacy"]')) return;
  const cap = window.Capacitor;
  if (cap && cap.isNativePlatform && cap.isNativePlatform()) window.location.href = PRIVACY_URL; // opens in the phone's browser
  else window.open(PRIVACY_URL, '_blank', 'noopener');
});

/* ---------- Wiring ---------- */
document.addEventListener('click', (e) => {
  if (e.target.closest('#chest-tray')) openChestScreen();
  else if (e.target.closest('#chest-box')) tapChest();
  else if (e.target.closest('#chest-next')) openChestScreen();
  else if (e.target.closest('#chest-done')) closeChestScreen();
});
document.addEventListener('keydown', (e) => {
  if ($('#chest-screen').hidden) return;
  if (e.key === 'Escape' && chestOpening?.done) closeChestScreen();
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === $('#chest-box')) { e.preventDefault(); tapChest(); }
});
renderChestTray();
renderCombo();
