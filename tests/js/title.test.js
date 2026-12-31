const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'static') + '/app.js', 'utf8');
const line = src.split('\n').find(l => l.startsWith("  {const inf=new Map(Object.entries(INFO))"));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const run = (view, INFO) => {
  const out = { title: '', sub: '' };
  const els = { '#title': out, '#sub': { set textContent(v) { out.sub = v } } };
  Object.defineProperty(els['#title'], 'textContent', { set(v) { out.title = v } });
  new Function('view', 'INFO', '$', 'live', 'detId', 'colTitle', line)(view, INFO, s => els[s], () => null, null, () => 'C');
  return out;
};
const INFO = { library: ['Library', 'All your titles'], upcoming: ['Coming up', () => 'dynamic sub'], title: ['Title', ''], collection: ['Col', ''] };
let r = run('library', INFO); ok(r.title === 'Library' && r.sub === 'All your titles', 'a view shows its title and subtitle');
r = run('upcoming', INFO); ok(r.title === 'Coming up' && r.sub === 'dynamic sub', 'a subtitle can be a function');
r = run('__proto__', INFO); ok(r.title === '' && r.sub === '', 'an unknown or inherited name shows nothing instead of throwing');
r = run('constructor', INFO); ok(r.title === '' && r.sub === '', 'constructor is not a view either');
r = run('title', INFO); ok(r.sub === 'This title is not in your library.', 'a missing title is explained');
