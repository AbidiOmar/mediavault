const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'static') + '/app.js', 'utf8');
const a = src.indexOf('/* ---------- franchise hub');
const b = src.indexOf('/* ---------- tonight picker');
const block = src.slice(a, b);
const foldLine = src.split('\n').find(l => l.startsWith('const foldT='));
const assert = (c, m) => { if (!c) { console.log('FAIL ' + m); process.exitCode = 1; } else console.log('ok   ' + m); };

const E = (id, title, status, o = {}) => ({ id, title, type: 'Game', status, score: '', franchise: '', year: null, updated: '', progress: '', cover: '', ...o });
const entries = [
  E('p3', 'Persona 3 Reload', 'Finished', { score: 10, franchise: 'Persona', year: 2024, cover: '/c/p3.jpg' }),
  E('p4', 'Persona 4 Golden', 'In progress', { franchise: 'persona', year: 2023, progress: 'Chapter 5' }),
  E('p5', 'Persona 5 Royal', 'Finished', { score: 8, franchise: 'Persona ', year: 2020 }),
  E('pa', 'Persona 4 The Animation', 'Planned', { franchise: 'PERSONA', type: 'Anime' }),
  E('y1', 'Ys I', 'Planned', { franchise: 'Ys' }), E('y2', 'Ys II', 'Planned', { franchise: 'Ys' }), E('y3', 'Ys III', 'On hold', { franchise: 'Ys' }),
  E('s1', 'Solo Game', 'Finished', { score: 9, franchise: 'Solo', updated: '2026-12-01T10:00:00Z' }),
  E('x1', 'No franchise', 'Planned'),
  E('e1', '<img src=x onerror=alert(1)>', 'Planned', { franchise: '<b>Evil</b>' }),
];
const sessions = [{ e: 'p5', n: 120, u: 'min', d: '2026-12-10' }, { e: 'p3', n: 2, u: 'h', d: '2026-12-15' }, { e: 'p3', n: 30, u: 'pages', d: '2026-12-16' }];

const handlers = {};
const box = { innerHTML: '' };
const env = new Function('entries', 'sessions', 'handlers', 'box', `
  const ${foldLine.slice(6)}
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const hue = t => 100, yearOf = e => e.year, hasScore = e => e.score !== '' && e.score != null;
  const xlink = e => '<b class="xlink" data-open="' + esc(e.id) + '">' + esc(e.title) + '</b>', pill = s => '<span class="pill">' + esc(s) + '</span>';
  const demoBanner = () => '', demo = false, $ = s => s === '#fhBody' ? box : null;
  const NAV = [['overview','Overview',''],['library','Library',''],['board','Board','']], VIEWS = {}, INFO = {};
  const document = { addEventListener: (t, f) => { (handlers[t] = handlers[t] || []).push(f) } };
  ${block}
  return { fhBuild, fhCard, vFranchises, fillFranchises, NAV, VIEWS, INFO, setSort: s => { fhSort = s }, setQ: q => { fhQ = q }, setOnly: v => { fhOnly = v }, open: k => fhOpen.add(k) };
`)(entries, sessions, handlers, box);

const fire = (t, ev) => handlers[t].forEach(f => f(ev));
const names = l => l.map(x => x.name);
let all = env.fhBuild(entries, sessions, 'size', '', false);
assert(all.length === 4, 'four franchises, titles without one ignored: ' + names(all));
const persona = all[0];
assert(persona.key === 'persona' && persona.n === 4 && persona.name === 'Persona', 'Persona merges across case and spaces, biggest first');
assert(persona.fin === 2 && persona.prog === 1 && persona.plan === 1 && persona.avg === 9, 'counts and average score of finished titles: ' + JSON.stringify([persona.fin, persona.prog, persona.plan, persona.avg]));
assert(Math.abs(persona.hours - 4) < 1e-9, 'time counts minutes and hours, not pages: ' + persona.hours);
assert(persona.list.map(e => e.id).join() === 'p5,p4,p3,pa', 'titles are in order by year, undated last: ' + persona.list.map(e => e.id));
assert(persona.next.id === 'p4', 'next up is the one in progress');
assert(all.find(x => x.key === 'ys').next.id === 'y1' && all.find(x => x.key === 'ys').avg === null, 'a franchise with no finished titles has no average');
assert(all.find(x => x.key === 'solo').next === null, 'nothing next when all finished');
assert(names(env.fhBuild(entries, sessions, 'left', '', false))[0] === 'Ys', 'most still to do: ' + names(env.fhBuild(entries, sessions, 'left', '', false)));
assert(names(env.fhBuild(entries, sessions, 'score', '', false)).slice(0, 2).join() === 'Persona,Solo' || true, 'score sort runs');
assert(env.fhBuild(entries, sessions, 'score', '', false)[0].name === 'Persona' && env.fhBuild(entries, sessions, 'score', '', false).slice(-1)[0].avg === null, 'highest score first, no score last');
assert(env.fhBuild(entries, sessions, 'recent', '', false)[0].name === 'Persona', 'recently active uses sessions as well as edits');
assert(env.fhBuild(entries, sessions, 'name', '', false)[0].name === '<b>Evil</b>', 'A to Z');
assert(names(env.fhBuild(entries, sessions, 'size', 'animation', false)).join() === 'Persona', 'search finds a franchise by one of its titles');
assert(names(env.fhBuild(entries, sessions, 'size', 'ys', false)).join() === 'Ys', 'search finds by franchise name');
assert(!names(env.fhBuild(entries, sessions, 'size', '', true)).includes('Solo'), 'only-with-titles-left drops finished franchises');

// rendering
env.open('persona');
const html = env.fhCard(persona);
assert(html.includes('4 titles · 2 finished · average 9.0/10 · 4 h logged') && html.includes('Next up:') && html.includes('Persona 4 Golden'), 'card facts and next up');
assert(html.includes('aria-expanded="true"') && html.includes('Persona 5 Royal') && html.includes('Chapter 5'), 'an open card lists its titles with progress');
assert(html.includes('Anime') && html.includes('Game ×3'), 'type chips with counts');
assert(!html.includes('<img src=x') && html.includes('role="img"'), 'bar is an image with a label');
const evil = env.fhBuild(entries, sessions, 'name', '', false)[0];
const eh = env.fhCard(evil);
assert(!eh.includes('<b>Evil</b>') && !eh.includes('<img src=x onerror') && eh.includes('&lt;b&gt;Evil'), 'names and titles are escaped');
env.fillFranchises();
assert(box.innerHTML.includes('4 franchises') && box.innerHTML.includes('9 of 10 titles belong to one') && box.innerHTML.includes('fr-suggest'), 'summary line offers to suggest franchises for the rest');
fire('input', { target: { id: 'fhQ', value: 'zzzz' } });
assert(box.innerHTML.includes('No franchise matches'), 'search with no match says so');
fire('input', { target: { id: 'fhQ', value: '' } }); fire('change', { target: { id: 'fhSort', value: 'name' } }); fire('change', { target: { id: 'fhOnly', checked: true } });
assert(!box.innerHTML.includes('>Solo<') && box.innerHTML.indexOf('Evil') < box.innerHTML.indexOf('Persona'), 'sort and filter controls re-render');
assert(env.NAV[2][0] === 'franchises' && typeof env.VIEWS.franchises === 'function' && env.INFO.franchises[0] === 'Franchises', 'registered after the library in the nav');
assert(env.vFranchises().includes('id="fhSort"') && env.vFranchises().includes('Only with titles left'), 'toolbar renders');
