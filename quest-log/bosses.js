'use strict';
/* ==========================================================
   WEEKLY BOSS BATTLES
   Each week (Monday to Sunday) you can summon ONE boss. The boss
   is your big goal for the week, split into "attacks" (steps).
     - Every step you check off deals 100 damage.
     - Boss HP = number of steps x 100, so the HP bar is literally
       your progress bar.
     - Defeat it before Sunday at midnight for big loot.
     - If the week ends first, the boss ESCAPES.
   This file uses helpers from app.js (state, save, render, toast…).
   That works because those functions are looked up when they're
   CALLED, which is after every script has loaded.
   ========================================================== */

const BOSSES = [
  { key: 'wyrm', name: 'The Procrastination Wyrm', icon: '🐉', color: '#7cb342',
    epithet: 'Devourer of Free Afternoons',
    start: 'Why do it today when Future You could suffer instead?',
    defeat: 'I was going to stop you... later...' },
  { key: 'hydra', name: 'The Inbox Hydra', icon: '🐙', color: '#26a69a',
    epithet: 'Answer one, two more appear',
    start: 'Per my last email, you are DOOMED.',
    defeat: 'Unsubscribe... me... from... existence...' },
  { key: 'golem', name: 'The Couch Golem', icon: '🗿', color: '#8d6e63',
    epithet: 'Comfortable. Immovable. Lethal.',
    start: 'Sit down. Just for five minutes. Forever.',
    defeat: 'You... actually... got up...?' },
  { key: 'lich', name: 'The Doomscroll Lich', icon: '💀', color: '#7e57c2',
    epithet: 'Just one more post, mortal',
    start: 'One more video. Then another. Then eternity.',
    defeat: 'My feed... is... empty...' },
  { key: 'clutter', name: 'Lord Clutterbeast', icon: '👹', color: '#e53935',
    epithet: 'Hoarder of Unfolded Laundry',
    start: 'Every chair is MY chair. Every surface, MY throne.',
    defeat: 'My beautiful... piles...' },
  { key: 'baron', name: 'Baron Von Deadline', icon: '🧛', color: '#c62828',
    epithet: 'Time is on his side. Literally.',
    start: 'Tick. Tock. I feast on Sunday nights.',
    defeat: 'Impossible... you finished... EARLY?' },
  { key: 'blob', name: 'The Gelatinous Backlog', icon: '🦠', color: '#43a047',
    epithet: 'It absorbs everything you ignore',
    start: 'Blorp. (Translation: you will never catch up.)',
    defeat: 'Blorp... (Translation: well played.)' },
  { key: 'eye', name: 'The All-Seeing To-Do', icon: '👁️', color: '#f9a825',
    epithet: 'It knows what you did not do',
    start: 'I have seen your list. It is VERY long.',
    defeat: 'I can no longer see... any tasks...' },
];
const BOSS_HURT = [
  'Ow! That actually stung.',
  'A lucky hit. It will not happen again.',
  'Is that all you have— OW.',
  'You will pay for that. With interest.',
  'Fine. FINE. That one was good.',
];
const BOSS_LOW = [
  'Wait, wait, let us talk about this...',
  'I may have... underestimated you.',
  'Okay, you made your point. Please stop.',
  'I have a family! (I do not. But still.)',
];

const bossDef = (key) => BOSSES.find((b) => b.key === key) || BOSSES[0];

// ----- Week math: weeks run Monday 00:00 to Sunday 23:59:59
function weekStart(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // getDay(): Sun=0, Mon=1…
  return x;
}
function weekEnd(d = new Date()) {
  const x = weekStart(d);
  x.setDate(x.getDate() + 7);
  return new Date(x.getTime() - 1);
}
const weekKey = (d = new Date()) => dayKey(weekStart(d));

// Chance (0..1) that a defeated boss drops ONE Boss Relic you don't own yet
const BOSS_DROP_CHANCE = 0.25;
const relicsLeft = () => ITEMS.filter((i) => i.bossOnly && !state.inventory.includes(i.id)).length;
function rollBossDrop() {
  const pool = ITEMS.filter((i) => i.bossOnly && !state.inventory.includes(i.id));
  if (!pool.length || Math.random() >= BOSS_DROP_CHANCE) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

const bossRewards = (b) => ({ xp: 100 + 40 * b.steps.length, gold: 50 + 20 * b.steps.length });
const bossHpPct = (b) => {
  const total = b.steps.length;
  return total ? (b.steps.filter((s) => !s.done).length / total) * 100 : 0;
};

// Called on startup and when the app reopens: has the week rolled over?
function checkBossWeek() {
  const b = state.boss;
  if (!b || b.week === weekKey()) return false;
  if (b.status === 'active') {
    const def = bossDef(b.key);
    const stage = bossStage(bossHpPct(b));
    state.bossHistory.unshift({ key: b.key, title: b.title, week: b.week, status: 'escaped', at: Date.now() });
    playCinematic('flee', b.key, stage); // popups wait until the scene ends
    queuePopup({
      kind: 'boss', tier: 'boss', banner: 'BOSS ESCAPED', icon: def.icon, iconHtml: bossArtSVG(b.key, stage),
      name: def.name, desc: `Objective failed: ${b.title}`,
      quip: `The boss slipped away when the week ended. It said, and I quote: "Heh. There is always next week." A new boss can be summoned now.`,
      reward: '', button: 'Next time...',
    });
  }
  state.boss = null;
  return true;
}

function summonBoss(title, stepsText) {
  const steps = stepsText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 20)
    .map((text) => ({ id: uid(), text, done: false, rewarded: false }));
  if (!steps.length) return;
  const lastKey = state.bossHistory[0]?.key;
  const def = pick(BOSSES.filter((b) => b.key !== lastKey)); // never the same boss twice in a row
  state.boss = { key: def.key, title, steps, week: weekKey(), status: 'active', createdAt: Date.now(), taunt: def.start };
  save(); render();
  const r = bossRewards(state.boss);
  playSound('boss');
  queuePopup({
    kind: 'boss', tier: 'boss', banner: 'BOSS ENCOUNTER!', icon: def.icon, iconHtml: bossArtSVG(def.key, 0),
    name: def.name, desc: def.epithet, quip: `"${def.start}"`,
    reward: `Defeat by Sunday midnight: +${r.xp} XP · +${Math.round(r.gold * goldMult())} 🪙`,
    button: '⚔️ FIGHT!',
  });
}

let hpAnim = null; // { from, to }: lets the HP bar animate across a re-render

async function strikeBossStep(stepId) {
  const b = state.boss;
  if (!b || b.status !== 'active') return;
  const step = b.steps.find((s) => s.id === stepId);
  if (!step) return;
  const def = bossDef(b.key);
  const before = bossHpPct(b);

  // Tapping a finished step undoes it (and the boss heals)
  if (step.done) {
    if (!confirm('Undo this attack? The boss will heal.')) return;
    step.done = false;
    b.taunt = 'Ha! I feel BETTER already.';
    save();
    hpAnim = { from: before, to: bossHpPct(b) };
    renderBoss();
    animateHp();
    toast('The boss regenerates. Rude.');
    return;
  }

  step.done = true;
  if (!step.rewarded) { // XP (and party-raid damage) only once per step
    step.rewarded = true; grantRewards({ xp: 15 });
    if (typeof raidAddDmg === 'function') raidAddDmg(RAID_STEP_DMG);
  }
  const after = bossHpPct(b);
  b.taunt = after === 0 ? def.defeat : pick(after <= 34 ? BOSS_LOW : BOSS_HURT);
  save();

  hpAnim = { from: before, to: after };
  renderBoss();
  renderHUD();

  // --- attack animation sequence ---
  const hero = $('#hero-fighter'), boss = $('#boss-fighter');
  hero.classList.add('lunge');
  playSound('hit');
  await sleep(220);
  boss.classList.add('hit');
  boss.addEventListener('animationend', () => boss.classList.remove('hit'), { once: true });
  const slash = document.createElement('div');
  slash.className = 'slash';
  boss.appendChild(slash);
  slash.addEventListener('animationend', () => slash.remove());
  const r = boss.getBoundingClientRect();
  const crit = Math.random() < 0.15; // purely cosmetic: damage is always one step
  if (crit) floatText('CRITICAL HIT!', r.left + r.width / 2, r.top - 10, 'dmg crit');
  floatText('-100', r.left + r.width / 2, r.top + 30, 'dmg');
  burst(r.left + r.width / 2, r.top + r.height / 2, { count: crit ? 60 : 30, colors: [def.color, '#ff5252', '#fff'], power: crit ? 10 : 7 });
  navigator.vibrate?.(crit ? [30, 40, 60] : 40);
  animateHp();

  // Crossed a damage threshold? Announce it with an extra burst.
  const stageBefore = bossStage(before), stageAfter = bossStage(after);
  if (after > 0 && stageAfter > stageBefore) {
    setTimeout(() => {
      burst(r.left + r.width / 2, r.top + r.height / 2, { count: 70, colors: ['#ffe27a', '#ff9f43', '#9e9e9e', '#fff'], power: 11 });
      toast(stageAfter === 1 ? `${def.name} is cracking! Keep hitting it!`
                             : `${def.name} is barely holding together! Finish it!`);
    }, 400);
  }

  if (after === 0) { await sleep(650); defeatBoss(); }
}

function defeatBoss() {
  const b = state.boss, def = bossDef(b.key);
  b.status = 'defeated';
  b.defeatedAt = Date.now();
  state.counters.bossesDefeated += 1;
  state.bossHistory.unshift({ key: b.key, title: b.title, week: b.week, status: 'defeated', at: b.defeatedAt });

  const br = bossRewards(b);
  const bounty = 1 + bonuses().bossPct / 100; // armor + Might skill (skills.js)
  const xp = Math.round(br.xp * bounty);
  const g = Math.round(br.gold * goldMult() * bounty);

  // Play the slaying scene; the popups below wait for it to finish
  playCinematic('slay', b.key, 2).then(render);

  queuePopup({
    kind: 'boss', tier: 'boss', banner: 'BOSS DEFEATED!', icon: def.icon, iconHtml: bossArtSVG(b.key, 2),
    name: def.name, desc: `Objective complete: ${b.title}`,
    quip: `${def.name} has been vanquished. Its last words: "${def.defeat}"`,
    reward: `+${xp} XP · +${g} 🪙`, button: 'Collect Loot',
  });
  // Rare drop: at most ONE relic per boss
  const relic = rollBossDrop();
  if (relic) {
    state.inventory.push(relic.id);
    state.equip[relic.slot] = relic.id; // put it on right away
    queuePopup({
      kind: 'item', tier: 'boss', banner: '💀 RARE DROP! 💀', iconHtml: avatarSVG(state.avatar, state.equip),
      name: relic.name, desc: `Boss Relic ${SLOTS[relic.slot].label} · ${itemStatsText(relic)}`,
      quip: relic.desc, reward: `Equipped! Gear Score: ${gearScore()}`, button: 'Behold my loot',
    });
  }
  grantRewards({ xp, gold: g });
  checkAchievements();
  save();
}

/* ---------- Cinematics: the "slay" and "flee" cutscenes ----------
   A full-screen scene built from the avatar SVG + boss SVG, choreographed
   with CSS keyframes (see "CINEMATICS" in style.css). JavaScript only adds
   the particle bursts and sounds at the right moments. Tap to skip.
   Returns a Promise that resolves when the scene is over. */
let cinematicActive = false;

function playCinematic(kind, key, stage = 2) {
  return new Promise((resolve) => {
    const el = $('#cinematic');
    const def = bossDef(key);
    const slay = kind === 'slay';
    cinematicActive = true;
    el.className = `cinematic ${kind}`;
    el.style.setProperty('--boss-color', def.color);
    el.innerHTML = `
      <div class="cine-title">${slay ? 'FINAL BLOW' : 'THE WEEK HAS ENDED'}</div>
      <div class="cine-stage">
        <div class="cine-hero">${avatarSVG(state.avatar, state.equip, { swing: slay })}</div>
        ${slay ? '<div class="cine-trail t1"></div><div class="cine-trail t2"></div>' : ''}
        <div class="cine-boss"><div class="cine-boss-inner">${bossArtSVG(key, stage)}</div></div>
        ${slay
          ? '<div class="cine-slash s1"></div><div class="cine-slash s2"></div>'
          : `<div class="cine-laugh">HA HA HA!</div>
             ${[62, 74, 86, 98].map((x, i) => `<div class="dust" style="left:${x}%;animation-delay:${1.3 + i * 0.15}s"></div>`).join('')}
             <div class="cine-alert">❗</div>`}
      </div>
      <div class="cine-banner">${slay ? 'VICTORY!' : 'ESCAPED!'}</div>
      <div class="cine-sub">${slay ? `${def.name} has fallen.` : `${def.name} got away...`}</div>
      <div class="cine-skip">tap to skip</div>
      ${slay ? '<div class="cine-flash"></div>' : ''}`;
    el.hidden = false;
    void el.offsetWidth; // restart the CSS animations
    el.classList.add('play');

    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const bossCenter = () => {
      const r = el.querySelector('.cine-boss').getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    if (slay) {
      at(1050, () => playSound('swing'));  // wind-up and first swing
      at(1300, () => playSound('swing'));  // second swing
      at(1220, () => { const [x, y] = bossCenter(); burst(x, y, { count: 60, colors: [def.color, '#fff', '#ffe27a'], power: 10 });
                       playSound('hit'); navigator.vibrate?.([60, 40, 120]); });
      at(1400, () => playSound('hit'));
      at(1950, () => { const [x, y] = bossCenter(); burst(x, y, { count: 150, colors: [def.color, '#ffe27a', '#ff5252', '#fff'], power: 15 }); });
      at(2250, () => playSound('fanfare'));
    } else {
      at(250, () => playSound('boss'));
      at(1250, () => playSound('whoosh'));
    }

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      el.classList.add('closing');
      setTimeout(() => {
        el.hidden = true;
        el.className = 'cinematic';
        el.innerHTML = '';
        cinematicActive = false;
        resolve();
      }, 300);
    };
    at(slay ? 3700 : 3500, finish);
    el.onclick = finish;
  });
}

function addBossStep(text) {
  const b = state.boss;
  if (!b || b.status !== 'active' || !text.trim()) return;
  b.steps.push({ id: uid(), text: text.trim(), done: false, rewarded: false });
  b.taunt = 'More HP? Delightful. I grow STRONGER.';
  save(); render();
}

function retreatBoss() {
  const b = state.boss;
  if (!b || !confirm('Retreat from this boss? It counts as fleeing.')) return;
  state.bossHistory.unshift({ key: b.key, title: b.title, week: b.week, status: 'fled', at: Date.now() });
  state.boss = null;
  save(); render();
  toast('You fled. The boss is doing a little victory dance. It is not a good dancer.');
}

/* ---------- Rendering ---------- */
function bossHistoryHTML() {
  if (!state.bossHistory.length) return '';
  const status = { defeated: '✅ Defeated', escaped: '💨 Escaped', fled: '🏳️ Fled' };
  return `<h3 class="section">Hall of Bosses</h3>
    <ul class="list">${state.bossHistory.slice(0, 10).map((h) => `
      <li class="hist ${h.status}">
        <span class="hist-icon">${bossArtSVG(h.key, h.status === 'defeated' ? 2 : 0, { cls: 'mini' })}</span>
        <span class="hist-text"><b>${bossDef(h.key).name}</b><br><small>${esc(h.title)}</small></span>
        <span class="hist-status">${status[h.status]}</span>
      </li>`).join('')}</ul>`;
}

function renderBoss() {
  const root = $('#boss-root');
  const fmt = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  $('#boss-week').textContent = `Week of ${fmt(weekStart())} – ${fmt(weekEnd())}`;
  const b = state.boss;

  if (!b) {
    root.innerHTML = `
      <div class="summon">
        <div class="portal"></div>
        <div class="sys-box"><span class="sys-label">SYSTEM:</span> A boss lurks on this floor. Name your big goal
          for the week, then break it into attacks. Defeat it by <b>Sunday at midnight</b> or it escapes with your dignity.</div>
        <form id="boss-form" class="panel">
          <label class="field"><span>This week's big goal</span>
            <input name="title" type="text" required maxlength="80" placeholder="e.g. Clean out the garage" autocomplete="off"></label>
          <label class="field"><span>Attacks: one step per line (each = 100 boss HP)</span>
            <textarea name="steps" rows="5" required placeholder="Sort the tools&#10;Haul boxes to donation&#10;Sweep the floor&#10;Hang the shelves"></textarea></label>
          <button type="submit" class="btn btn-gold btn-wide">👹 Summon Boss</button>
        </form>
      </div>${bossHistoryHTML()}`;
    return;
  }

  const def = bossDef(b.key);
  const total = b.steps.length, done = b.steps.filter((s) => s.done).length;
  const won = b.status === 'defeated';
  const pct = bossHpPct(b);
  const startPct = hpAnim ? hpAnim.from : pct;
  const { xp, gold } = bossRewards(b);
  const nextMonday = weekEnd().getTime() + 1;

  root.innerHTML = `
    <div class="arena ${won ? 'won' : ''}" style="--boss-color:${def.color}">
      <div class="boss-plate">
        <div class="boss-name">${def.name}</div>
        <div class="boss-epithet">${def.epithet}</div>
        <div class="hpbar">
          <div class="hp-ghost" style="width:${startPct}%"></div>
          <div class="hp-fill" style="width:${startPct}%"></div>
          <i class="hp-mark" style="left:50%"></i><i class="hp-mark" style="left:25%"></i>
          <span>${(total - done) * 100} / ${total * 100} HP</span>
        </div>
      </div>
      <div class="speech ${hpAnim ? 'new' : ''}">${esc(b.taunt)}</div>
      <div class="stage">
        <div class="fighter hero-fighter" id="hero-fighter">${avatarSVG(state.avatar, state.equip)}</div>
        <div class="vs">VS</div>
        <div class="fighter boss-fighter" id="boss-fighter">
          <div class="boss-aura"></div><div class="boss-icon">${bossArtSVG(b.key, won ? 2 : bossStage(pct))}</div>
        </div>
        ${won ? '<div class="defeated-stamp">DEFEATED</div>' : ''}
      </div>
      <div class="boss-objective"><span class="sys-label">OBJECTIVE:</span> ${esc(b.title)}</div>
      ${won
        ? `<div class="sys-box victory"><span class="sys-label">SYSTEM:</span> Victory! The next boss arrives Monday
           (${fmtCountdown(nextMonday - Date.now()).replace(' left', '')}).</div>`
        : `${threatHTML(weekEnd().getTime(), { prefix: 'ENRAGE' })}
           <div class="boss-loot">🎁 Loot: +${xp} XP · +${Math.round(gold * goldMult())} 🪙${relicsLeft() ? ` · 💀 ${Math.round(BOSS_DROP_CHANCE * 100)}% relic drop` : ''}</div>`}
    </div>
    <h3 class="section">Attacks (${done}/${total})</h3>
    <ul class="list">${b.steps.map((s) => `
      <li class="card step-card ${s.done ? 'done' : ''}" style="--stat-color:${def.color}">
        <button class="check" data-action="boss-strike" data-id="${s.id}" ${won ? 'disabled' : ''}
          aria-label="${s.done ? 'Undo' : 'Strike'}: ${esc(s.text)}"></button>
        <div class="card-body">
          <div class="card-title">${esc(s.text)}</div>
          <div class="card-meta"><span class="tag">⚔️ 100 dmg</span>${s.done ? '' : '<span class="tag xp">+15 XP</span>'}</div>
        </div>
      </li>`).join('')}</ul>
    ${won ? '' : `
      <form id="boss-step-form" class="add-step">
        <input name="text" type="text" maxlength="80" placeholder="Add another attack…" required autocomplete="off">
        <button type="submit" class="btn">+ Add</button>
      </form>
      <button class="link-btn retreat" data-action="boss-retreat">🏳️ Retreat from battle</button>`}
    ${bossHistoryHTML()}`;
}

// Slide the red bar right away, then let the yellow "ghost" bar catch up (fighting-game style)
function animateHp() {
  if (!hpAnim) return;
  const to = hpAnim.to;
  hpAnim = null;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const fill = $('.hp-fill'), ghost = $('.hp-ghost');
    if (fill) fill.style.width = `${to}%`;
    setTimeout(() => { if (ghost) ghost.style.width = `${to}%`; }, 450);
  }));
}
