'use strict';
/* ==========================================================
   NAME FILTER: a basic rude-word check for hero names.

   Used when a hero is created (gate.js) or renamed (app.js), and
   on the leaderboard, where any rude name from another player is
   shown as "Hidden Hero".

   It sees through common tricks: l33t speak (5h1t), symbols and
   spaces (s.h.i.t), stretched letters (shiiiit) and joined words
   (BigJerk → "big jerk"). It can't catch everything; to block more,
   add words to the lists below (lowercase, letters only).
   ========================================================== */

// Blocked anywhere inside a name, even joined to other words.
// Only words that never turn up inside innocent words go here.
const RUDE_ANYWHERE = [
  'fuck', 'fuk', 'fck', 'shit', 'cunt', 'bitch', 'bastard', 'whore', 'slut', 'asshole', 'dumbass', 'jackass',
  'dildo', 'porn', 'penis', 'vagina', 'twat', 'pussy', 'jizz', 'blowjob', 'handjob',
  'nigger', 'nigga', 'faggot', 'retard', 'tranny', 'kike', 'wetback',
  'hitler', 'nazi', 'molest', 'motherf', 'cocksuck', 'dickhead', 'buttplug',
];
// Blocked only as a whole word, because they hide inside normal words
// (cockatoo, Dickens, title, cucumber, grape, Essex...).
const RUDE_WORDS = [
  'ass', 'arse', 'arsehole', 'butt', 'butthole', 'dick', 'dik', 'cock', 'cok', 'tit', 'tits', 'titty',
  'boob', 'boobs', 'boobies', 'booby', // whole words only: squeezing letters turns "boob" into "bob"
  'cum', 'rape', 'raped', 'rapist', 'sex', 'sexy', 'piss', 'prick', 'fag', 'homo', 'nig', 'thot', 'milf',
  'anal', 'anus', 'balls', 'scrotum', 'semen', 'orgasm', 'pedo', 'pedophile', 'spic', 'chink', 'kkk', 'wank', 'wanker',
];

const LEET = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g', '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't', '€': 'e', '£': 'l' };
const deLeet = (s) => [...s].map((c) => LEET[c] ?? c).join('');
const collapseAll = (s) => s.replace(/(.)\1+/g, '$1');     // shiiiit → shit, but ass → as
const collapseLong = (s) => s.replace(/(.)\1{2,}/g, '$1$1'); // asssss → ass

const RUDE_ANYWHERE_C = RUDE_ANYWHERE.map(collapseAll);

function isRudeName(name) {
  if (typeof name !== 'string' || !name.trim()) return false;
  const base = name
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')  // é → e
    .replace(/([a-z])([A-Z])/g, '$1 $2');                 // BigJerk → Big Jerk
  const lower = deLeet(base.toLowerCase());
  const words = lower.split(/[^a-z]+/).filter(Boolean);
  const inside = (s) => RUDE_ANYWHERE_C.some((w) => collapseAll(s).includes(w));
  // 1) inside any single word: "MegaShitLord", "fuuuuck"
  if (words.some(inside)) return true;
  // ...and across words only when it's been chopped into tiny pieces to dodge
  // the filter ("s.h.i.t", "sh it"). Normal names like "Glass Hitter" pass.
  if (words.length > 1 && words.filter((w) => w.length <= 2).length >= words.length - 1 && inside(words.join(''))) return true;
  // 2) whole words
  const hit = (w) => RUDE_WORDS.includes(w) || RUDE_WORDS.includes(w.replace(/s$/, ''));
  if (words.some((w) => hit(w) || hit(collapseLong(w)))) return true;
  // 3) single letters spaced out into a word: "a s s"
  if (words.length > 2 && words.every((w) => w.length === 1) && hit(collapseLong(words.join('')))) return true;
  return false;
}

// For showing other players' names
const displayName = (name) => (isRudeName(name) ? 'Hidden Hero' : name);
