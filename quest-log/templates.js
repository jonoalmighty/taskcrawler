'use strict';
/* ==========================================================
   templates.js: ready-made quests for the "Quick pick" list
   in the New Quest form. Picking one fills in the form; the
   "Add all" entries add a whole set at once.
   ========================================================== */

// [title, stat, difficulty, steps, chunk]
const QUEST_TEMPLATES = [
  {
    key: 'daily', label: '🧽 Daily clean up', repeat: 'daily',
    quests: [
      ['Empty dishwasher / put away hand-dried dishes', 'DEX', 'easy'],
      ['Collect dishes from around the house', 'DEX', 'trivial'],
      ['Load dishwasher with dirty dishes', 'DEX', 'easy'],
      ['Clear and wipe down dining table and counters', 'DEX', 'easy'],
      ['Put all clothes in hampers', 'DEX', 'trivial'],
      ['Load one load of laundry', 'DEX', 'easy'],
      ['Sweep / swiffer hard floors', 'STR', 'easy'],
      ['General bathroom pick up', 'DEX', 'easy'],
    ],
  },
  {
    key: 'weekly', label: '🧹 Weekly cleaning', repeat: 'weekly',
    quests: [
      ['Vacuum all carpet', 'STR', 'medium'],
      ['Clean out fridge (night before trash day)', 'DEX', 'medium'],
      ['Take out big garbage cans', 'STR', 'easy'],
      ['Steam / mop hard floors', 'STR', 'medium'],
      ['Wipe down bathrooms', 'DEX', 'medium'],
      ['Wash mirrors', 'DEX', 'easy'],
      ['Clean out under the couch', 'DEX', 'easy'],
      ['Yardwork', 'STR', 'hard'],
      ['Wash bedding', 'DEX', 'easy'],
      ['Pick up porch space', 'DEX', 'easy'],
    ],
  },
  {
    key: 'monthly', label: '🗓️ Monthly deep clean', repeat: 'monthly',
    quests: [
      ['Deep clean fridge', 'DEX', 'hard'],
      ['Tidy and deep clean pantry', 'DEX', 'hard'],
      ['Clean light switches', 'DEX', 'easy'],
      ['Clean door knobs', 'DEX', 'easy'],
      ['Clean ceiling fans', 'STR', 'medium'],
      ['Clean air filters', 'DEX', 'easy'],
      ['Tidy Tupperware cabinet / drawer', 'DEX', 'medium'],
    ],
  },
  {
    // Routines: a checklist that repeats. Finishing all of it builds a 🔥 run
    key: 'routines', label: '🌅 Routines (checklists)', repeat: 'daily', noAll: true,
    quests: [
      ['Morning routine', 'CON', 'medium', ['Take meds', 'Drink a glass of water', 'Brush teeth', 'Get dressed', 'Eat something']],
      ['Evening wind-down', 'WIS', 'medium', ['Set out tomorrow\'s clothes', 'Tidy one surface', 'Brush teeth', 'Phone on the charger', 'Lights out']],
      ['Leaving the house', 'DEX', 'easy', ['Keys', 'Wallet', 'Phone', 'Meds / water bottle', 'Check the stove']],
      ['Weekly reset', 'WIS', 'hard', ['Empty the bag / backpack', 'Check the calendar', 'Plan 3 big things', 'Clear the fridge', 'Laundry going'], 'weekly'],
    ],
  },
  {
    key: 'chunks', label: '🧩 Bite-sized (in chunks)', repeat: 'none', noAll: true,
    quests: [
      ['Clean the house', 'DEX', 'hard', 4, '15 min'],
      ['Declutter one room', 'DEX', 'medium', 3, '10 min'],
      ['Tackle the laundry pile', 'DEX', 'medium', 3, '1 load'],
      ['Clear the inbox', 'INT', 'medium', 4, '10 min'],
      ['Work on a project', 'INT', 'hard', 4, '25 min'],
      ['Go for a walk', 'STR', 'easy', 2, '10 min'],
    ],
  },
];

function fillTemplateSelect() {
  const sel = $('#template-select');
  sel.innerHTML = '<option value="">Choose a ready-made quest…</option>' + QUEST_TEMPLATES.map((g) => `
    <optgroup label="${esc(g.label)}">
      ${g.noAll ? '' : `<option value="all:${g.key}">★ Add all ${g.quests.length} ${g.label.replace(/^\S+\s/, '').toLowerCase()} quests</option>`}
      ${g.quests.map((q, i) => `<option value="${g.key}:${i}">${esc(q[0])}${Array.isArray(q[3]) ? ` (${q[3].length} steps)` : q[3] ? ` (${q[3]} × ${esc(q[4])})` : ''}</option>`).join('')}
    </optgroup>`).join('');
}

function useTemplate(value) {
  if (!value) return;
  const [key, idx] = value.split(':');
  if (value.startsWith('all:')) { addTemplateSet(idx); return; }
  const g = QUEST_TEMPLATES.find((x) => x.key === key);
  const t = g && g.quests[Number(idx)];
  if (!t) return;
  const form = $('#quest-form');
  form.elements.title.value = t[0];
  form.elements.stat.value = t[1];
  $('#diff-select').value = t[2];
  const repeat = t[4] && Array.isArray(t[3]) ? t[4] : g.repeat; // a routine can have its own schedule
  $('#repeat-select').value = repeat;
  $('#due-wrap').hidden = repeat !== 'none';
  $('#steps-select').value = Array.isArray(t[3]) ? 'list' : String(t[3] || 1);
  form.elements.chunk.value = Array.isArray(t[3]) ? '' : t[4] || '';
  form.elements.steplist.value = Array.isArray(t[3]) ? t[3].join('\n') : '';
  syncChunkFields();
}

// Adds a whole group at once (skips ones you already have open)
function addTemplateSet(key) {
  const g = QUEST_TEMPLATES.find((x) => x.key === key);
  if (!g) return;
  const have = new Set(state.quests.filter((q) => !q.done || q.daily).map((q) => q.title.toLowerCase()));
  let n = 0;
  for (const t of g.quests.slice().reverse()) { // reversed so they keep the listed order at the top
    if (have.has(t[0].toLowerCase())) continue;
    const list = Array.isArray(t[3]) ? t[3] : null;
    addQuest({ title: t[0], stat: t[1], difficulty: t[2], repeat: g.repeat, due: null,
      steps: list ? list.length : t[3] || 1, chunk: list ? '' : t[4] || '', stepNames: list || undefined }, { quiet: true });
    n++;
  }
  $('#quest-dialog').close();
  $('#quest-form').reset();
  save(); render();
  toast(n ? `📋 ${n} ${g.label.replace(/^\S+\s/, '').toLowerCase()} quest${n === 1 ? '' : 's'} added. The dungeon trembles.`
          : 'You already have all of these quests.');
}

function syncChunkFields() {
  const v = $('#steps-select').value;
  $('#chunk-wrap').hidden = v === '1' || v === 'list';
  $('#chunk-hint').hidden = v === '1' || v === 'list';
  $('#steplist-wrap').hidden = v !== 'list';
}

fillTemplateSelect();
$('#template-select').addEventListener('change', (e) => { useTemplate(e.target.value); if (e.target.value.startsWith('all:')) e.target.value = ''; });
$('#steps-select').addEventListener('change', syncChunkFields);
