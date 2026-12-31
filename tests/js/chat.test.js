const path = require('path');
const fs = require('fs');
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'static') + '/app.js', 'utf8');
const a = src.indexOf('/* ---------- chat with the library');
const b = src.indexOf('/* ---------- franchise hub');
let block = src.slice(a, b);
// the harness supplies the few things the panel code leans on
const mk = () => {
  const els = {
    '#chatTx': { value: '', focus() {} },
    '#chatLog': { scrollHeight: 100, scrollTop: 0, clientHeight: 100, innerHTML: '' },
    '#chatLive': { innerHTML: '' },
    '[data-chat-send]': { textContent: 'Send' },
    '#chatAv': { innerHTML: '' }, '#chatFab': { innerHTML: '', setAttribute() {} }, '#chatPanel': {}, '#chatName': {},
  };
  return els;
};
const run = async (name, fetchImpl, check) => {
  const els = mk();
  const env = new Function('els', 'fetchImpl', `
    const document = {documentElement:{dataset:{}}, addEventListener(){}, body:{insertAdjacentHTML(){}}};
    const $ = s => els[s] || null; const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
    const fetch = fetchImpl; let aiChat = true, demo = false, view = 'library', aiOn = false;
    class MutationObserver { observe(){} }
    const calls = []; const API = (p, o) => { calls.push([p, o && o.body]); return Promise.resolve({messages: [{role:'user', text:'old'}]}); };
    ${block}
    return {calls, load: chatLoad, send: chatSend, stop: chatStop, msgs: () => chatMsgs, busy: () => chatBusy, mood: () => chatMood, set: t => { els['#chatTx'].value = t }, els};
  `)(els, fetchImpl);
  env.set('hello there');
  await env.send();
  await check(env, els);
  console.log('ok   ' + name);
};
const stream = (chunks, delayAbort) => async (url, opt) => {
  const enc = new TextEncoder(); let i = 0;
  return { ok: true, headers: { get: () => 'application/x-ndjson' }, body: { getReader: () => ({
    read: async () => {
      if (opt.signal.aborted) { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
      if (delayAbort && i === delayAbort) { await new Promise((_, rej) => opt.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; rej(e); })); }
      return i < chunks.length ? { value: enc.encode(chunks[i++]), done: false } : { done: true };
    } }) } };
};
const assert = (c, m) => { if (!c) { console.log('FAIL ' + m); process.exitCode = 1; } };
(async () => {
  await run('pieces and a line cut in half', stream([
    '{"start":true}\n{"delta":"Hel', 'lo"}\n{"delta":" wor"}\n', '{"delta":"ld! "}\n{"done":true,"sources":[{"id":"m1","title":"X","type":"Game","status":"Finished"}],"name":"A","model":"m"}\n']),
    async (env, els) => { const m = env.msgs(); assert(m.length === 2 && m[1].text === 'Hello world! ' && m[1].sources.length === 1, 'text/sources ' + JSON.stringify(m)); assert(!env.busy() && els['[data-chat-send]'].textContent === 'Send', 'button back to Send'); assert(env.mood() === 'happy', 'mood ' + env.mood()); const sv = env.calls.filter(c => c[0] === 'chat/history'); assert(sv.length === 1 && /Hello world!/.test(sv[0][1]), 'saved once at the end ' + JSON.stringify(sv)); env.load(); await new Promise(r => setTimeout(r, 5)); assert(env.msgs().length === 1 && env.msgs()[0].text === 'old', 'load replaces the conversation with the saved one'); });
  await run('an error line keeps what arrived and says so', stream(['{"start":true}\n{"delta":"Part"}\n{"error":"boom"}\n']),
    (env) => { const m = env.msgs(); assert(m[1].text === 'Part' && m[1].stopped === true && m[2].err === true && /boom/.test(m[2].text), 'kept partial ' + JSON.stringify(m)); assert(env.mood() === 'sorry', 'sorry'); });
  // the Stop test needs a concurrent abort
  const els = mk(); let envS;
  const f = stream(['{"start":true}\n{"delta":"Half"}\n'], 1);
  const env2 = new Function('els', 'fetchImpl', `
    const document = {documentElement:{dataset:{}}, addEventListener(){}, body:{insertAdjacentHTML(){}}};
    const $ = s => els[s] || null; const esc = s => String(s);
    const fetch = fetchImpl; let aiChat = true, demo = false, view = 'library', aiOn = false; class MutationObserver { observe(){} }
    const API = () => Promise.resolve({messages: []});
    ${block}
    return {send: chatSend, stop: chatStop, msgs: () => chatMsgs, busy: () => chatBusy, set: t => { els['#chatTx'].value = t }};
  `)(els, f);
  env2.set('hi'); const p = env2.send();
  await new Promise(r => setTimeout(r, 30)); assert(env2.busy() && els['[data-chat-send]'].textContent === 'Stop', 'button says Stop while writing');
  env2.stop(); await p;
  const m2 = env2.msgs(); assert(m2.length === 2 && m2[1].text === 'Half' && m2[1].stopped === true && !env2.busy(), 'stopped ' + JSON.stringify(m2)); console.log('ok   Stop keeps the partial text');
  await run('a failed request shows the reason', async () => ({ ok: false, status: 503, statusText: 'x', text: async () => 'the model did not answer', headers: { get: () => '' } }),
    (env) => { const m = env.msgs(); assert(m[1].err && /did not answer/.test(m[1].text), 'error shown'); });
  await run('an older server that answers in one piece still works', async () => ({ ok: true, headers: { get: () => 'application/json' }, json: async () => ({ text: 'One piece.', sources: [], name: 'A', model: 'm' }) }),
    (env) => { const m = env.msgs(); assert(m[1].text === 'One piece.', 'plain answer ' + JSON.stringify(m)); });
})();
