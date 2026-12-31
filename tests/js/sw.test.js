const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'static') + '/sw.js', 'utf8');
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const stores = {};
  const caches = { open: async n => { const m = stores[n] = stores[n] || new Map(); return { match: async r => m.get(r.url), put: async (r, x) => { m.delete(r.url); m.set(r.url, x) }, keys: async () => [...m.keys()].map(u => ({ url: u })), delete: async k => m.delete(k.url) }; }, keys: async () => Object.keys(stores) };
  const handlers = {};
  const waits = [];
  const mk = new Function('caches', 'handlers', 'fetchImpl', 'location', 'URL', 'self', 'clients', `
    const fetch = fetchImpl; ${src}; return { trimCovers, COVERS_MAX, SHELL };`);
  const self = { addEventListener: (t, f) => { handlers[t] = f }, skipWaiting() {} };
  const fetchImpl = async () => ({ ok: true, clone() { return this } });
  const api = mk(caches, handlers, fetchImpl, { origin: 'http://x', href: 'http://x/' }, URL, self, { claim: async () => {} });
  ok(api.SHELL === 'mv-v6-shell' && api.COVERS_MAX === 1500, 'shell version bumped, cover cap set');
  const c = await caches.open('mv-v4-covers');
  for (let i = 0; i < 1600; i++) await c.put({ url: 'http://x/covers/' + i + '.jpg' }, {});
  await api.trimCovers();
  const ks = await c.keys();
  ok(ks.length === 1500 && ks[0].url.endsWith('/covers/100.jpg') && ks.at(-1).url.endsWith('/covers/1599.jpg'), 'the oldest hundred covers are dropped, the newest kept');
  await api.trimCovers(); ok((await c.keys()).length === 1500, 'trimming at or under the cap changes nothing');
  // the fetch handler: a cover request is answered and every 25th one triggers a trim
  let trims = 0; const origKeys = c.keys;
  let responded = 0;
  for (let i = 0; i < 50; i++) {
    const ev = { request: { method: 'GET', url: 'http://x/covers/new' + i + '.jpg' }, respondWith: p => { responded++; waits.push(p) }, waitUntil: p => { trims++; waits.push(p) } };
    handlers.fetch(ev);
  }
  await Promise.all(waits); await new Promise(r => setTimeout(r, 50)); await Promise.all(waits);
  ok(responded === 50 && trims === 2, 'every 25th new cover asks for a trim: ' + trims);
  const mCovers = stores['mv-v4-covers']; ok(mCovers.size <= 1500 + 25, 'the cache stays near the cap: ' + mCovers.size);
})();
