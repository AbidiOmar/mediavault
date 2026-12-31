const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'static') + '/app.js', 'utf8');
const hub = src.slice(src.indexOf('/* ---------- franchise hub'), src.indexOf('/* ---------- relationship map'));
const map = src.slice(src.indexOf('/* ---------- relationship map'), src.indexOf('/* ---------- tonight picker'));
const foldLine = src.split('\n').find(l => l.startsWith('const foldT='));
const relLine = src.split('\n').find(l => l.startsWith('const REL_LABEL='));
const ok = (c, m) => { if (!c) { console.log('FAIL ' + m); process.exitCode = 1; } else console.log('ok   ' + m); };
const E = (id, title, status, o = {}) => ({ id, title, type: 'Game', status, score: '', franchise: '', year: null, links: [], updated: '', progress: '', cover: '', ...o });
const entries = [
  E('a', 'Saga A', 'Finished', { franchise: 'Saga', year: 2010, score: 9, links: ['SEQUEL|b', 'PREQUEL|d'] }),
  E('b', 'Saga B', 'In progress', { franchise: 'saga', year: 2012, links: ['PREQUEL|a', 'SEQUEL|c'] }),
  E('c', 'Saga C', 'Planned', { franchise: 'SAGA ', year: 2014, links: ['UNIVERSE|x'] }),
  E('d', 'Saga D <script>alert(1)</script>', 'Finished', { franchise: 'Saga', year: 2008 }),
  E('e', 'Saga E', 'DNF', { franchise: 'Saga', year: 2016 }),
  E('x', 'Other X', 'Planned', { franchise: 'Other', type: 'Anime' }),
  E('z', 'Loose Z', 'Finished', { links: ['SEQUEL|y'] }), E('y', 'Loose Y', 'Planned', { links: ['SEQUEL|w'] }), E('w', 'Loose W', 'Planned'),
];
for (let i = 0; i < 90; i++) entries.push(E('big' + i, 'Big ' + i, 'Planned', { franchise: 'Huge', year: 2000 + (i % 20) }));
const sessions = [{ e: 'a', n: 4, u: 'h', d: '2026-01-01' }];
const box = { innerHTML: '' }, handlers = {};
const env = new Function('entries', 'sessions', 'box', 'handlers', `
  const ${foldLine.slice(6)}
  ${relLine}
  const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const hue = t => 100, yearOf = e => e.year, hasScore = e => e.score !== '' && e.score != null, live = id => entries.find(x => x.id === id);
  const xlink = e => '<b class="xlink" data-open="' + esc(e.id) + '">' + esc(e.title) + '</b>', pill = s => '<span class="pill">' + esc(s) + '</span>';
  const demoBanner = () => '', demo = false, $ = s => s === '#mpBody' ? box : null;
  const NAV = [['library','Library','']], VIEWS = {}, INFO = {}, document = { addEventListener: (t, f) => { handlers[t] = f } };
  class MouseEvent {} 
  ${hub}
  ${map}
  return { mpBuild, mpLayout, mpSvg, sessMinutes, mpOptions, vMap, fillMap, VIEWS, setKey: k => { mpKey = k }, key: () => mpKey, setLabels: v => { mpLabels = v }, setZoom: z => { mpZoom = z } };
`)(entries, sessions, box, handlers);

let m = env.mpBuild(entries, 'f:saga');
const ids = m.nodes.map(n => n.id).join();
ok(ids === 'hub,d,a,b,c,e,x', 'nodes: hub, members in year order, then the outside neighbour: ' + ids);
ok(m.real === 4 && m.edges.filter(l => l.type !== 'HUB').length === 4, 'four links, the one stored from both ends counted once: ' + JSON.stringify(m.edges.filter(l => l.type !== 'HUB').map(l => l.a + l.type + l.b)));
const has = (a, t, b) => m.edges.some(l => l.a === a && l.b === b && l.type === t);
ok(has('a', 'SEQUEL', 'b') && has('d', 'SEQUEL', 'a') && has('b', 'SEQUEL', 'c'), 'prequel links are turned round into sequel arrows');
ok(m.edges.some(l => l.type === 'UNIVERSE') && m.nodes.find(n => n.id === 'x').out === true && m.nodes.find(n => n.id === 'a').out === false, 'an outside neighbour is marked outer');
ok(m.edges.filter(l => l.type === 'HUB').map(l => l.b).join() === 'd,e', 'one dashed hub line per cluster, to its first title');
ok(m.capped === false && m.name === 'Saga', 'name from the franchise');
const solo = env.mpBuild(entries, 'e:z');
ok(solo.nodes.map(n => n.id).sort().join() === 'w,y,z' && solo.real === 2 && !solo.nodes.some(n => n.hub), 'around a title with no franchise follows its links two steps, with no hub');
ok(env.mpBuild(entries, 'f:huge').capped === true && env.mpBuild(entries, 'f:huge').nodes.filter(n => !n.hub).length === 80, 'a huge franchise is capped at 80');
ok(env.mpBuild(entries, 'f:nope').nodes.length === 0 && env.mpBuild(entries, 'e:nope').nodes.length === 0, 'an unknown franchise or title gives an empty map');

const lay = env.mpLayout(m.nodes, m.edges), lay2 = env.mpLayout(m.nodes, m.edges);
const pts = [...lay.pos.values()];
ok(pts.every(p => isFinite(p.x) && isFinite(p.y) && p.x >= 0 && p.x <= lay.W && p.y >= 0 && p.y <= lay.H), 'every node has a finite position inside the canvas');
ok(JSON.stringify([...lay.pos]) === JSON.stringify([...lay2.pos]), 'the layout is the same every time');
let minD = 1e9, sum = 0, c = 0; for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y); minD = Math.min(minD, d); sum += d; c++; }
const real = m.edges.filter(l => l.type !== 'HUB'), el = real.reduce((a, l) => a + Math.hypot(lay.pos.get(l.a).x - lay.pos.get(l.b).x, lay.pos.get(l.a).y - lay.pos.get(l.b).y), 0) / real.length;
ok(minD > 15, 'no two nodes sit on top of each other: ' + minD.toFixed(1));
ok(el < sum / c, 'linked titles sit closer than the average pair: ' + el.toFixed(0) + ' < ' + (sum / c).toFixed(0));
const one = env.mpLayout([{ id: 'q' }], []); ok(one.pos.get('q').x === one.W / 2, 'a single node is centred');
const big = env.mpBuild(entries, 'f:huge'); const t0 = Date.now(); const lb = env.mpLayout(big.nodes, big.edges); ok(Date.now() - t0 < 3000 && [...lb.pos.values()].every(p => isFinite(p.x)), 'a hundred nodes lay out in ' + (Date.now() - t0) + ' ms');

const svg = env.mpSvg(m, lay, true, env.sessMinutes(sessions));
ok((svg.match(/marker-end/g) || []).length === 3, 'three arrows for the three directed links');
ok(svg.includes('>Sequel<') && svg.includes('>Same universe<'), 'link labels when there are few links');
ok(svg.includes('data-open="a"') && svg.includes('role="link"') && svg.includes('tabindex="0"') && svg.includes('aria-label="Saga A · Game · Finished · 9.0/10"'), 'nodes open the title, can be focused and are described');
ok(!svg.includes('<script>') && svg.includes('&lt;script&gt;'), 'titles are escaped');
ok(svg.includes('outside this franchise') && svg.includes('mp-hubn') && svg.includes('stroke-dasharray') === false, 'outer nodes and the hub are drawn');
ok(!svg.includes('NaN') && !svg.includes('Infinity'), 'no NaN in the drawing');
env.setZoom(2); ok(env.mpSvg(m, lay, true, env.sessMinutes(sessions)).includes('width:200%'), 'zoom scales the drawing');
env.setZoom(1); const nolab = env.mpSvg(m, lay, false, env.sessMinutes(sessions)); ok((nolab.match(/class="mp-t"/g) || []).length === 1, 'titles can be switched off (the hub keeps its name)');
const rOf = id => +svg.match(new RegExp('data-open="' + id + '"[^>]*>.*?<circle[^>]* r="(\\d+)"'))[1]; ok(rOf('a') > rOf('d'), 'time logged makes a circle bigger: ' + rOf('a') + ' vs ' + rOf('d'));

env.setKey('f:saga'); env.fillMap();
ok(box.innerHTML.includes('6 titles, 4 links between them') && box.innerHTML.includes('A dashed line ties each cluster') && box.innerHTML.includes('The same map as a list'), 'summary and the list version');
env.setKey('f:huge'); env.fillMap(); ok(box.innerHTML.includes('No links between these titles yet') && box.innerHTML.includes('first 80 titles'), 'a franchise without links says so');
env.setKey('f:nope'); env.fillMap(); ok(box.innerHTML.includes('Nothing to map'), 'a missing franchise is handled');
env.setKey('e:z'); const opts = env.mpOptions(); ok(opts[0][0] === 'e:z' && opts[0][1].includes('Around') && opts.some(o => o[0] === 'f:saga') && !opts.some(o => o[0] === 'f:other'), 'options list the franchise maps, plus the title you came from');
const page = env.vMap(); ok(page.includes('id="mpSel"') && page.includes('selected') && page.includes('data-mp-back') && page.includes('data-mpz="1"'), 'page toolbar');
handlers.change({ target: { id: 'mpSel', value: 'f:saga' } }); ok(env.key() === 'f:saga' && box.innerHTML.includes('6 titles'), 'choosing a franchise redraws');
ok(typeof env.VIEWS.map === 'function', 'the map view is registered');
