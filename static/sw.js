/* MediaVault service worker.
   Keeps the app shell (page, styles, script) so the app opens at once, with or without the server, and keeps cover images.
   Bump V whenever this file changes. Library data is not cached here: the app keeps its own copy of the last synced library. */
const SHELL='mv-v6-shell',COVERS='mv-v4-covers',FONTS='mv-fonts-v1';  // covers keep their name, so an app update does not download them all again
const COVERS_MAX=1500;   // the oldest covers go first; a library bigger than this just fetches the odd cover again
let coverPuts=0;
const trimCovers=async()=>{const c=await caches.open(COVERS),ks=await c.keys();for(const k of ks.slice(0,Math.max(0,ks.length-COVERS_MAX)))await c.delete(k)};
const ASSETS=['/','/fonts.css','/style.css','/app.js','/theme.js','/shell.js'];
const SHELL_PATHS=new Set(['/','/index.html','/fonts.css','/style.css','/app.js','/theme.js','/shell.js']);

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(SHELL).then(c=>Promise.allSettled(ASSETS.map(a=>c.add(a)))));
  self.skipWaiting();
});

self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL&&k!==COVERS&&k!==FONTS).map(k=>caches.delete(k)))).then(()=>clients.claim()));
});

self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return;

  // covers: cache-first, they never change once saved
  if(u.pathname.startsWith('/covers/')){
    e.respondWith(caches.open(COVERS).then(async c=>(await c.match(r))||fetch(r).then(x=>{if(x.ok){c.put(r,x.clone());if(++coverPuts%25===0)e.waitUntil(trimCovers())}return x})));
    return;
  }

  // fonts never change under the same name: saved after the first use
  if(u.pathname.startsWith('/fonts/')){
    e.respondWith(caches.open(FONTS).then(async c=>(await c.match(r))||fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x})));
    return;
  }

  // page, styles and script: the saved copy at once, so opening never waits for the server (a phone that has just
  // restarted may not have its VPN up yet). A newer version is fetched afterwards and used the next time.
  if(SHELL_PATHS.has(u.pathname)){
    const key=u.pathname==='/index.html'?'/':u.pathname;
    e.respondWith(caches.match(key,{cacheName:SHELL}).then(m=>m||fetch(r)));
    if(r.mode==='navigate')e.waitUntil(new Promise(done=>setTimeout(done,4000)).then(refresh));  // after this page has read its files
  }
});

// all files or none, so a page is never built from a mix of old and new ones
function refresh(){
  return Promise.all(ASSETS.map(a=>fetch(a,{cache:'no-cache',signal:AbortSignal.timeout(20000)}).then(x=>{if(!x.ok)throw Error(a);return x})))
    .then(all=>caches.open(SHELL).then(c=>Promise.all(all.map((x,i)=>c.put(ASSETS[i],x))))).catch(()=>{});
}
