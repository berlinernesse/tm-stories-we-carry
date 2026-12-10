// Centennial Toastmasters Wrapped: turns the raw member list in content.js
// into slides. Every total, ranking, tie and award is worked out here, so
// changing a number in content.js changes the slides on its own.

import {MEMBERS, WRAPPED_CLUB, WRAPPED_YEAR} from './content.js';

// photos dropped into src/assets/wrapped/, keyed by file name (= member id)
const files = import.meta.glob('../../assets/wrapped/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {eager: true, import: 'default'});
const PHOTOS = Object.fromEntries(Object.entries(files).map(([path, url]) =>
  [path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase(), url]));

const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const names = list => list.length < 2 ? list.join('')
  : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
const roundTo = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// "almost half", "about a third", … for a share between 0 and 1
function shareWords(k) {
  const marks = [[1 / 4, 'a quarter'], [1 / 3, 'a third'], [1 / 2, 'half'], [2 / 3, 'two thirds'], [3 / 4, 'three quarters']];
  const [mark, word] = marks.reduce((best, m) => (Math.abs(m[0] - k) < Math.abs(best[0] - k) ? m : best));
  if (Math.abs(mark - k) < 0.015) return word;
  return (k < mark ? 'almost ' : 'over ') + word;
}

// Sort by a stat and give tied people the same place (1, 2, 2, 4, …).
function ranked(list, stat) {
  const sorted = list.filter(m => stat(m) > 0).sort((a, b) => stat(b) - stat(a));
  return sorted.map((m, i) => ({...m, value: stat(m), place: 1 + sorted.findIndex(o => stat(o) === stat(m))}));
}

const withPhoto = m => ({...m, photo: PHOTOS[m.id.toLowerCase()] || null});

export function buildWrapped({word, wordsTonight = 0, topicsTonight = 0} = {}) {
  const members = MEMBERS.map(m => withPhoto({roles: 0, speeches: 0, levels: [], ...m}));
  const roles = m => m.roles;
  const speeches = m => m.speeches;
  const levelsOf = m => m.levels.length;

  const slides = [];

  // ── opening ──
  slides.push({type: 'title', seconds: 4, kicker: WRAPPED_CLUB, title: `Wrapped ${WRAPPED_YEAR}`,
    sub: 'A festive reprise of our year'});

  // ── roles ──
  const totalRoles = sum(members, roles);
  const roleTakers = members.filter(m => m.roles > 0);
  if (totalRoles) {
    slides.push({type: 'number', seconds: 4.5, value: totalRoles, label: 'meeting roles taken',
      note: `by ${plural(roleTakers.length, 'different person', 'different people')}, about ${roundTo(totalRoles / roleTakers.length)} each`});
    const top = ranked(members, roles).slice(0, 3);
    const topShare = sum(top, roles) / totalRoles;
    slides.push({type: 'podium', seconds: 7, kicker: 'Role Champions', unit: 'roles', people: top,
      note: `Together they covered ${sum(top, roles)} roles, ${shareWords(topShare)} of all of them.`});
  }

  // ── speeches ──
  const totalSpeeches = sum(members, speeches);
  const speakers = members.filter(m => m.speeches > 0);
  if (totalSpeeches) {
    slides.push({type: 'number', seconds: 4.5, value: totalSpeeches, label: 'speeches delivered',
      note: `by ${plural(speakers.length, 'member')}, about ${roundTo(totalSpeeches / speakers.length)} each`});
    slides.push({type: 'podium', seconds: 7, kicker: 'Most Speeches', unit: 'speeches',
      people: ranked(members, speeches).slice(0, 3)});
  }

  // ── Pathways levels ──
  const completions = members.flatMap(m => m.levels.map(l => ({...l, member: m})));
  if (completions.length) {
    const achievers = new Set(completions.map(c => c.member.id));
    const byPath = {};
    completions.forEach(c => { byPath[c.path] = (byPath[c.path] || 0) + 1; });
    const [topPath, topPathCount] = Object.entries(byPath).sort((a, b) => b[1] - a[1])[0];
    const pathCount = Object.keys(byPath).length;
    slides.push({type: 'number', seconds: 5, value: completions.length, label: 'Pathways levels completed',
      note: `by ${plural(achievers.size, 'member')} across ${plural(pathCount, 'path')}` +
        (pathCount > 1 ? `. ${topPath} led the way with ${topPathCount}.` : '')});

    // finished a whole path (Level 5)
    const finishers = members.filter(m => m.levels.some(l => l.level === 5));
    if (finishers.length) {
      slides.push({type: 'award', seconds: 8, kicker: finishers.length > 1 ? 'Path Finishers' : 'Path Finisher',
        people: finishers,
        reason: finishers.length > 1 ? 'Completed Level 5 and finished their whole path'
          : `Completed Level 5 and finished the whole ${finishers[0].levels.find(l => l.level === 5).path} path`,
        chips: finishers.length === 1 ? statChips(finishers[0]) : []});
    }

    // completed their first level this year
    const rising = members.filter(m => m.levels.some(l => l.level === 1));
    if (rising.length) {
      slides.push({type: 'award', seconds: 7, kicker: rising.length > 1 ? 'Rising Stars' : 'Rising Star',
        people: rising, reason: `Completed Level 1 this year: the first step of the journey`});
    }
  }

  // ── MVP: the best all-round year (roles, plus speeches and levels weighed more) ──
  const score = m => m.roles + m.speeches * 2 + levelsOf(m) * 3;
  const mvp = ranked(members, score)[0];
  if (mvp) {
    const bests = [];
    const isTop = stat => stat(mvp) > 0 && members.every(o => stat(o) <= stat(mvp));
    if (isTop(roles)) bests.push(`most roles (${mvp.roles})`);
    if (isTop(speeches)) bests.push(`most speeches (${mvp.speeches})`);
    if (isTop(levelsOf)) bests.push(`${plural(levelsOf(mvp), 'level')} completed`);
    slides.push({type: 'award', seconds: 9, kicker: 'MVP of the Year', suspense: 'And the MVP of the year is…',
      people: [mvp],
      reason: bests.length ? `The year’s ${names(bests)}` : 'The busiest, most giving year in the club',
      chips: statChips(mvp)});
  }

  // ── tonight (live from the tree) ──
  if (wordsTonight > 0) {
    slides.push({type: 'number', seconds: 4.5, value: wordsTonight, label: `times we said “${word}” tonight`,
      note: topicsTonight ? `and answered ${plural(topicsTonight, 'Table Topic')}` : undefined});
  }

  // ── everyone ──
  const everyone = members.filter(m => m.roles || m.speeches || m.levels.length);
  slides.push({type: 'thanks', seconds: 9, kicker: 'Together, we did all of this',
    title: 'Thank you, everyone', people: everyone,
    note: `${plural(totalRoles, 'role')} · ${plural(totalSpeeches, 'speech', 'speeches')} · ${plural(completions.length, 'level')} · one festive year`});

  return slides;
}

function statChips(m) {
  return [
    m.roles && plural(m.roles, 'role'),
    m.speeches && plural(m.speeches, 'speech', 'speeches'),
    m.levels.length && plural(m.levels.length, 'level'),
  ].filter(Boolean);
}

export const initials = m => m.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
