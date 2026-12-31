(()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const isoDate=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const TODAY=isoDate(new Date()), THIS_YEAR=new Date().getFullYear();
const HK=!matchMedia('(pointer:coarse)').matches;  /* keyboard hints only where there is a keyboard */
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const SHORT=MONTHS.map(m=>m.slice(0,3));
const TYPES=['Anime','Manga','Manhwa','Manhua','Book','Web novel','Light novel','Game','Movie','TV','Other'];
const STATUSES=['Planned','In progress','On hold','Finished','DNF'];
const HUE={Anime:335,Manga:12,Manhwa:36,Manhua:56,Book:150,'Web novel':175,'Light novel':195,Game:216,Movie:262,TV:288,Other:225};
const hash=s=>[...String(s)].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);
const hue=t=>HUE[t]??(hash(t)%360);
const stc=s=>'st-'+String(s).replace(/ /g,'-');
const NAV=[['overview','Overview','<path d="M3 11l9-8 9 8M5 10v10h14V10"/>'],['log','Log','<path d="M4 6h16M4 12h16M4 18h10"/>'],['library','Library','<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'],['board','Board','<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>'],['discover','Discover','<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'],['insights','Insights','<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],['recap','Recap','<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'],['extras','Extras','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01"/>'],['settings','Settings','<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'],['server','Server','<rect x="4" y="4" width="16" height="7"/><rect x="4" y="13" width="16" height="7"/><path d="M8 7.5h.01M8 16.5h.01"/>'],['backup','Backup','<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/>']];
const INFO={settings:['Settings','How the app looks and behaves.'],server:['Server','What the machine holding your library is doing.'],extras:['Extras','Games and views made from your library.'],overview:['Overview',()=>`What you're into right now, and how ${isAll()?'your whole history':year} is going.`],log:['Log','Everything you consumed, separated by month or approximate era.'],library:['Library','Search and filter your whole collection.'],board:['Board','Drag titles between statuses.'],discover:['Discover','Sequels you are missing, and suggestions based on what you rated highly.'],insights:['Insights','Patterns in what you watch, read and play.'],recap:['Yearly recap','Your year in media, summarised.'],backup:['Backup & import','Export your library or bring in your spreadsheet.']};

const SEED=[
 ['Frieren','Anime','Crunchyroll','Fantasy, Slice of life','Finished','2026-01-05','2026-02-10','28 eps',9.5,'Pacing, music, quiet character moments','Nothing major','','Yes','Yes'],
 ['Hollow Knight','Game','Switch','Metroidvania','Finished','2026-03-02','2026-03-28','41h, 112%',9,'Atmosphere, music, tight combat','Some backtracking, a few unfair bosses','','Yes','Yes'],
 ['Some Isekai Novel','Book','Kindle','Isekai','DNF','2026-05-01','2026-05-09','Ch 8 / 60',3,'Premise','Flat characters, repetitive','Got bored by chapter 8','No','No'],
 ['Disco Elysium','Game','PC','RPG, Detective','Finished','2026-07-04','2026-07-30','24h',9.5,'Writing, voice acting, the skill system','Few save points','','Yes','Yes'],
 ['Dandadan','Anime','Crunchyroll','Action, Comedy','Finished','2026-08-01','2026-08-20','12 eps',8.5,'Animation, chaotic energy','Uneven pacing in the middle','','Maybe','Yes'],
 ['Project Hail Mary','Book','Kindle','Sci-fi','Finished','2026-09-02','2026-09-14','496 pages',9,'Problem solving, the friendship','Nothing','','Yes','Yes'],
 ['Solo Leveling','Manhwa','Webtoon','Action','In progress','2026-11-01','','Ch 120 / 200',8,'Art, power progression','Rushed side characters','','Maybe','Yes'],
 ['Vagabond','Manga','Physical','Seinen, Historical','Planned','','','',  '','','','','','']
].map((r,i)=>norm({id:'ex-'+i,title:'Example: '+r[0],type:r[1],platform:r[2],genres:r[3],status:r[4],started:r[5],finished:r[6],progress:r[7],score:r[8],liked:r[9],disliked:r[10],dropReason:r[11],revisit:r[12],recommend:r[13]}));

function norm(e){
  const g=e.genres;
  const sc=e.score===''||e.score==null||isNaN(Number(e.score))?'':Math.min(10,Math.max(0,Number(e.score)));
  return {id:e.id||uid(),title:String(e.title||'').trim(),type:e.type==='Comics'?'Other':(e.type||'Other'),platform:e.platform||'',
    genres:Array.isArray(g)?g.map(x=>String(x).trim()).filter(Boolean):String(g||'').split(/[,;]/).map(x=>x.trim()).filter(Boolean),
    status:STATUSES.includes(e.status)?e.status:'Planned',started:dateStr(e.started),finished:dateStr(e.finished),release:dateStr(e.release),
    startedApprox:String(e.startedApprox||'').trim(),finishedApprox:String(e.finishedApprox||'').trim(),
    repeats:Math.max(0,Math.floor(Number(e.repeats))||0),ttb:e.ttb===''||e.ttb==null||isNaN(Number(e.ttb))?'':Math.max(0,Number(e.ttb)),progress:String(e.progress||''),score:sc,liked:e.liked||'',disliked:e.disliked||'',dropReason:e.dropReason||'',
    revisit:e.revisit||'',recommend:e.recommend||'',notes:e.notes||'',franchise:e.franchise||'',relatedTitle:e.relatedTitle||'',cover:e.cover||'',
    tags:normTags(e.tags),rank:e.rank===''||e.rank==null||isNaN(Number(e.rank))?'':Number(e.rank),rankAt:e.rankAt===''||e.rankAt==null||isNaN(Number(e.rankAt))?'':Number(e.rankAt),links:Array.isArray(e.links)?e.links.filter(x=>typeof x==='string').slice(0,100):[],postponed:Math.max(0,Math.floor(Number(e.postponed))||0),follow:!!e.follow,igdb:String(e.igdb||''),src:String(e.src||''),srcId:String(e.srcId||''),added:isoTs(e.added),updated:isoTs(e.updated),refreshed:isoTs(e.refreshed)};
}
function uid(){return 'mv-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)}
function isoTs(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(v)?v:''}
function normTags(v){
  const seen=new Set(),out=[];
  (Array.isArray(v)?v:String(v||'').split(/[,;]/)).forEach(x=>{const t=String(x).trim().slice(0,40),k=t.toLowerCase();if(t&&!seen.has(k)){seen.add(k);out.push(t)}});
  return out.slice(0,40);
}
/* A day that exists: 2026-02-31 and 2026-15-42 have the right shape but are not dates (Date would roll them into the next month). */
function realDay(y,m,d){if(m<1||m>12||d<1||y<1)return false;const t=new Date(Date.UTC(2000,m-1,d));t.setUTCFullYear(y);return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d}
function parseDay(s){const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(s||''));return m&&realDay(+m[1],+m[2],+m[3])?m:null}
function dateStr(v){
  if(!v)return '';
  if(v instanceof Date){if(isNaN(v))return '';const t=new Date(v.getTime()+43200000);return t.toISOString().slice(0,10)}
  const m=parseDay(v);return m?m[0]:'';
}
const ts=s=>{const m=parseDay(s);return m?Date.UTC(+m[1],+m[2]-1,+m[3]):null};
const approxYear=s=>{const r=approxInterval(s);return r?r.year:null};  /* same year the statistics use (a range counts in its middle year) */
/* Turn common human approximations into date intervals, never pretend they are exact.
   Supported: 2022, 2022-05, May 2022, Summer 2022, early/mid/late 2022,
   Q1 2022, and year ranges such as 2019-2021. */
function approxInterval(value){
  const s=String(value||'').trim().toLowerCase().replace(/[~≈]/g,'').replace(/\b(around|about|circa|approximately)\b/g,'').trim();
  if(!s)return null;
  let m;
  const mk=(y,mo1,mo2)=>({start:Date.UTC(y,mo1,1),end:Date.UTC(y,mo2+1,1)-864e5,year:y,month:mo1+1});
  {const d=/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(s);   /* date-shaped input is checked as a date, never guessed at: 2026-02-31 and 2026-13 are errors, 2026-02-14 is that day */
   if(d){const y=+d[1],mo=+d[2];if(mo<1||mo>12||(d[3]&&!realDay(y,mo,+d[3])))return null;return d[3]?{start:Date.UTC(y,mo-1,+d[3]),end:Date.UTC(y,mo-1,+d[3]),year:y,month:mo}:mk(y,mo-1,mo-1)}}
  if((m=s.match(/\b(19\d{2}|20\d{2})\s*(?:-|–|—|to)\s*(19\d{2}|20\d{2})\b/))){if(+m[1]>+m[2])return null;return {start:Date.UTC(+m[1],0,1),end:Date.UTC(+m[2]+1,0,1)-864e5,year:Math.floor((+m[1]+ +m[2])/2),month:null}}
  if((m=s.match(/\b(19\d{2}|20\d{2})-(0?[1-9]|1[0-2])\b/)))return mk(+m[1],+m[2]-1,+m[2]-1);
  const months='january february march april may june july august september october november december'.split(' ');
  if((m=s.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+(19\d{2}|20\d{2})\b/)))return mk(+m[2],months.indexOf(m[1]),months.indexOf(m[1]));
  if((m=s.match(/\b(q[1-4])\s*(19\d{2}|20\d{2})\b/))){const q=+m[1][1];return mk(+m[2],(q-1)*3,q*3-1)}
  if((m=s.match(/\b(spring|summer|autumn|fall|winter)\s+(19\d{2}|20\d{2})\b/))){if(m[1]==='winter'){const y=+m[2];return {start:Date.UTC(y-1,11,1),end:Date.UTC(y,2,1)-864e5,year:y,month:null}}  /* winter = December of the year before through February */
    const map={spring:[2,4],summer:[5,7],autumn:[8,10],fall:[8,10]};return {...mk(+m[2],...map[m[1]]),month:null}}
  if((m=s.match(/\b(early|beginning|start|mid|middle|late|end)\s+(19\d{2}|20\d{2})\b/))){const map={early:[0,3],beginning:[0,3],start:[0,3],mid:[4,7],middle:[4,7],late:[8,11],end:[8,11]};return {...mk(+m[2],...map[m[1]]),month:null}}
  if((m=s.match(/\b(19\d{2}|20\d{2})\b/)))return {...mk(+m[1],0,11),month:null};
  return null;
}
const approxMonth=s=>{const r=approxInterval(s);return r&&r.month?r.month:(r&&/\b(spring|summer|autumn|fall|winter|q[1-4]|early|beginning|start|mid|middle|late|end)\b/i.test(String(s))?new Date((r.start+r.end)/2).getUTCMonth()+1:null)};
/* A finish date is kept when a title is moved back (a mis-click must not lose it), but it only counts while the title is Finished or DNF. */
const isDone=e=>e.status==='Finished'||e.status==='DNF';
const evDate=e=>(isDone(e)?e.finished:'')||e.started||'';
const approxText=e=>e.finishedApprox||e.startedApprox||'';
const yearOf=e=>{const f=e.finished||approxInterval(e.finishedApprox);const a=e.started||approxInterval(e.startedApprox);if(e.status==='Finished'||e.status==='DNF'){if(e.finished)return +e.finished.slice(0,4);if(f)return f.year;if(e.started)return +e.started.slice(0,4);return a?a.year:null}if(e.started)return +e.started.slice(0,4);if(a)return a.year;if(e.finished)return +e.finished.slice(0,4);return f?f.year:null};
const hasScore=e=>e.score!==''&&e.score!=null;
function datePoint(exact,approx){if(exact){const t=ts(exact);return t==null?null:{time:t,estimated:false}}const r=approxInterval(approx);return r?{time:Math.round((r.start+r.end)/2),estimated:true}:null}
function daysInfo(e){
  const a=datePoint(e.started,e.startedApprox);if(!a)return null;
  const b=isDone(e)?(e.finished?datePoint(e.finished,''):(e.finishedApprox?datePoint('',e.finishedApprox):null)):(e.status==='In progress'?datePoint(TODAY,''):null);
  if(!b||b.time<a.time)return null;
  return {days:Math.round((b.time-a.time)/864e5),estimated:a.estimated||b.estimated};
}
function daysOf(e){const d=daysInfo(e);return d?d.days:null}
function pctOf(e){
  if(e.status==='Finished')return 100;
  const m=/(\d+(?:[.,]\d+)?)\s*(?:\/|of)\s*(\d+(?:[.,]\d+)?)/i.exec(e.progress||'');
  if(!m)return null;const a=parseFloat(m[1].replace(',','.')),b=parseFloat(m[2].replace(',','.'));
  return b>0?Math.min(100,a/b*100):null;
}
function bumpProgress(e,by=1){
  const s=e.progress||'';
  let m=/(\d+)(?=\s*(?:\/|of)\s*\d+)/i.exec(s);
  if(!m){const all=[...s.matchAll(/\d+/g)];m=all[all.length-1]}
  if(!m)return false;
  const t=/(?:\/|of)\s*(\d+)/i.exec(s);
  if(t&&+m[0]>=+t[1])return false;
  e.progress=s.slice(0,m.index)+(t?Math.min(+t[1],+m[0]+by):+m[0]+by)+s.slice(m.index+m[0].length);
  return true;
}
const tier=s=>s>=9?'Masterpiece':s>=8?'Great':s>=7?'Good':s>=5?'Mixed':'Bad';
const avg=l=>{const x=l.filter(hasScore).map(e=>+e.score);return x.length?x.reduce((a,b)=>a+b,0)/x.length:null};
const f1=v=>v==null?'–':v.toFixed(1);
const fmtD=s=>{if(!s)return '';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return `${SHORT[+m[2]-1]} ${+m[3]}${+m[1]!==THIS_YEAR?' '+m[1]:''}`};
const fmtStart=e=>e.started?fmtD(e.started):(e.startedApprox||'');
const fmtFinish=e=>isDone(e)?(e.finished?fmtD(e.finished):(e.finishedApprox||'')):(e.status==='In progress'?'now':'');
const stars=s=>hasScore(s)?`<span class="stars" style="--p:${s.score*10}%" aria-hidden="true">★★★★★</span>`:'';
const chip=t=>`<span class="chip" style="--h:${hue(t)}">${esc(t)}</span>`;
const pill=s=>`<span class="pill ${stc(s)}">${esc(s)}</span>`;
const scoreEl=e=>hasScore(e)?`<span class="score num">${stars({score:e.score/1})}${(+e.score).toFixed(1)}</span>`:'<span class="muted">–</span>';

/* ---------- state + persistence (server API) ---------- */
let entries=[],demo=true,view='overview',year=THIS_YEAR,logYear=THIS_YEAR,logDesc=true;
let F={q:'',type:'',status:'',tag:'',sort:'recent'};
let settings={},hist=[],sBase=new Map(),setDirty=false,settingsOk=false;   /* sBase: what the server last confirmed, key by key */
let pending=0,chain=Promise.resolve(),syncMode='ok',undoItem=null;
let needHist=false,snapFail=false,syncBusy=false,syncAt=0;
const lastSt=new Map();  /* id -> status as last loaded or sent: history only changes when a status does */
const noteSt=e=>{if(lastSt.get(e.id)!==e.status){lastSt.set(e.id,e.status);needHist=true}};
const seedSt=()=>{lastSt.clear();entries.forEach(e=>lastSt.set(e.id,e.status))};
const dirty=new Map();  /* id -> 'put' | 'del': changes the server has not confirmed yet */
const dver=new Map(),bump=id=>{const v=(dver.get(id)||0)+1;dver.set(id,v);return v};  /* per-entry edit counter: a save only clears "unsaved" if nothing newer was queued meanwhile */
/* Unconfirmed changes are also kept on this device, one key each, so closing the app does not lose them.
   A key is removed only when the server confirms the change, or the change is refused as out of date. */
const OUT='mv.out:',stampOf=new Map();let outFull=false;
function outWrite(id){
  const k=dirty.get(id);if(!k)return;const e=k==='put'&&entries.find(x=>x.id===id);if(k==='put'&&!e)return;
  try{localStorage.setItem(OUT+'e:'+id,JSON.stringify(k==='put'?{e}:{base:stampOf.get(id)||''}))}
  catch(er){if(!outFull){outFull=true;toast('This device is full: keep the app open until changes are saved.')}}
}
dirty.set=function(id,k){Map.prototype.set.call(this,id,k);queueMicrotask(()=>outWrite(id));return this};
dirty.delete=function(id){try{localStorage.removeItem(OUT+'e:'+id)}catch(e){}return Map.prototype.delete.call(this,id)};
function outRead(){
  const l=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(OUT+'e:'))try{l.push([k.slice(OUT.length+2),JSON.parse(localStorage.getItem(k))])}catch(e){}}}catch(e){}
  return l;
}
/* Send what an earlier visit could not. `server` is the library just fetched: anything changed elsewhere since wins. */
function outReplay(server){
  const cur=new Map(server.map(e=>[e.id,e])),puts=[],dels=[];let skipped=0;
  outRead().forEach(([id,v])=>{
    if(dirty.has(id))return;const now=cur.get(id);
    if(v.e){
      if(!now&&v.e.updated){skipped++;dirty.delete(id);return}  /* deleted on another device */
      const e=norm(v.e),i=entries.findIndex(x=>x.id===id);if(i>=0)entries[i]=e;else entries.push(e);puts.push(e);
    }else if(!now)dirty.delete(id);
    else if((now.updated||'')!==v.base){skipped++;dirty.delete(id)}  /* edited elsewhere after we deleted it */
    else{entries=entries.filter(x=>x.id!==id);dels.push(id)}
  });
  puts.forEach(e=>persist(e));dels.forEach(unpersist);
  if(skipped)toast(`${skipped} unsaved change${skipped===1?' was':'s were'} out of date and not applied.`);
}
/* offline: show the unsent changes on top of the saved copy, and send them once the server answers */
let outWaiting=false;
function outShow(){
  entries.forEach(e=>stampOf.set(e.id,e.updated||''));
  outRead().forEach(([id,v])=>{const i=entries.findIndex(x=>x.id===id);outWaiting=true;
    if(!v.e){if(i>=0)entries.splice(i,1)}else if(i>=0)entries[i]=norm(v.e);else entries.push(norm(v.e))});
}
setInterval(async()=>{if(pending||stale)return;if(outWaiting){try{const l=await API('entries');outWaiting=false;outReplay(l);render()}catch(e){return}}if(outKeys('l:').length||outKeys('c:').length)outFlush()},30000);
function outSettings(){try{return JSON.parse(localStorage.getItem(OUT+'s'))}catch(e){return null}}
const dl=true;
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
/* Offline copy of the library. Uploaded cover images (data: URIs) are left out so it stays small, and a failed write is
   reported once instead of silently leaving an old copy in place. */
function saveSnap(list){
  list.forEach(e=>stampOf.set(e.id,e.updated||''));
  try{localStorage.setItem('mv.snap',JSON.stringify(list.map(e=>typeof e.cover==='string'&&e.cover.startsWith('data:')?{...e,cover:''}:e)));
    localStorage.setItem('mv.snapAt',String(Date.now()));snapFail=false}
  catch(er){if(!snapFail){snapFail=true;toast('Could not keep an offline copy: browser storage is full.')}}
}
async function API(path,opt={}){
  const r=await fetch('/api/'+path,{...opt,headers:{'X-MV':'1','Content-Type':'application/json'}});
  if(!r.ok){const t=await r.text(),er=new Error(t.slice(0,200)||r.statusText);er.status=r.status;
    if(r.status===409){try{er.data=JSON.parse(t)}catch(x){}}  /* conflict body carries the server's copy of the entry */
    throw er}
  return r.json();
}
function setSync(s){
  const T={ok:vaultRail(),saving:['Saving…','One moment'],error:[dirty.size?dirty.size+' unsaved change'+(dirty.size===1?'':'s'):'Server unreachable',dirty.size?'Click here to retry':'Changes are not being saved']};
  $('#syncDot').className='dot '+(s==='ok'?'':s);$('#syncT').textContent=T[s][0];$('#syncS').textContent=T[s][1];
  syncMode=s;const bx=document.querySelector('.sync');if(bx){bx.dataset.err=s==='error'&&dirty.size?'1':'';bx.dataset.act=bx.dataset.err?'sync-retry':''}
}
function qWrite(fn){
  pending++;setSync('saving');
  chain=chain.then(fn).then(()=>{syncMode='ok'},err=>{console.warn(err);syncMode='error';toast('Could not save to the server.','Retry',retryDirty)}).then(()=>{pending--;if(!pending){setSync(syncMode);if(needHist){needHist=false;histRefresh(true)}if(syncMode==='ok'&&dirty.size)retryDirty()}});
}
const cloneEntry=e=>JSON.parse(JSON.stringify(e));
const live=id=>entries.find(x=>x.id===id);
const takeStamps=(id,st)=>{const t=live(id);if(t&&st){t.added=st.added||t.added||'';t.updated=st.updated||'';stampOf.set(id,t.updated);outWrite(id)}};
/* quiet: the write is bookkeeping (a refresh, a link), so "last changed" is not moved. */
/* The server holds a newer version of this entry (changed on another device): take it instead of overwriting it. */
function takeConflict(id,cur){
  const i=entries.findIndex(x=>x.id===id),old=i>=0?entries[i]:null;
  if(i>=0){entries[i]=norm(cur);lastSt.set(id,entries[i].status)}
  dirty.delete(id);
  toast(`“${(old||cur).title}” was changed on another device. Your edit was not applied.`);
  render();
}
function persist(e,quiet){dirty.set(e.id,'put');noteSt(e);const v=bump(e.id);qWrite(async()=>{let r;try{r=await API('entries/'+encodeURIComponent(e.id)+(quiet?'?quiet=1':''),{method:'PUT',body:JSON.stringify(cloneEntry(e))})}catch(er){if(er.status===409&&er.data&&er.data.current){takeConflict(e.id,er.data.current);return}throw er}if(dirty.get(e.id)==='put'&&dver.get(e.id)===v)dirty.delete(e.id);if(r&&r.updated!==undefined)takeStamps(e.id,r)})}
/* Whatever the server did not confirm is sent again: from the toast, by clicking the sync box, after the next
   successful save, and every 30 seconds. Writes are idempotent, so retrying is always safe. */
function retryDirty(){
  if(setDirty)saveSettings();   /* settings are retried too, not only entries */
  if(!dirty.size)return;const puts=[],dels=[];
  dirty.forEach((k,id)=>{if(k==='del')dels.push(id);else{const e=live(id);if(e)puts.push(e);else dirty.delete(id)}});
  puts.forEach(e=>persist(e));dels.forEach(unpersist);  /* one request each, so a change made on another device meanwhile is detected (409), not overwritten */
}
setInterval(()=>{if((dirty.size||setDirty)&&!pending)retryDirty()},30000);
/* Settings are sent as a merge: only the keys this device changed, so a stale copy here can never erase what another device saved,
   and a failed first load (settings = {}) can never wipe the stored settings. */
function saveSettings(){
  setDirty=true;const set={},del=[];
  Object.keys(settings).forEach(k=>{if(sBase.get(k)!==JSON.stringify(settings[k]))set[k]=settings[k]});
  sBase.forEach((j,k)=>{if(!(k in settings))del.push(k)});
  lsSet(OUT+'s',JSON.stringify({set,del}));
  qWrite(sendSettings);
}
async function sendSettings(){
  if(!settingsOk){   /* the first load failed: fetch what the server has and put our changes on top of it */
    const st=await API('settings');if(!st||typeof st!=='object'||Array.isArray(st))throw Error('settings unreadable');
    const mine=settings;settings={...st,...mine};sBase=new Map(Object.entries(st).map(([k,v])=>[k,JSON.stringify(v)]));settingsOk=true;
  }
  const set={},del=[];
  Object.keys(settings).forEach(k=>{if(sBase.get(k)!==JSON.stringify(settings[k]))set[k]=settings[k]});
  sBase.forEach((j,k)=>{if(!(k in settings))del.push(k)});
  if(!Object.keys(set).length&&!del.length){setDirty=false;try{localStorage.removeItem(OUT+'s')}catch(e){}return}
  const r=await API('settings/merge',{method:'POST',body:JSON.stringify({set,del})});
  if(r&&r.settings&&typeof r.settings==='object'){
    Object.keys(r.settings).forEach(k=>{if(!(k in set)&&sBase.get(k)===JSON.stringify(settings[k]))settings[k]=r.settings[k]});   /* keys we did not touch: take what another device saved */
    sBase=new Map(Object.entries(r.settings).map(([k,v])=>[k,JSON.stringify(v)]));
  }
  setDirty=false;try{localStorage.removeItem(OUT+'s')}catch(e){}
}
function unpersist(id){dirty.set(id,'del');needHist=true;const v=bump(id);qWrite(async()=>{await API('entries/'+encodeURIComponent(id),{method:'DELETE'});if(dirty.get(id)==='del'&&dver.get(id)===v)dirty.delete(id)})}
/* Many changes at once: one request per 200 entries (one disk save each) instead of one per entry. */
function persistMany(list,del=[],quiet=false){
  const puts=list.map(cloneEntry);
  puts.forEach(e=>{dirty.set(e.id,'put');noteSt(e)});del.forEach(id=>{dirty.set(id,'del');needHist=true});
  const vs=new Map();puts.forEach(e=>vs.set(e.id,bump(e.id)));del.forEach(id=>vs.set(id,bump(id)));
  const ok=(id,k)=>{if(dirty.get(id)===k&&dver.get(id)===vs.get(id))dirty.delete(id)};
  qWrite(async()=>{
    try{
      for(let i=0;i<puts.length;i+=200){const part=puts.slice(i,i+200),r=await API('batch',{method:'POST',body:JSON.stringify({put:part,quiet})});part.forEach(e=>ok(e.id,'put'));if(r&&r.stamps)Object.entries(r.stamps).forEach(([id,st])=>takeStamps(id,st))}
      for(let i=0;i<del.length;i+=500){await API('batch',{method:'POST',body:JSON.stringify({delete:del.slice(i,i+500)})});del.slice(i,i+500).forEach(id=>ok(id,'del'))}
    }catch(err){ /* server without /api/batch, or a batch it refused: fall back to one request per entry */
      for(const e of puts)if(dirty.get(e.id)==='put'){await API('entries/'+encodeURIComponent(e.id)+(quiet?'?quiet=1':''),{method:'PUT',body:JSON.stringify(e)});ok(e.id,'put')}
      for(const id of del)if(dirty.get(id)==='del'){await API('entries/'+encodeURIComponent(id),{method:'DELETE'});ok(id,'del')}
    }
  });
}
/* While the saved copy is on screen and the server has not answered yet, nothing may be edited: saving on top of old data
   could undo a change made on another device. Moving between pages, scrolling and searching still work. */
let stale=false;
['click','pointerdown','mousedown','touchstart','keydown','change','submit','dragstart','dragover','drop','contextmenu'].forEach(type=>window.addEventListener(type,ev=>{
  if(!stale||ev.key==='Tab')return;
  const t=ev.target;if(t&&t.closest&&t.closest('a[href^="#"],[data-navmore],#q,#skinSel,[data-act="theme"]'))return;
  ev.stopImmediatePropagation();
  if(type!=='touchstart')ev.preventDefault();  /* preventing touchstart would also block scrolling */
  if(type==='click')toast('Still syncing. Try again in a moment.');
},{capture:true,passive:false}));
const asSettings=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
async function boot(){
  const th=lsGet('mv.theme');if(th)document.documentElement.dataset.theme=th;
  buildNav();buildForm();
  {const s=lsGet('mv.start');if(!location.hash&&s&&s!=='overview'&&isView(s))history.replaceState(null,'','#'+s)}
  let snap=null;try{snap=JSON.parse(lsGet('mv.snap'))}catch(e){}
  if(!Array.isArray(snap)||!snap.length)snap=null;
  /* show the saved copy straight away (not for the "Add title" shortcut, which opens a form) */
  if(snap&&location.hash!=='#add'){
    stale=true;entries=snap.map(norm);demo=false;
    try{settings=asSettings(JSON.parse(lsGet('mv.setSnap')))}catch(e){settings={}}
    route();$('#syncT').textContent='Syncing…';$('#syncS').textContent='Showing the saved copy';
  }
  const early=stale,opt=()=>early?{signal:AbortSignal.timeout(20000)}:{};  /* never stay locked on a server that hangs */
  const [en,st,hi]=await Promise.allSettled([API('entries',opt()),API('settings',opt()),API('history',opt()),loadLogs()]);
  if(en.status==='fulfilled'){const list=en.value;entries=list.map(norm);demo=!entries.length;if(demo)entries=SEED.slice();setSync('ok');if(!demo){saveSnap(list);seedSt()}}
  else if(snap){entries=snap.map(norm);demo=false;setSync('error');toast('Offline: showing the library as of '+((+lsGet('mv.snapAt'))?new Date(+lsGet('mv.snapAt')).toLocaleDateString():'its last sync')+'.','Retry',()=>location.reload())}
  else{entries=SEED.slice();demo=true;setSync('error')}
  if(st.status==='fulfilled'){settings=asSettings(st.value);sBase=new Map(Object.entries(settings).map(([k,v])=>[k,JSON.stringify(v)]));settingsOk=true;lsSet('mv.setSnap',JSON.stringify(settings))}
  else{settings={};settingsOk=false}
  aiStatusLoad();
  hist=hi.status==='fulfilled'&&Array.isArray(hi.value)?hi.value:[];
  stale=false;
  if(en.status==='fulfilled'){if(demo&&outRead().some(x=>x[1].e)){entries=[];demo=false}outReplay(en.value);outFlush()}
  else if(snap)outShow();
  const os=outSettings();if(os){Object.assign(settings,os.set);os.del.forEach(k=>delete settings[k]);saveSettings()}
  if(!early)route();
  else if(document.activeElement&&document.activeElement.id==='q')fillLib();  /* do not rebuild the box being typed in */
  else{render();if(view==='insights'||view==='overview')histRefresh(false)}
  loadAlerts();shareIn();
}

/* ---------- helpers: lists ---------- */
function yearsList(){const s=new Set([THIS_YEAR]);entries.forEach(e=>{const y=yearOf(e);if(y)s.add(y)});return [...s].sort((a,b)=>b-a)}
const yearSel=(id,cur,all)=>`<select class="field" id="${id}" aria-label="Year">${all?`<option value="all" ${cur==='all'?'selected':''}>All time</option>`:''}${yearsList().map(y=>`<option ${y===cur?'selected':''}>${y}</option>`).join('')}</select>`;
const sortKey=e=>evDate(e)||(approxYear(approxText(e))?`${approxYear(approxText(e))}-00-00`:(approxText(e)?`0000-${approxText(e)}`:''));
/* search by meaning: the server ranks titles by how close their description is to what was typed */
let aiOn=false,aiChat=false,aiQ='',aiHit=new Map(),aiT=0;
async function aiRun(){
  const q=F.q.trim().toLowerCase();if(!F.ai||!q)return;
  try{const r=await API('ai/search?q='+encodeURIComponent(q));if(F.q.trim().toLowerCase()!==q)return;aiHit=new Map(r.items.map((x,i)=>[x.id,i]));aiQ=q;fillLib()}
  catch(e){toast('Search by meaning is not available right now.');F.ai=false;render()}
}
function filtered(){
  const q=F.q.trim().toLowerCase(),ai=F.ai&&q&&aiQ===q&&aiHit.size>0;
  let a=entries.filter(e=>(!q||ai||[e.title,e.platform,e.franchise,e.notes,e.startedApprox,e.finishedApprox,e.genres.join(' '),e.tags.join(' ')].join(' ').toLowerCase().includes(q))&&(!F.type||e.type===F.type)&&(!F.status||e.status===F.status)&&(!F.tag||hasTag(e,F.tag))&&(F.rated!=='no'||!hasScore(e))&&(!F.age||plannedOver(e,F.age))&&(F.date!=='none'||(!e.started&&!e.finished&&!e.startedApprox&&!e.finishedApprox)));
  const s=F.sort;
  a.sort((x,y)=>s==='title'?x.title.localeCompare(y.title):s==='score'?((hasScore(y)?+y.score:-1)-(hasScore(x)?+x.score:-1)):s==='added'?(y.added||'').localeCompare(x.added||''):s==='addedold'?(x.added||'~').localeCompare(y.added||'~'):s==='changed'?(y.updated||'').localeCompare(x.updated||''):s==='oldest'?sortKey(x).localeCompare(sortKey(y)):sortKey(y).localeCompare(sortKey(x)));
  if(ai){a=a.filter(e=>aiHit.has(e.id));a.sort((x,y)=>aiHit.get(x.id)-aiHit.get(y.id))}
  return a;
}
function libBar(extra){
  return filterBar(extra).replace('class="bar-tools"',`class="bar-tools lib${fxOpen?' more':''}"`)
    .replace('<div class="agrp">',`<div class="agrp"><button type="button" class="btn" data-fx aria-expanded="${fxOpen}">${fxLabel()}</button>`);
}
function filterBar(extra=''){
  const types=[...new Set(entries.map(e=>e.type))].sort(),tg=allTags();
  return `<div class="bar-tools"><input class="field search" id="q" type="search" aria-label="Search your library" placeholder="Search titles, genres, platforms, eras${HK?'  ( / )':''}" value="${esc(F.q)}">${aiOn&&view==='library'?`<button type="button" class="btn ${F.ai?'primary':''}" data-ai aria-pressed="${!!F.ai}" title="Find titles by what they are about, not just their words">Meaning</button>`:''}${aiChat&&view==='library'?`<button type="button" class="btn" data-ask title="Describe what you want to see in your own words">Ask</button>`:''}
  <div class="fgrp"><select class="field" id="fltType" aria-label="Type"><option value="">All types</option>${types.map(t=>`<option ${F.type===t?'selected':''}>${esc(t)}</option>`).join('')}</select>
  <select class="field" id="fltStat" aria-label="Status"><option value="">All statuses</option>${STATUSES.map(s=>`<option ${F.status===s?'selected':''}>${s}</option>`).join('')}</select>
  ${tg.length?`<select class="field" id="fltTag" aria-label="List or tag"><option value="">All lists</option>${tg.map(([t])=>`<option ${F.tag&&F.tag.toLowerCase()===t.toLowerCase()?'selected':''}>${esc(t)}</option>`).join('')}</select>`:''}<select class="field" id="fltDate" aria-label="Dates"><option value="">Any date</option><option value="none" ${F.date==='none'?'selected':''}>No date yet</option></select></div><div class="agrp">${extra}<button type="button" class="btn ${selMode?'primary':''}" data-act="selmode" ${demo?'disabled':''}>${selMode?'Done selecting':'Select'}</button></div></div>`;
}
const cover=(e,big=true,eager=false)=>`<div class="cover" style="--h:${hue(e.type)}">${e.cover?`<img src="${esc(e.cover)}" alt="" decoding="async" ${eager?'fetchpriority="high"':'loading="lazy"'} data-cv>`:`<div class="ph">${esc((e.title.replace(/^Example:\s*/,'')[0]||'?').toUpperCase())}</div>`}${big?chip(e.type):''}</div>`;
/* wide artwork: replaces the inline onload attribute so the page's CSP can forbid inline script */
document.addEventListener('load',ev=>{const i=ev.target;if(i&&i.tagName==='IMG'&&i.hasAttribute('data-cv'))i.classList.toggle('wide',i.naturalWidth>i.naturalHeight*1.1)},true);
const demoBanner=()=>demo?`<div class="banner"><span><b>These are example entries.</b> Add your first title to start your own log.</span><button class="btn primary" data-act="add">+ Add title</button></div>`:'';

/* ---------- charts ---------- */
function barChart(vals,labels,{fmt=v=>v,h=150}={}){
  const W=540,L=26,R=6,T=18,B=22,max=Math.max(1,...vals),step=(W-L-R)/vals.length,bw=Math.min(30,step*.62);
  const ticks=max<=4?Array.from({length:max+1},(_,i)=>i):[0,Math.round(max/2),max];
  let g='';
  ticks.forEach(t=>{const y=T+(h-T-B)*(1-t/max);g+=`<line class="gl" x1="${L}" x2="${W-R}" y1="${y}" y2="${y}"/><text x="${L-6}" y="${y+4}" text-anchor="end">${t}</text>`});
  vals.forEach((v,i)=>{
    const x=L+step*i+(step-bw)/2,bh=(h-T-B)*v/max,y=h-B-bh;
    if(v>0)g+=`<rect class="bar" x="${x}" y="${y}" width="${bw}" height="${bh}" rx="3"/><text class="vl" x="${x+bw/2}" y="${y-5}" text-anchor="middle">${fmt(v)}</text>`;
    g+=`<text x="${x+bw/2}" y="${h-6}" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Bar chart">${g}</svg>`;
}
function donut(counts){
  const tot=counts.reduce((a,c)=>a+c[1],0);if(!tot)return '<div class="empty">No data yet.</div>';
  let acc=0,segs='';
  counts.forEach(([t,n])=>{const p=n/tot*100;segs+=`<circle cx="21" cy="21" r="15.915" style="--h:${hue(t)};stroke:hsl(var(--h) var(--ms) var(--dl))" stroke-dasharray="${Math.max(.1,p-.5).toFixed(2)} ${(100-Math.max(.1,p-.5)).toFixed(2)}" stroke-dashoffset="${25-acc}"/>`;acc+=p});
  return `<div class="donut"><svg viewBox="0 0 42 42" role="img" aria-label="Entries by type">${segs}<text x="21" y="22.5" text-anchor="middle" style="fill:var(--fg);font:700 8px var(--f-display)">${tot}</text></svg>
  <div class="legend" style="flex:1;min-width:130px">${counts.map(([t,n])=>`<div style="--h:${hue(t)}"><i></i>${esc(t)}<b class="num">${n}</b></div>`).join('')}</div></div>`;
}
/* Streaks and pace come from logged sessions only (not from start/finish ranges), so they start counting from the day you began logging. */
const ISO_D=/^\d{4}-\d{2}-\d{2}$/,utcDay=d=>Date.parse(d+'T00:00:00Z'),fmtN=n=>Number.isInteger(n)?String(n):n.toFixed(1);
function streaks(){
  const days=[...new Set(sessions.filter(s=>ISO_D.test(s.d||'')&&live(s.e)).map(s=>s.d))].sort();
  let best=0,run=0,prev=null,bestEnd='';
  days.forEach(d=>{const t=utcDay(d);run=prev!=null&&t-prev===864e5?run+1:1;prev=t;if(run>best){best=run;bestEnd=d}});
  const last=days[days.length-1],cur=last&&(utcDay(TODAY)-utcDay(last))/864e5<=1?run:0;  /* a streak survives until the end of the day after your last session */
  return {best,bestEnd,cur,active:days.length,days};
}
const PACE_KIND={watch:['Watching','eps'],read:['Reading','ch'],play:['Playing','h']};
function paceRows(){
  const t0=utcDay(TODAY),acc={watch:[0,0],read:[0,0],play:[0,0]};
  sessions.forEach(s=>{
    const e=live(s.e);if(!e||!ISO_D.test(s.d||''))return;
    const k=kindFor(e.type),u=PACE_KIND[k][1];let n=+s.n||0;
    if(k==='play'){if(s.u==='min')n/=60;else if(s.u!=='h')return}else if(s.u!==u)return;
    const ago=(t0-utcDay(s.d))/864e5;if(ago<0||ago>27)return;
    acc[k][1]+=n;if(ago<=6)acc[k][0]+=n;
  });
  return Object.entries(acc).map(([k,[w,m]])=>({k,label:PACE_KIND[k][0],unit:PACE_KIND[k][1],week:w,avg:m/4}));
}
function streakPanel(){
  if(!sessions.length)return `<div class="panel" style="margin-bottom:14px"><h3>Streaks and pace</h3><div class="empty">Log sessions (the +1 button does it) to see streaks and weekly pace.</div></div>`;
  const st=streaks(),rows=paceRows().filter(r=>r.week||r.avg);
  return `<div class="panel" style="margin-bottom:14px"><h3>Streaks and pace <small>from logged sessions</small></h3>
    <div class="facts"><div class="fact"><small>Current streak</small><b class="num">${st.cur} day${st.cur===1?'':'s'}</b></div>
    <div class="fact"><small>Longest streak</small><b class="num">${st.best} day${st.best===1?'':'s'}</b></div>
    <div class="fact"><small>Days logged</small><b class="num">${st.active}</b></div></div>
    ${rows.map(r=>`<div class="rank"><div><b>${r.label}</b><span class="muted" style="font-size:12px">this week ${fmtN(+r.week.toFixed(1))} ${r.unit} · 4-week average ${fmtN(+r.avg.toFixed(1))} ${r.unit}/week</span></div></div>`).join('')||'<p class="hint">No sessions in the last 4 weeks.</p>'}
    <p class="hint">Watching counts episodes, reading counts chapters, playing counts hours. Pages and other units are not mixed in.</p></div>`;
}
function heat(y){
  const cnt={};
  entries.forEach(e=>{
    const a=ts(e.started);if(a==null)return;
    if((e.status==='Finished'||e.status==='DNF')&&!e.finished)return;
    let b=isDone(e)&&e.finished?ts(e.finished):(e.status==='In progress'?ts(TODAY):a);if(b==null||b<a)b=a;
    for(let t=a,i=0;t<=b&&i<400;t+=864e5,i++){const d=new Date(t);if(d.getUTCFullYear()===y){const k=d.toISOString().slice(0,10);cnt[k]=(cnt[k]||0)+1}}
  });
  {const sd={};sessions.forEach(s=>{if(s.d&&+s.d.slice(0,4)===y&&live(s.e))(sd[s.d]=sd[s.d]||new Set()).add(s.e)});Object.entries(sd).forEach(([k,v])=>{cnt[k]=(cnt[k]||0)+v.size*2})}  /* days you really played, read or watched weigh more than the stretch between start and finish */
  const first=new Date(Date.UTC(y,0,1)),off=(first.getUTCDay()+6)%7,S=13,G=3;
  let cells='',months='',lastM=-1;
  for(let i=0;i<366;i++){
    const d=new Date(Date.UTC(y,0,1+i));if(d.getUTCFullYear()!==y)break;
    const col=Math.floor((i+off)/7),row=(i+off)%7,k=d.toISOString().slice(0,10),c=cnt[k]||0,l=Math.min(4,c);
    if(d.getUTCMonth()!==lastM&&row<7){lastM=d.getUTCMonth();months+=`<text x="${col*(S+G)}" y="10">${SHORT[lastM]}</text>`}
    cells+=`<rect x="${col*(S+G)}" y="${row*(S+G)+16}" width="${S}" height="${S}" style="fill:color-mix(in srgb,var(--accent) ${l*25}%,var(--surface2))"><title>${k}: ${c} active</title></rect>`;
  }
  const W=54*(S+G);
  return `<div class="hm"><svg class="chart" style="min-width:640px" viewBox="0 0 ${W} ${7*(S+G)+18}" role="img" aria-label="Activity calendar for ${y}">${months}${cells}</svg></div>`;
}
const monthCounts=y=>{const a=Array(12).fill(0);entries.forEach(e=>{if(e.status!=='Finished')return;if(e.finished&&(y==='all'||+e.finished.slice(0,4)===y))a[+e.finished.slice(5,7)-1]++;else if(!e.finished&&(y==='all'||approxYear(e.finishedApprox)===y)){const m=approxMonth(e.finishedApprox);if(m)a[m-1]++}});return a};
const countBy=(list,fn)=>{const m={};list.forEach(e=>{const k=fn(e);if(k)m[k]=(m[k]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
function lb(rows,max,fmt){return rows.map(([k,n,extra])=>`<div class="lb"><span>${esc(k)}</span><div class="tr"><i style="width:${n/Math.max(1,max)*100}%"></i></div><b class="num">${fmt?fmt(n,extra):n}</b></div>`).join('')}

/* ---------- all-time stats ---------- */
const isAll=()=>year==='all',yLab=()=>isAll()?'all time':String(year);
const inYear=e=>isAll()||yearOf(e)===year;
const numIn=(s,re)=>{const m=re.exec(String(s||''));return m?parseFloat(m[1]):0};
const med=a=>{if(!a.length)return null;const q=[...a].sort((x,y)=>x-y),m=q.length>>1;return q.length%2?q[m]:(q[m-1]+q[m])/2};
const READ=['Manga','Manhwa','Manhua','Light novel','Web novel'];
function volume(list){
  const v={eps:0,movies:0,ch:0,pages:0,hrs:0};
  list.forEach(e=>{
    if(e.status==='Planned')return;const p=e.progress||'';
    if(e.type==='Anime'){const m=1+(e.repeats||0);if(/movie/i.test(p))v.movies+=m;else v.eps+=numIn(p,/(\d+)(?:\s*\/\s*\d+)?\s*eps?/i)*m}
    else if(READ.includes(e.type))v.ch+=(numIn(p,/(\d+)(?:\s*\/\s*\d+)?\s*ch/i)||numIn(p,/ch\.?\s*(\d+)/i))*(1+(e.repeats||0));
    else if(e.type==='Book'&&e.status==='Finished')v.pages+=numIn(p,/(\d+)\s*pages?/i)*(1+(e.repeats||0));
    else if(e.type==='Game')v.hrs+=numIn(p,/(\d+(?:\.\d+)?)\s*h\b/i);
  });
  return v;
}
const dated=c=>{const i=c.labels.indexOf('n/a');return i<0?c:{labels:c.labels.slice(0,i),vals:c.vals.slice(0,i)}};
function yearFinCounts(){
  const ys=[...new Set(entries.map(yearOf).filter(Boolean))].sort(),un=entries.filter(e=>e.status==='Finished'&&yearOf(e)==null).length;
  const labels=ys.map(String),vals=ys.map(y=>entries.filter(e=>e.status==='Finished'&&yearOf(e)===y).length);
  if(un){labels.push('n/a');vals.push(un)}
  return {labels,vals};
}
const monthPanel=()=>`<div class="panel"><h3>Finished per month <small>${isAll()?'all years combined':year+' · approximate periods placed by midpoint'}</small></h3>${barChart(monthCounts(year),SHORT)}</div>`;
const yearPanel=()=>{const c=yearFinCounts();return `<div class="panel"><h3>Finished per year <small>n/a = no date yet</small></h3>${c.vals.length?barChart(c.vals,c.labels):'<div class="empty">No data yet.</div>'}</div>`};
function yearTable(){
  const ys=[...new Set(entries.map(yearOf).filter(Boolean))].sort((a,b)=>b-a);
  const row=(label,l)=>{const f=l.filter(e=>e.status==='Finished'),d=l.filter(e=>e.status==='DNF'),t=countBy(f,e=>e.type)[0];
    return `<tr><td>${label}</td><td class="r num">${f.length}</td><td class="r num">${d.length}</td><td class="r num">${f1(avg(l))}</td><td>${t?esc(t[0])+' ('+t[1]+')':'–'}</td></tr>`};
  const und=entries.filter(e=>e.status!=='Planned'&&yearOf(e)==null);
  const body=ys.map(y=>row(y,entries.filter(e=>yearOf(e)===y))).join('')+(und.length?row('No date yet',und):'');
  return `<div class="panel" style="margin-bottom:14px"><h3>Year by year</h3><div class="tw"><table><thead><tr><th>Year</th><th class="r">Finished</th><th class="r">Dropped</th><th class="r">Avg score</th><th>Top type</th></tr></thead><tbody>${body||'<tr><td colspan="5" class="muted">No data yet.</td></tr>'}</tbody></table></div></div>`;
}
function lifeFacts(){
  const fin=entries.filter(e=>e.status==='Finished'),dn=entries.filter(e=>e.status==='DNF'),sc=entries.filter(hasScore).map(e=>+e.score),v=volume(entries);
  const gh=sumH(entries.filter(e=>e.type==='Game')),th=sumH(entries),reps=entries.reduce((a,e)=>a+(e.repeats||0),0),hrs=Math.round((v.eps*24+v.movies*100)/60),yc=dated(yearFinCounts()),bi=yc.vals.indexOf(Math.max(...yc.vals,0));
  const F=(l,b,h)=>`<div class="fact"><small>${l}</small><b class="num">${b}</b>${h?`<span class="muted" style="font-size:12px;display:block">${h}</span>`:''}</div>`;
  return `<div class="facts" style="margin-bottom:14px">
  ${F('Titles tracked',entries.length,entries.filter(e=>e.status==='Planned').length+' planned')}
  ${F('Finished',fin.length,dn.length+' dropped')}
  ${F('Completion rate',fin.length+dn.length?Math.round(fin.length/(fin.length+dn.length)*100)+'%':'–','finished vs dropped')}
  ${F('Average score',f1(avg(entries)),sc.length?'median '+f1(med(sc))+' · '+sc.length+' scored':'')}
  ${F('Perfect 10s',sc.filter(x=>x>=10).length,sc.filter(x=>x<=4).length+' scored 4 or lower')}
  ${th>0?F('Total time',Math.round(th).toLocaleString()+'h','≈ '+(th/24).toFixed(1)+' days, estimated'):''}
  ${reps?F('Replays',reps,'extra playthroughs and rewatches'):''}
  ${v.eps||v.movies?F('Anime watched',v.eps.toLocaleString()+' eps',(v.movies?'+ '+v.movies+' films · ':'')+'≈ '+hrs.toLocaleString()+'h (~'+(hrs/24).toFixed(1)+' days) at 24 min/ep'):''}
  ${v.ch?F('Chapters read',v.ch.toLocaleString(),'manga, manhwa and novels'):''}
  ${v.pages?F('Pages read',v.pages.toLocaleString(),'finished books'):''}
  ${gh>0?F('Game hours',Math.round(gh).toLocaleString()+'h',Math.round(v.hrs)+'h logged · '+Math.round(gh-v.hrs)+'h estimated from time to beat'):''}
  ${yc.vals.length&&yc.vals[bi]>0?F('Best year',yc.labels[bi],yc.vals[bi]+' finished'):''}</div>`;
}
function hallPanel(){
  const sc=entries.filter(hasScore),top=[...sc].sort(byScore).slice(0,10),low=[...sc].sort((a,b)=>a.score-b.score).slice(0,5);
  const hrs=entries.filter(e=>e.type==='Game').map(e=>[e,numIn(e.progress,/(\d+(?:\.\d+)?)\s*h\b/i)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const row=(e,i)=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer">${i!=null?`<span class="k">${i+1}</span>`:''}<div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${esc(e.type)}</span></div>${scoreEl(e)}</div>`;
  return `<div class="panel"><h3>Hall of fame <small>all time</small></h3>${top.map((e,i)=>row(e,i)).join('')||'<div class="empty">Score some titles.</div>'}
  ${low.length?`<h3 style="margin-top:18px">Lowest rated</h3>${low.map(e=>row(e)).join('')}`:''}
  ${hrs.length?`<h3 style="margin-top:18px">Most hours played</h3>${hrs.map(([e,h])=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><div><b>${esc(e.title)}</b></div><span class="muted num">${Math.round(h)}h</span></div>`).join('')}`:''}</div>`;
}

/* ---------- views ---------- */
function vOverview(){
  const ys=entries.filter(inYear),fin=ys.filter(e=>e.status==='Finished'),dnf=ys.filter(e=>e.status==='DNF');
  const cur=entries.filter(e=>e.status==='In progress'),next=entries.filter(e=>e.status==='Planned').slice(0,4);
  const recent=[...entries].filter(e=>evDate(e)||approxText(e)).sort((a,b)=>sortKey(b).localeCompare(sortKey(a))).slice(0,6);
  const top=[...ys].filter(hasScore).sort(byScore).slice(0,4);
  const comp=fin.length+dnf.length?Math.round(fin.length/(fin.length+dnf.length)*100)+'%':'–';
  return `${demoBanner()}
  <div class="tools" style="margin-bottom:14px"><span class="muted">Showing</span>${yearSel('yearSel',year,true)}</div>
  <div class="panel strip"><div><div class="l">Finished ${isAll()?'all time':'in '+year}</div><div class="v num">${fin.length}</div><div class="h">${dnf.length} dropped</div></div>
  <div><div class="l">Average score</div><div class="v num">${f1(avg(ys))}</div><div class="h">${ys.filter(hasScore).length} scored</div></div>
  <div><div class="l">In progress</div><div class="v num">${cur.length}</div><div class="h">${entries.filter(e=>e.status==='Planned').length} planned</div></div>
  <div><div class="l">Completion rate</div><div class="v num">${comp}</div><div class="h">finished vs dropped</div></div></div>
  ${goalsPanel()}${isAll()?lifeFacts():''}<div class="panel" style="margin-bottom:14px"><h3>Right now <small>${cur.length} in progress</small></h3>
  ${cur.length?`<div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${cur.map(e=>{const p=pctOf(e);return `<div class="bcard" data-open="${esc(e.id)}" style="cursor:pointer"><div class="muted" style="font-size:12px">${chip(e.type)} ${esc(e.platform)}</div><b style="margin:6px 0">${esc(e.title)}</b>${p!=null?`<div class="prog"><i style="width:${p}%"></i></div>`:''}<div class="m"><span>${esc(e.progress||'No progress noted')}</span>${daysOf(e)!=null?`<span>· day ${daysOf(e)}</span>`:''}</div>${demo?'':`<div class="m" style="margin-top:8px"><button type="button" class="btn sm" data-finish="${esc(e.id)}">Finish</button></div>`}</div>`}).join('')}</div>`:'<div class="empty"><b>Nothing in progress</b>Move a planned title forward on the Board.</div>'}</div>
  ${nextPanel()}<div class="cols c2">${isAll()?yearPanel():monthPanel()}
  <div class="panel"><h3>By type <small>all time</small></h3>${donut(countBy(entries,e=>e.type))}</div></div>
  <div class="panel" style="margin-bottom:14px"><h3>Activity calendar <small>exact dates only · ${yLab()}</small></h3>${isAll()?'<div class="empty">Pick a single year to see its activity calendar.</div>':heat(year)}<p class="hint">Approximate dates are deliberately excluded here: assigning them to individual days would invent activity you may not remember.</p></div>
  <div class="cols eq2"><div class="panel"><h3>Recent activity</h3>${recent.map(e=>{const when=fmtD(evDate(e))||approxText(e);return `<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${esc(when)} · ${esc(e.type)}</span></div>${pill(e.status)}</div>`}).join('')||'<div class="empty">Dated entries show up here.</div>'}</div>
  <div class="panel"><h3>Top rated ${isAll()?'all time':'in '+year}</h3>${top.map((e,i)=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><span class="k">${i+1}</span><div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${esc(e.type)}</span></div>${scoreEl(e)}</div>`).join('')||'<div class="empty">Score a few titles to see favourites.</div>'}
  ${next.length?`<h3 style="margin-top:18px">Up next</h3>${next.map(e=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><div><b>${esc(e.title)}</b></div>${chip(e.type)}</div>`).join('')}`:''}</div></div>${demo?'':`<div class="cols eq2">${recentAddedPanel()}${backlogPanel()}</div>`}`;
}
function rowHtml(e){
  const d=daysOf(e),st=fmtStart(e),fn=fmtFinish(e);
  const dates=(st||fn)?`${esc(st)||'?'} → ${esc(fn)||'?'}${d!=null?` · ${daysInfo(e).estimated?'~':''}${d}d`:''}`:'No dates';
  const notes=[e.liked?`<em>+</em> ${esc(e.liked)}`:'',e.disliked?`<u>−</u> ${esc(e.disliked)}`:'',e.status==='DNF'&&e.dropReason?`<u>Dropped:</u> ${esc(e.dropReason)}`:''].filter(Boolean).join('<br>');
  return `<div class="row ${e.status==='DNF'?'dnf':''}" tabindex="0" role="button" data-open="${esc(e.id)}"><div class="t"><b>${esc(e.title)}</b><span>${chip(e.type)}${esc(e.platform)}${e.progress?` · ${esc(e.progress)}`:''}${e.tags.length?` · ${esc(e.tags.slice(0,3).map(t=>'#'+t).join(' '))}`:''}</span></div><div class="st">${pill(e.status)}</div><div class="d num">${dates}</div><div class="sc">${scoreEl(e)}</div><div class="n">${notes}</div></div>`;
}
function vLog(){
  return `${demoBanner()}${filterBar(`${yearSel('logYearSel',logYear,true)}<button class="btn" data-act="logdir">${logDesc?'Newest first':'Oldest first'}</button>`)}<div id="list"></div>`;
}
function fillLog(){
  let a=filtered();
  if(logYear!=='all')a=a.filter(e=>{const y=yearOf(e);return y===logYear||y==null});
  const groups={};a.forEach(e=>{
    const k=evDate(e).slice(0,7)||(approxText(e)?'approx:'+approxText(e):'none');
    (groups[k]??=[]).push(e);
  });
  const keys=Object.keys(groups).sort();if(logDesc)keys.reverse();
  const und=keys.indexOf('none');if(und>-1){keys.splice(und,1);keys.push('none')}
  $('#list').innerHTML=keys.map(k=>{
    const g=groups[k].sort((x,y)=>(logDesc?-1:1)*((sortKey(x)||'').localeCompare(sortKey(y)||'')));
    const fin=g.filter(e=>e.status==='Finished').length,dn=g.filter(e=>e.status==='DNF').length,av=avg(g);
    const name=k==='none'?'No date yet':(k.startsWith('approx:')?`Approximate: ${k.slice(7)}`:`${MONTHS[+k.slice(5)-1]} ${k.slice(0,4)}`);
    const pre=(!k.startsWith('approx:')&&k!=='none')?(k===TODAY.slice(0,7)?TODAY:k+'-01'):'';
    return `<section class="month"><div class="mhead"><h2>${esc(name)}</h2><div class="stats"><b>${g.length}</b> ${g.length===1?'entry':'entries'} · <b>${fin}</b> finished · <b>${dn}</b> dropped · avg <b>${f1(av)}</b></div>${selMode?`<button type="button" class="btn ghost" data-selgroup="${g.map(e=>esc(e.id)).join(',')}" style="padding:4px 9px">Select group</button>`:''}${demo||!pre?'':`<button class="btn ghost" data-add-month="${pre}" style="padding:4px 9px">+ Add</button>`}</div><div class="rows">${g.map(rowHtml).join('')}</div></section>`;
  }).join('')||`<div class="empty"><b>No entries match</b>Change the year or filters, or add a title.</div>`;
  paintSel();
}
function vLibrary(){if(libMode()==='hall')return vHall();return `${demoBanner()}${libSwitch()}${colStrip()}${savedViewsBar()}${libBar(`<select class="field" id="fltRated" aria-label="Score"><option value="">Any score</option><option value="no" ${F.rated==='no'?'selected':''}>Unrated</option></select><select class="field" id="fltAge" aria-label="Planned for"><option value="">Planned: any time</option>${[3,6,12].map(m=>`<option value="${m}" ${F.age===m?'selected':''}>Planned ${m}+ months</option>`).join('')}</select><select class="field" id="sortSel" aria-label="Sort">${[['recent','Latest date'],['added','Recently added'],['addedold','Added, oldest first'],['changed','Recently changed'],['oldest','Oldest first'],['title','Title A–Z'],['score','Highest rated']].map(([v,l])=>`<option value="${v}" ${F.sort===v?'selected':''}>Sort: ${l}</option>`).join('')}</select><button type="button" class="btn ${grp?'primary':''}" data-act="grp">Group franchises</button><button type="button" class="btn" data-act="fr-suggest" ${demo?'disabled':''}>Suggest franchises</button>`)}<div class="muted" id="count" style="margin-bottom:10px"></div><p class="hint swipe-hint">Swipe a card right for +1 (or Start), left for On hold. Press and hold for more.</p><div class="cards" id="list"></div>`}
/* Planned for N months: from the date the title was added. Titles added in one bulk import all share that day, so the line only appears from 2 months on. */
function backlogLine(e){
  if(e.status!=='Planned'||!e.added)return '';
  const d=(Date.now()-Date.parse(e.added))/864e5;if(!(d>=61))return '';
  const m=Math.floor(d/30.44),t=m>=24?`${Math.floor(m/12)} years`:`${m} months`;
  return `<div><span class="age">Planned for ${t}${e.postponed?` · postponed ${e.postponed}×`:''}</span></div>`;
}
/* The Library draws one batch of cards and adds more as you scroll. libN is kept while the filters are unchanged,
   so coming back from a title page finds the same cards and the same scroll position. */
const LIB_STEP=60;let libN=LIB_STEP,libSig='',libItems=[],libCard=null,libT=0;
const libIO=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting))libGrow()},{rootMargin:'900px'});
function libTail(){
  libIO.disconnect();const left=libItems.length-libN;if(left<=0)return;
  $('#list').insertAdjacentHTML('beforeend',`<button type="button" class="btn libmore" data-libmore>Show more (${left} left)</button>`);
  libIO.observe($('#list .libmore'));
}
function libGrow(all){
  const b=$('#list .libmore');if(!b)return;b.remove();
  const from=libN;libN=all?libItems.length:libN+LIB_STEP;
  $('#list').insertAdjacentHTML('beforeend',libItems.slice(from,libN).map((e,i)=>libCard(e,from+i)).join(''));
  libTail();paintSel();
}
document.addEventListener('click',ev=>{
  if(ev.target.closest('[data-ai]')){F.ai=!F.ai;render();if(F.ai)aiRun();return}
  const rcp=ev.target.closest('[data-recap]');if(rcp){recapRun(rcp.dataset.recap,rcp.dataset.fresh==='1');return}
  const why=ev.target.closest('[data-why]');if(why){whyRun(why.dataset.why,why.dataset.whyTime,why.dataset.whyHours);return}
  if(ev.target.closest('[data-ask]')){askDialog();return}
  if(ev.target.closest('[data-ask-go]')){askRun();return}
  const mpb=ev.target.closest('[data-mp]');if(mpb){mpKey=mpb.dataset.mp;goTo('map');return}
  const mpz=ev.target.closest('[data-mpz]');if(mpz){mpZoom=Math.min(3,Math.max(1,mpZoom+(+mpz.dataset.mpz)*0.5));fillMap();return}
  if(ev.target.closest('[data-mp-back]')){goTo('franchises');return}
  const fhb=ev.target.closest('[data-fh]');if(fhb){const k=fhb.dataset.fh;fhOpen.has(k)?fhOpen.delete(k):fhOpen.add(k);fillFranchises();return}
  if(ev.target.closest('#chatFab')){chatToggle();return}
  if(ev.target.closest('[data-chat-close]')){chatToggle(false);return}
  if(ev.target.closest('[data-chat-new]')){if(!chatBusy){chatMsgs=[];chatSetMood('neutral');chatRender();chatSave()}return}
  if(ev.target.closest('[data-chat-send]')){chatBusy?chatStop():chatSend();return}
  if(ev.target.closest('#chatPanel [data-open]')&&matchMedia('(max-width:820px)').matches)chatToggle(false);  /* a title opens behind the full-screen panel */
  if(ev.target.closest('[data-libmore]'))return libGrow();
  const b=ev.target.closest('[data-fx]');if(b){const on=b.closest('.bar-tools').classList.toggle('more');fxOpen=on;b.setAttribute('aria-expanded',on)}
});
let fxOpen=false;
const fxLabel=()=>{const n=[F.tag,F.date,F.rated,F.age,grp].filter(Boolean).length;return 'Filters'+(n?` (${n})`:'')};
function fillLib(){if(!$('#count'))return;
  const a=filtered(),items=[];
  if(grp){const g={};a.forEach(e=>{if(e.franchise){const k=e.franchise.toLowerCase();if(!g[k]){g[k]={fr:e.franchise,list:[]};items.push(g[k])}g[k].list.push(e)}else items.push(e)})}else items.push(...a);
  $('#count').textContent=`${a.length} title${a.length===1?'':'s'}`+(grp?` · ${items.length} cards`:'');
  const sig=JSON.stringify([F,grp]);if(sig!==libSig){libSig=sig;libN=LIB_STEP}
  libItems=items;libCard=(e,i)=>{
    if(e.fr){const f=e.list[0];return `<article class="card" tabindex="0" data-fr="${esc(e.fr)}">${cover(f)}<div class="i"><b title="${esc(e.fr)}">${esc(e.fr)}</b><div><span>${e.list.length} titles</span><span class="score num">${f1(avg(e.list))}</span></div></div></article>`}
    const canBump=e.status==='In progress'&&!demo&&/\d+/.test(e.progress||'');
    const bumpBtn=canBump?`<button type="button" class="bump" data-bump="${esc(e.id)}" aria-label="Add 1 to progress for ${esc(e.title)}, now ${esc(e.progress)}">+1</button>`:'';
    const finBtn=e.status==='In progress'&&!demo?`<button type="button" class="btn sm" data-finish="${esc(e.id)}">Finish</button>`:'';
    const stampLine=F.sort==='added'&&e.added?`<div><span>Added ${relAgo(e.added)}</span></div>`:F.sort==='changed'&&e.updated?`<div><span>Changed ${relAgo(e.updated)}</span></div>`:backlogLine(e);
    return `<article class="card" tabindex="0" data-open="${esc(e.id)}">${cover(e,true,i<8).replace(/<\/div>$/,pill(e.status)+'</div>')}<div class="i"><b title="${esc(e.title)}">${esc(e.title)}</b><div>${e.status==='In progress'&&e.progress?`<span class="num" data-prog>${esc(e.progress)}</span>`:scoreEl(e)}${bumpBtn}</div>${finBtn?`<div>${finBtn}</div>`:''}${stampLine}</div></article>`;
  };
  $('#list').innerHTML=items.slice(0,libN).map(libCard).join('')||'<div class="empty" style="grid-column:1/-1"><b>No titles found</b>Try a different search or filter.</div>';
  libTail();{const b=$('[data-fx]');if(b)b.textContent=fxLabel()}
  paintSel();
}
function vBoard(){
  return `${demoBanner()}<div class="board">${STATUSES.map(s=>{const l=entries.filter(e=>e.status===s).sort((a,b)=>sortKey(b).localeCompare(sortKey(a)));
  return `<div class="lane" data-lane="${s}"><h4>${pill(s)}<span class="muted num">${l.length}</span></h4>${l.map(e=>`<div class="bcard" draggable="${demo?'false':'true'}" data-id="${esc(e.id)}" data-open="${esc(e.id)}"><b>${esc(e.title)}</b><div class="m">${chip(e.type)}${hasScore(e)?`<span class="score num">★ ${(+e.score).toFixed(1)}</span>`:''}${e.progress?`<span>${esc(e.progress)}</span>`:''}${e.status==='In progress'&&!demo?`<button type="button" class="btn sm" data-finish="${esc(e.id)}">Finish</button>`:''}</div></div>`).join('')||'<div class="muted" style="font-size:12px;padding:6px 4px">Drop a title here</div>'}</div>`}).join('')}</div>`;
}
function vInsights(){
  const sc=Array(10).fill(0);entries.forEach(e=>{if(hasScore(e))sc[Math.min(9,Math.max(0,Math.round(e.score)-1))]++});
  const types=[...new Set(entries.map(e=>e.type))].sort();
  const trow=types.map(t=>{const l=entries.filter(e=>e.type===t),fi=l.filter(e=>e.status==='Finished'),dn=l.filter(e=>e.status==='DNF').length;
    const dd=fi.map(daysOf).filter(x=>x!=null);return `<tr><td>${chip(t)}</td><td class="r num">${l.length}</td><td class="r num">${fi.length}</td><td class="r num">${dn}</td><td class="r num">${f1(avg(l))}</td><td class="r num">${dd.length?Math.round(dd.reduce((a,b)=>a+b,0)/dd.length):'–'}</td></tr>`}).join('');
  const gm={};entries.forEach(e=>e.genres.forEach(g=>(gm[g]??=[]).push(e)));
  const gen=Object.entries(gm).map(([g,l])=>[g,l.length,avg(l)]).sort((a,b)=>b[1]-a[1]).slice(0,8);
  const pm={};entries.forEach(e=>{if(e.platform)(pm[e.platform]??=[]).push(e)});
  const plat=Object.entries(pm).map(([p,l])=>[p,l.length]).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const fr={};entries.filter(e=>e.franchise).forEach(e=>(fr[e.franchise]??=[]).push(e));
  const dn=entries.filter(e=>e.status==='DNF').length,fi=entries.filter(e=>e.status==='Finished').length;
  return `${demoBanner()}<div class="tools" style="margin-bottom:14px"><span class="muted">Charts for</span>${yearSel('yearSel',year,true)}</div>
  ${isAll()?lifeFacts():''}<div class="cols c2">${monthPanel()}
  <div class="panel"><h3>Score distribution <small>all time</small></h3>${barChart(sc,['1','2','3','4','5','6','7','8','9','10'])}</div></div>
  <div class="panel" style="margin-bottom:14px"><h3>Activity calendar <small>${yLab()}</small></h3>${isAll()?'<div class="empty">Pick a single year to see its activity calendar.</div>':heat(year)}</div>
  ${streakPanel()}
  <div class="cols c2" style="align-items:start">${timePanel()}${compPanel()}</div>
  <div class="cols c2" style="align-items:start">${yearPanel()}${hallPanel()}</div>${trackPanel()}${tagsPanel()}${yearTable()}
  <div class="panel" style="margin-bottom:14px"><h3>By type</h3><div class="tw"><table><thead><tr><th>Type</th><th class="r">Total</th><th class="r">Finished</th><th class="r">Dropped</th><th class="r">Avg score</th><th class="r">Avg days*</th></tr></thead><tbody>${trow||'<tr><td colspan="6" class="muted">No data yet.</td></tr>'}</tbody></table></div><p class="hint">* Estimated when either date is approximate; averages use the midpoint of the remembered period.</p></div>
  <div class="cols c3"><div class="panel"><h3>Genres <small>count · avg score</small></h3>${lb(gen,gen[0]?gen[0][1]:1,(n,x)=>`${n} · ${f1(x)}`)||'<div class="empty">Add genres to titles.</div>'}</div>
  <div class="panel"><h3>Platforms</h3>${lb(plat,plat[0]?plat[0][1]:1)||'<div class="empty">Add platforms to titles.</div>'}</div>
  <div class="panel"><h3>Franchises</h3>${Object.entries(fr).map(([n,l])=>`<div class="rank"><div><b>${esc(n)}</b><span class="muted" style="font-size:12px">${l.map(e=>esc(e.title)).join(' · ')}</span></div><span class="muted num">${l.length}</span></div>`).join('')||'<div class="empty">Set a franchise on a title to group related works.</div>'}
  <div style="margin-top:12px"><button class="btn" data-act="fr-suggest">Suggest franchises</button></div><p class="muted" style="font-size:12px;margin:12px 0 0">${fi+dn?`Overall you drop ${Math.round(dn/(fi+dn)*100)}% of what you start.`:''}</p></div></div>`;
}
function vRecap(){
  const ys=entries.filter(inYear),fin=ys.filter(e=>e.status==='Finished'),dnf=ys.filter(e=>e.status==='DNF');
  const yc=dated(yearFinCounts()),mc=isAll()?yc.vals:monthCounts(year),bm=mc.indexOf(Math.max(...mc));
  const topT=countBy(fin,e=>e.type)[0],topG=countBy(fin.flatMap(e=>e.genres.map(g=>({g}))),x=>x.g)[0];
  const top=[...ys].filter(hasScore).sort(byScore).slice(0,isAll()?10:5);
  const withD=fin.map(e=>[e,daysOf(e)]).filter(x=>x[1]!=null).sort((a,b)=>a[1]-b[1]);
  const sentence=fin.length?`You finished ${fin.length} title${fin.length===1?'':'s'}${isAll()?' overall':' in '+year}${topT?`, mostly ${topT[0]} (${topT[1]})`:''}, and dropped ${dnf.length}. Your average score was ${f1(avg(ys))}.`:`Nothing finished ${isAll()?'yet':'in '+year+' yet'}.`;
  return `${demoBanner()}<div class="tools" style="margin-bottom:14px"><span class="muted">Year</span>${yearSel('yearSel',year,true)}<button class="btn" data-act="x-recap" ${demo?'disabled':''}>Save recap page</button></div>
  <div class="hero"><div class="y num">${isAll()?'All time':year}</div><p>${sentence}</p></div>
  <div class="facts"><div class="fact"><small>Titles touched</small><b class="num">${ys.length}</b></div>
  <div class="fact"><small>${isAll()?'Best year':'Best month'}</small><b>${fin.length&&mc.length?(isAll()?yc.labels[bm]:MONTHS[bm])+' ('+mc[bm]+')':'–'}</b></div>
  <div class="fact"><small>Signature genre</small><b>${topG?esc(topG[0]):'–'}</b></div>
  <div class="fact"><small>Fastest finish</small><b>${withD[0]?esc(withD[0][0].title.replace(/^Example: /,''))+' · '+(daysInfo(withD[0][0]).estimated?'~':'')+withD[0][1]+'d':'–'}</b></div>
  <div class="fact"><small>Longest haul</small><b>${withD.length?esc(withD[withD.length-1][0].title.replace(/^Example: /,''))+' · '+(daysInfo(withD[withD.length-1][0]).estimated?'~':'')+withD[withD.length-1][1]+'d':'–'}</b></div></div>
  ${isAll()?lifeFacts():''}
  <div class="cols eq2"><div class="panel"><h3>Top ${isAll()?'10 of all time':'5 of '+year}</h3>${top.map((e,i)=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><span class="k">${i+1}</span><div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${esc(e.type)} · ${tier(+e.score)}</span></div>${scoreEl(e)}</div>`).join('')||'<div class="empty">Score titles to build your top 5.</div>'}</div>
  <div class="panel"><h3>Dropped <small>${dnf.length}</small></h3>${dnf.slice(0,15).map(e=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${esc(e.dropReason||e.disliked||'No reason noted')}</span></div>${scoreEl(e)}</div>`).join('')||'<div class="empty">Nothing dropped. Impressive.</div>'}${dnf.length>15?`<p class="hint">+${dnf.length-15} more in the Library (filter: DNF)</p>`:''}</div></div>
  <div class="cols c2">${isAll()?yearPanel():`<div class="panel"><h3>Finished per month</h3>${barChart(mc,SHORT)}</div>`}<div class="panel"><h3>Finished by type</h3>${donut(countBy(fin,e=>e.type))}</div></div>`;
}
const COLS=[['Title','title'],['Type','type'],['Platform / Source','platform'],['Genre / Tags','genres'],['Status','status'],['Started','started'],['Started (Approx)','startedApprox'],['Finished / DNF','finished'],['Finished (Approx)','finishedApprox'],['Days','_days'],['Progress / Length','progress'],['Score /10','score'],['What I liked','liked'],['What I disliked','disliked'],['DNF / drop reason','dropReason'],['Revisit?','revisit'],['Recommend?','recommend'],['Notes','notes'],['Franchise','franchise'],['Related title','relatedTitle'],['Replays','repeats'],['Time to beat (h)','ttb'],['Lists / tags','tags'],['Added','added'],['Last changed','updated'],['Release date','release']];
function vBackup(){
  const can=!!dl;
  return `${demoBanner()}<div class="set">
  <div class="panel"><h3>Export</h3><p>${entries.length} ${demo?'example ':''}titles. The Excel file has the same columns as your spreadsheet log, so it can be imported again.</p>
  <div class="tools"><button class="btn primary" data-act="x-xlsx" ${can&&!demo?'':'disabled'}>Excel (.xlsx)</button><button class="btn" data-act="x-csv" ${can&&!demo?'':'disabled'}>CSV</button><button class="btn" data-act="x-json" ${can&&!demo?'':'disabled'}>JSON</button></div>
  </div>
  <div class="panel"><h3>Import</h3><p>Bring in your Excel log (the Log sheet), a CSV, or a JSON backup. Matching titles are updated, new ones are added.</p>
  <p>MyAnimeList exports (.xml or .xml.gz) and Playnite CSVs from Library Exporter Advanced open a preview first, so nothing changes until you apply it. You can also drop files anywhere on the page.</p>
  <div class="tools"><label class="btn primary" for="imp" style="cursor:pointer">Choose files</label><input id="imp" type="file" accept=".xlsx,.xls,.csv,.json,.xml,.gz" multiple hidden></div>
  <label style="display:flex;gap:8px;align-items:center;margin-top:12px" class="hint"><input type="checkbox" id="skipEx" checked> Skip rows titled “Example: …”</label><p class="hint" id="impMsg" style="margin-top:8px"></p></div>
  <div class="panel"><h3>Delete everything</h3><div class="tools"><button class="btn danger" data-act="wipe">Delete all entries</button></div><p class="hint" id="wipeMsg" style="margin-top:8px"></p></div></div>`;
}

/* ---------- settings and server pages ---------- */
function vSettings(){return `${demoBanner()}<div class="set cols">${lookPanel()}${linkPanel()}${notifyPanel()}${uiPanel()}${quickPanel()}${coverPanel()}${refreshPanel()}</div>`}
function lookPanel(){
  const skin=$('#skinSel'),start=lsGet('mv.start')||'overview';
  return `<div class="panel"><h3>Appearance and start</h3><div class="f"><label for="setSkin">Theme</label><select class="field" id="setSkin">${[...skin.options].map(o=>`<option value="${o.value}" ${o.value===skin.value?'selected':''}>${o.text}</option>`).join('')}</select></div>
  <div class="f"><label for="setStart">Open the app on</label><select class="field" id="setStart">${NAV.map(([id,l])=>`<option value="${id}" ${id===start?'selected':''}>${l}</option>`).join('')}</select></div>
  <p class="hint">Both are remembered on this device only. Light and dark (NieR) is the button at the top.</p></div>`;
}
function linkPanel(){
  setTimeout(async()=>{let h;try{h=await API('health')}catch(e){return}const b=$('#linkBox');if(!b)return;
    b.innerHTML=[['Alerts (ntfy)',h.ntfy],['Films and TV (TMDB)',h.tmdb],['Games (RAWG)',h.rawg],['Games (IGDB)',h.igdb]].map(([l,on])=>`<div class="vp-i"><small>${l}</small><b${on?'':' class="warn"'}>${on?'Configured':'Not set up'}</b></div>`).join('')},0);
  return `<div class="panel"><h3>Connections</h3><div class="vp-grid" id="linkBox">Checking…</div><div class="tools" style="margin-top:12px"><button type="button" class="btn" data-ping>Send a test notification</button></div><p class="hint">Keys are set in the .env file on the server.</p></div>`;
}
document.addEventListener('change',ev=>{
  const t=ev.target;
  if(t.id==='setSkin'){const s=$('#skinSel');s.value=t.value;s.dispatchEvent(new Event('change'))}
  if(t.id==='setStart')lsSet('mv.start',t.value);
});
document.addEventListener('click',async ev=>{
  if(!ev.target.closest('[data-ping]'))return;
  try{const r=await API('ntfy/test',{method:'POST',body:'{}'});toast(r.ok?'Sent. Check your phone.':'The server could not reach ntfy.')}catch(e){toast('The server did not answer.')}
});
const NOTIFY=[['backup','Backup failed or missing for two days',true],['disk','Disk nearly full',true],['release','Release day: followed titles and dated Planned titles',false],['stale','In progress but untouched for 30 days',false],['goals','Goal pace, on the 1st of the month',false],['digest','Weekly digest, on Sunday',false],['memory','On this day in earlier years',false],['buttons','Buttons on the untouched alert',true]];
function notifyPanel(){
  const c=settings.notify||{};
  return `<div class="panel"><h3>Notifications</h3><p>Sent by your server through ntfy, during the day only.</p>${NOTIFY.map(([k,l,d])=>`<div class="tools"><label class="bulk-opt"><input type="checkbox" data-notify="${k}" ${(k in c?c[k]:d)?'checked':''}> ${l}</label></div>`).join('')}</div>`;
}
document.addEventListener('change',ev=>{
  const k=ev.target.dataset&&ev.target.dataset.notify;if(!k||demo)return;
  settings.notify=Object.assign({},settings.notify,{[k]:ev.target.checked});saveSettings();
});
document.addEventListener('click',async ev=>{
  const t=ev.target.closest('[data-snap],[data-snapgo],[data-snapno]');if(!t)return;
  const box=$('#snapPlan');if(!box)return;
  if('snapno' in t.dataset){box.innerHTML='';return}
  const post=b=>API('snapshot',{method:'POST',body:JSON.stringify(b)});
  if(t.dataset.snap){
    let p;try{p=await post({name:t.dataset.snap})}catch(e){return toast('That snapshot could not be read.')}
    const line=(l,x)=>`<p><b>${x.count}</b> ${l}${x.count?': '+esc(x.titles.join(', '))+(x.count>x.titles.length?'…':''):''}</p>`;
    box.innerHTML=`${line('deleted titles would come back',p.back)}${line('changed titles would be reverted',p.revert)}${line('titles added since are kept unless you tick the box',p.since)}
    <label class="bulk-opt"><input type="checkbox" id="snapDrop"> Also remove the titles added since</label><div class="tools"><button type="button" class="btn danger" data-snapgo="${esc(t.dataset.snap)}">Restore</button><button type="button" class="btn" data-snapno>Cancel</button></div>`;
    return;
  }
  if(pending||dirty.size||setDirty)return toast('Wait until your changes are saved, then restore.');
  try{const r=await post({name:t.dataset.snapgo,apply:true,removeSince:$('#snapDrop').checked});alert(`Restored: ${r.back} brought back, ${r.revert} reverted, ${r.removed} removed. A copy from before is listed with the snapshots.`);location.reload()}
  catch(e){toast('Nothing was restored: the server refused.')}
});
/* Android and Windows "Share" opens the app with the shared text in the address: turn it into a new title */
function shareIn(){
  const q=new URLSearchParams(location.search);if(!['title','text','url'].some(k=>q.get(k)))return;
  const all=[q.get('url'),q.get('text')].filter(Boolean).join(' '),link=(all.match(/https?:\/\/\S+/)||[''])[0];
  let name=(q.get('title')||'').trim()||(q.get('text')||'').replace(/https?:\/\/\S+/g,'').trim();
  if(!name&&link)try{const part=new URL(link).pathname.split('/').filter(x=>x&&!/^\d+$/.test(x)).pop()||'';name=decodeURIComponent(part).replace(/[-_+]+/g,' ').trim()}catch(e){}
  history.replaceState(null,'',location.pathname+location.hash);
  openAdd({title:name.slice(0,120)});
}
function vServer(){
  setTimeout(()=>{fillServer();fillStorage()},0);
  return `<div class="set srv"><div class="panel wide"><h3>Right now</h3><div id="srvBox" class="muted">Asking the server…</div></div>
  <div class="panel"><h3>Storage</h3><p>Your library is stored on your server in <code>data/library.json</code>. The first change each day keeps a snapshot in <code>data/backups</code> (last 30 days). Export here for an extra copy elsewhere.</p><p class="hint" id="snapMsg" style="margin-top:-4px"></p><p class="hint" id="offMsg" style="margin-top:-4px"></p>
  <div id="storageBox" class="muted" style="margin:12px 0">Checking storage…</div></div><div class="panel"><h3>Daily snapshots</h3><div id="snapBox"></div></div><div class="panel"><h3>Alerts and offsite copy</h3><div id="sentBox"></div></div><div class="panel wide"><h3>Trends</h3><div id="trendBox"></div></div><div class="panel wide"><h3>Recent server messages</h3><div id="logBox"></div></div></div>`;
}
async function fillServer(){
  let d;try{d=await API('server')}catch(e){const b=$('#srvBox');if(b)b.textContent='The server did not answer.';return}
  const b=$('#srvBox');if(!b)return;
  const item=(l,v)=>`<div class="vp-i"><small>${l}</small><b>${v}</b></div>`,bar=(l,used,max,v)=>`<div class="vp-i"><small>${l}</small><b>${v}</b>${max?`<progress max="${max}" value="${used}"></progress>`:''}</div>`;
  const mem=d.container_memory||d.memory;
  b.innerHTML=`<div class="vp-grid">${item('Uptime',esc(upFmt(d.started)))}${item('Requests since start',d.requests+(d.errors?` · ${d.errors} failed`:''))}
    ${bar('Memory',mem,d.memory_limit,mem?fmtBytes(mem)+(d.memory_limit?' of '+fmtBytes(d.memory_limit):''):'Unknown')}
    ${bar('Disk',d.disk_total-d.disk_free,d.disk_total,fmtBytes(d.disk_free)+' free of '+fmtBytes(d.disk_total))}
    ${item('Host load (1, 5, 15 min)',d.load?d.load.join(' · ')+` · ${d.cpus} CPUs`:'Unknown')}${item('Threads',d.threads)}${d.ai&&d.ai.enabled?item('Search index',d.ai.indexed+' of '+d.ai.total+' titles'+(d.ai.error?' · paused':'')):''}${item('Python',esc(d.python))}${item('Covers',d.covers)}
    ${Object.entries(d.sizes).map(([k,n])=>item('Data: '+esc(k),fmtBytes(n))).join('')}
    ${Object.entries(d.types).map(([k,n])=>item(esc(k),n)).join('')}</div>`;
  const rows=(l,none)=>l.length?`<ul class="xlist">${l.map(([a,c])=>`<li><div class="xt"><b>${esc(a)}</b><span class="muted">${esc(c)}</span></div></li>`).join('')}</ul>`:`<p class="hint">${none}</p>`;
  const fill=(id,h)=>{const x=$(id);if(x)x.innerHTML=h};
  if(!$('#snapPlan')||!$('#snapPlan').innerHTML){  /* leave an open preview alone during the 10 s refresh */
    const all=d.snapshots.map(x=>[x.name,x.name.slice(8,18)+' · '+fmtBytes(x.bytes)]).concat(d.undos.map(n=>[n,'Before the restore of '+n.slice(15,23)+' '+n.slice(24,28)]));
    fill('#snapBox',all.length?all.map(([n,l])=>`<div class="tools"><button type="button" class="btn sm" data-snap="${esc(n)}">Preview</button><span>${esc(l)}</span></div>`).join('')+'<div id="snapPlan"></div>':'<p class="hint">None yet. One is made before the first change of a day.</p>');
  }
  const off=d.offsite.time?[['Offsite copy',(d.offsite.ok?'OK':'Failed')+' · '+d.offsite.time.slice(0,16).replace('T',' ')+' UTC']]:[];
  fill('#sentBox',rows(off.concat(Object.entries(d.sent).sort((a,b)=>b[1].localeCompare(a[1])).slice(0,8).map(([k,v])=>[k.split(':')[0],'sent '+v])),'Nothing sent yet.'));
  const days=Object.keys(d.trends).sort();
  const spark=(l,k)=>{const v=days.map(x=>d.trends[x][k]),lo=Math.min(...v),hi=Math.max(...v),show=n=>k==='titles'?n:fmtBytes(n);
    return `<div class="vp-i"><small>${l}</small><b>${show(v[v.length-1])}</b><svg viewBox="0 0 200 40" width="100%" height="40" preserveAspectRatio="none" role="img" aria-label="${l} from ${show(v[0])} to ${show(v[v.length-1])}"><polyline fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" points="${v.map((n,i)=>`${i*200/(v.length-1)},${hi===lo?20:36-(n-lo)/(hi-lo)*32}`).join(' ')}"/></svg></div>`};
  fill('#trendBox',days.length<2?'<p class="hint">One sample is taken each day. The lines appear after the second.</p>':`<div class="vp-grid">${spark('Data size','data')}${spark('Free disk','free')}${spark('Titles','titles')}</div><p class="hint">${days[0]} to ${days[days.length-1]}</p>`);
  fill('#logBox',d.recent.length?`<pre class="srvlog">${esc(d.recent.join('\n'))}</pre>`:'<p class="hint">Nothing since start-up.</p>');
}
setInterval(()=>{if(view==='server'&&!document.hidden)fillServer()},10000);

/* ---------- rendering + routing ---------- */
const VIEWS={overview:vOverview,log:vLog,library:vLibrary,board:vBoard,discover:vDiscover,insights:vInsights,recap:vRecap,extras:vExtras,settings:vSettings,server:vServer,backup:vBackup};
/* On phones the bottom bar shows four views plus "More"; the rest open in a sheet above it. */
const NAV_MAIN=['overview','log','library','discover'];
const NAV_ORDER=['overview','log','library','franchises','board','queue','discover','upcoming','insights','recap','taste','rank','extras','backup','server','settings'];
function buildNav(){
  NAV.sort((a,b)=>NAV_ORDER.indexOf(a[0])-NAV_ORDER.indexOf(b[0]));
  const link=(id,l,ic,more)=>`<a href="#${id}" data-nav="${id}"${more?' data-more':''}><svg viewBox="0 0 24 24">${ic}</svg>${l}</a>`;
  $('#nav').innerHTML=NAV.map(([id,l,ic])=>link(id,l,ic,!NAV_MAIN.includes(id))).join('')+
    '<a class="navmore" role="button" tabindex="0" aria-haspopup="true" aria-expanded="false" data-navmore><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>More</a>';
  $('#navSheet').innerHTML=NAV.filter(n=>!NAV_MAIN.includes(n[0])).map(([id,l,ic])=>link(id,l,ic,false)).join('');
}
function closeNavSheet(){const sh=$('#navSheet');sh.classList.remove('open');const m=document.querySelector('[data-navmore]');if(m)m.setAttribute('aria-expanded','false')}
document.addEventListener('click',ev=>{
  const m=ev.target.closest('[data-navmore]'),sh=$('#navSheet');
  if(m){const o=!sh.classList.contains('open');sh.classList.toggle('open',o);m.setAttribute('aria-expanded',String(o));return}
  if(sh.classList.contains('open'))closeNavSheet();
});
document.addEventListener('keydown',ev=>{
  const m=ev.target.closest&&ev.target.closest('[data-navmore]');
  if(m&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();m.click()}
  else if(ev.key==='Escape'&&$('#navSheet').classList.contains('open')){closeNavSheet()}
});
/* a name from the address bar or from storage is only a view if VIEWS has it itself: '__proto__' and 'constructor' are not */
function isView(v){return Object.keys(VIEWS).includes(v)}   /* a name from the address bar or from storage is only a view if VIEWS has it as its own key */
function route(){
  let h=location.hash.slice(1);
  if(h==='add'){try{window.history.replaceState(null,'',location.pathname)}catch(e){}h='overview';setTimeout(()=>openAdd(),0)}  /* the home-screen "Add title" shortcut */
  if(h==='collections'){try{window.history.replaceState(null,'',location.pathname+'#library')}catch(e){}h='library'}  /* collections now live inside the Library */
  if(h==='progress'){Object.assign(F,{q:'',type:'',tag:'',date:'',rated:'',age:0,status:'In progress'});try{window.history.replaceState(null,'',location.pathname+'#library')}catch(e){}h='library'}  /* shortcut: In progress */
  else if(h==='alerts'){try{window.history.replaceState(null,'',location.pathname+'#discover')}catch(e){}h='discover'}  /* shortcut: Alerts live at the top of Discover */
  xSE='';xSAll=false;colArr=false;colPage=0;detId=null;if(h.indexOf('t/')===0){detId=decodeURIComponent(h.slice(2));h='title'}
  else if(h.indexOf('c/')===0){colId=decodeURIComponent(h.slice(2));colFrom=colId;h='collection'}
  if(h!=='collection'&&h!=='title'&&h!=='library')colFrom='';
  view=Object.keys(VIEWS).find(n=>n===h)||'overview';render();   /* the name is picked from our own list, never used as it arrived: '__proto__' and 'constructor' are not in it */
  if(xBack&&view===xBack.view){const y=xBack.y;xBack=null;requestAnimationFrame(()=>window.scrollTo(0,y))}else{if(view!=='title')xBack=null;if(view==='collection'||view==='collections')window.scrollTo(0,0)}
  if(view==='title')window.scrollTo(0,0);
  if(view==='insights'||view==='overview')histRefresh(false);
  if(view==='discover')discEnter();
  if(view==='upcoming')upEnter();
}
function render(){
  document.querySelectorAll('#nav a[data-nav],#navSheet a').forEach(a=>{if(a.dataset.nav===navOf(view))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  {const mm=document.querySelector('[data-navmore]');if(mm){if(NAV_MAIN.includes(navOf(view)))mm.removeAttribute('aria-current');else mm.setAttribute('aria-current','page')}}
  {const inf=new Map(Object.entries(INFO)).get(view)||['',''],te=view==='title'?live(detId):null;$('#title').textContent=te?te.title:view==='collection'?colTitle():inf[0];$('#sub').textContent=view==='title'?(te?[te.type,te.status].join(' · '):'This title is not in your library.'):typeof inf[1]==='function'?inf[1]():inf[1]}
  if(view!=='log'&&view!=='library'){selMode=false;sel.clear()}
  $('#view').innerHTML=(VIEWS[view]||VIEWS.overview)();xAfter();
  if(view==='log')fillLog();if(view==='library'){if(libMode()==='hall')fillRoom();else fillLib()}if(view==='discover')fillDiscover();if(view==='upcoming')fillUpcoming();if(view==='franchises')fillFranchises();if(view==='map')fillMap();if(view==='import')fillImp();if(view==='collection')fillCollection();if(view==='backup')offsiteStatus();refreshTagList();
  if(view!=='log'&&view!=='library')paintSel();
  themeLabel();
}
window.addEventListener('hashchange',route);

/* ---------- modal ---------- */
function buildForm(){
  $('#fType').innerHTML=TYPES.map(t=>`<option>${t}</option>`).join('');
  $('#fStatus').innerHTML=STATUSES.map(t=>`<option>${t}</option>`).join('');
  $('#fProgress').closest('.f').insertAdjacentHTML('afterend','<div class="f"><label for="fRelease">Release date (if not out yet)</label><input class="field" type="date" id="fRelease"></div>');
}
let coverData='';
const FIELDS={Title:'title',Type:'type',Status:'status',Platform:'platform',Started:'started',StartedApprox:'startedApprox',Finished:'finished',FinishedApprox:'finishedApprox',Progress:'progress',Release:'release',Score:'score',Liked:'liked',Disliked:'disliked',Drop:'dropReason',Revisit:'revisit',Repeats:'repeats',Ttb:'ttb',Recommend:'recommend',Franchise:'franchise',Related:'relatedTitle',Notes:'notes',Src:'src',SrcId:'srcId',Refreshed:'refreshed'};
function openModal(id,pre={}){
  if(!id&&!(pre&&pre.__full)){openAdd(pre);return}
  if(id&&demo){toast('This is an example entry. Add your own title to begin.');return}
  const e=id?entries.find(x=>x.id===id):null;if(id&&!e)return;
  $('#form').reset();const src=e||{status:'Planned',type:'Anime',...pre};
  $('#fId').value=e?e.id:'';$('#mTitle').textContent=e?'Edit title':'Add a title';$('#delBtn').style.visibility=e?'visible':'hidden';
  $('#delBtn').textContent='Delete';$('#delBtn').dataset.sure='';
  Object.entries(FIELDS).forEach(([k,p])=>{const el=$('#f'+k);if(el)el.value=src[p]??''});
  $('#fGenres').value=(src.genres||[]).join(', ');
  $('#fTags').value=(src.tags||[]).join(', ');$('#fFollow').checked=!!src.follow;paintTagPick();$('#fStamp').textContent=e?stampText(e):'';$('#rfBtn').hidden=!e;
  coverData=src.cover||'';paintCover();hint();
  $('#afMsg').textContent='';$('#lookup').hidden=true;$('#lookup').innerHTML='';$('#back').classList.add('open');setTimeout(()=>$('#fTitle').focus(),30);
}
function closeModal(){$('#back').classList.remove('open')}
function paintCover(){const t=$('#fTitle').value||'?';$('#covPrev').style.setProperty('--h',hue($('#fType').value));$('#covPrev').innerHTML=coverData?`<img src="${esc(coverData)}" alt="">`:`<div class="ph" style="font-size:24px">${esc(t[0].toUpperCase())}</div>`}
function hint(){
  {const t=$('#fTitle').value.trim().replace(/^Example:\s*/i,''),a=$('#findCov');a.href='https://www.google.com/search?tbm=isch&q='+encodeURIComponent(t+' '+$('#fType').value+' cover');a.setAttribute('aria-disabled',t?'false':'true')}
  const s=$('#fScore').value,id=$('#fId').value,t=$('#fTitle').value.trim().toLowerCase();
  const dup=t&&entries.some(e=>e.id!==id&&e.title.toLowerCase()===t&&!demo);
  const st=$('#fStarted').value,fn=$('#fFinished').value;let d='';
  if(ts(st)!=null&&ts(fn)!=null)d=` · ${Math.round((ts(fn)-ts(st))/864e5)} days`;
  let ap='';
  for(const [lbl,v] of [['Started',st],['Finished',fn]])if(v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||ts(v)==null)){ap=`${lbl} “${v}” is not a real day (use YYYY-MM-DD), so it will not be saved.`;break}
  if(!ap)for(const v of [$('#fStartedApprox').value.trim(),$('#fFinishedApprox').value.trim()]){
    if(!v)continue;const r=approxInterval(v);
    if(!r){ap=`“${v}” is not a period I can read (try 2022, May 2022, Summer 2022, Q1 2022 or 2019-2021, oldest year first), so statistics will ignore it.`;break}
    if(r.end-r.start>6*366*864e5)ap=`“${v}” covers more than 6 years, so it says very little about when.`;
  }
  $('#fHint').className='hint'+(dup||ap?' warn':'');
  const stv=$('#fStatus').value,keep=stv!=='Finished'&&stv!=='DNF'&&(fn||$('#fFinishedApprox').value.trim())?` · The finish date is kept, but not used while the status is ${stv}.`:'';
  $('#fHint').textContent=dup?'You already have a title with this name.':(ap||((s!==''?tier(+s)+d:d.slice(3))+keep));
}
function saveForm(ev){
  ev.preventDefault();
  const id=$('#fId').value,o={};
  Object.entries(FIELDS).forEach(([k,p])=>{const el=$('#f'+k);if(el)o[p]=el.value});
  o.genres=$('#fGenres').value;o.tags=$('#fTags').value;o.follow=$('#fFollow').checked;o.cover=coverData;o.score=$('#fScore').value;
  if(!o.title.trim())return;
  if(o.finished&&o.started&&o.finished<o.started){$('#fHint').className='hint warn';$('#fHint').textContent='Finish date is before the start date.';return}
  if(demo){entries=[];demo=false}
  const old=entries.find(x=>x.id===id),prevScore=old?old.score:null,n=norm({...(old||{}),...o,id:id||uid()});
  if(!old)n.added=n.updated=nowIso();
  if(old)Object.assign(old,n);else entries.unshift(n);
  persist(n);if(n.follow&&!(old&&old.follow===undefined&&false))followKick();closeModal();render();xSavedToast(n,old,prevScore);
}
function del(){
  const b=$('#delBtn');if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Click again to delete';return}
  const id=$('#fId').value,e=entries.find(x=>x.id===id);if(!e)return;
  entries=entries.filter(x=>x.id!==id);unpersist(id);closeModal();render();undoItem=e;toast(`Deleted “${e.title}”.`,'Undo',()=>{entries.unshift(undoItem);persist(undoItem);render()});
}
let tt;function toast(m,label,fn){
  $('#toastT').textContent=m;const b=$('#toastB');b.hidden=!label;b.textContent=label||'';b.onclick=()=>{fn&&fn();$('#toast').classList.remove('show')};
  $('#toast').classList.add('show');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('show'),label?6000:2600);
}
function setCover(file){
  if(!file)return;const r=new FileReader();
  r.onload=()=>{const im=new Image();im.onload=()=>{const w=Math.min(300,im.width),h=Math.round(im.height*w/im.width),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);coverData=c.toDataURL('image/jpeg',.78);paintCover()};im.src=r.result};
  r.readAsDataURL(file);
}

let lkT=null,lkSeq=0,results=[];
function lookupSoon(){
  clearTimeout(lkT);
  const q=$('#fTitle').value.trim();
  if(q.length<3||$('#fId').value){return}
  lkT=setTimeout(lookup,500);
}
async function lookup(){
  const q=$('#fTitle').value.trim().replace(/^Example:\s*/i,'');
  const box=$('#lookup'),m=$('#afMsg');
  if(q.length<2){m.className='hint warn';m.textContent='Type at least two letters first.';return}
  const seq=++lkSeq;m.className='hint';m.textContent='Searching…';
  try{
    const r=await API('search?q='+encodeURIComponent(q));
    if(seq!==lkSeq)return;
    results=r.results||[];
    box.hidden=!results.length;
    box.innerHTML=results.map((x,i)=>`<button type="button" class="lk" data-pick="${i}">${x.cover?`<img src="${esc(x.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'<span class="lkph"></span>'}<span><b>${esc(x.title)}</b><small>${esc([x.type,x.year,x.creator].filter(Boolean).join(' · '))}</small></span></button>`).join('');
    const bad=(r.errors||[]).length?` ${r.errors.join(', ')} did not respond.`:'';
    m.className='hint'+(bad&&!results.length?' warn':'');
    m.textContent=(results.length?'Pick a match to fill the form.':'No matches. Try another spelling.')+bad;
  }catch(e){if(seq===lkSeq){m.className='hint warn';m.textContent='Lookup failed. Check the server has internet access.'}}
}
async function pick(i){
  const x=results[i];if(!x)return;
  const m=$('#afMsg');$('#lookup').hidden=true;m.className='hint';m.textContent='Filling in…';
  let d={};
  if(x.src==='steam'){try{d=await API('details?src=steam&id='+encodeURIComponent(x.id))}catch(e){}}
  const set=(id,v,force)=>{const el=$(id);if(v&&(force||!el.value.trim()))el.value=v};
  const genres=(x.genres&&x.genres.length?x.genres:d.genres)||[];
  set('#fTitle',x.title,true);$('#fSrc').value=x.src||'';$('#fSrcId').value=x.id||'';
  if(TYPES.includes(x.type))$('#fType').value=x.type;
  set('#fPlatform',x.platform);set('#fGenres',genres.join(', '));set('#fProgress',x.length);
  const hrs=hoursFor(x.title,results,x.hours);if(hrs)set('#fTtb',hrs);
  const syn=x.synopsis||d.synopsis;if(syn)set('#fNotes','Synopsis: '+syn);
  if(x.cover){
    try{const c=await API('cover',{method:'POST',body:JSON.stringify({url:x.cover})});coverData=c.path}
    catch(e){m.className='hint warn';m.textContent='Filled the details, but the cover could not be saved.'}
  }
  paintCover();hint();
  if(m.className==='hint')m.textContent='Filled from '+(x.src==='anilist'?'AniList':x.src==='openlibrary'?'Open Library':x.src==='steam'?'Steam':x.src==='rawg'?'RAWG':x.src==='igdb'?'IGDB':'TMDB')+'. Check it, then save.';
}

/* ---------- export / import ---------- */
const cell=(e,k)=>k==='_days'?(daysOf(e)??''):k==='genres'?e.genres.join(', '):k==='tags'?e.tags.join(', '):e[k]??'';
async function save(name,data){
  const blob=data instanceof Blob?data:new Blob([data]);
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('File ready.');
}
let xlsxP=null;
function loadXlsx(){  /* SheetJS is ~900 KB, so it is fetched the first time a spreadsheet is imported or exported */
  if(window.XLSX)return Promise.resolve(window.XLSX);
  if(!xlsxP)xlsxP=new Promise((res,rej)=>{const s=document.createElement('script');s.src='/vendor/xlsx.full.min.js';
    s.onload=()=>window.XLSX?res(window.XLSX):(xlsxP=null,rej(new Error('The Excel library did not start.')));s.onerror=()=>{xlsxP=null;rej(new Error('The Excel library did not load.'))};document.head.appendChild(s)});
  return xlsxP;
}
async function exportX(kind){
  if(!dl||demo)return;const rows=[COLS.map(c=>c[0]),...entries.map(e=>COLS.map(c=>cell(e,c[1])))];
  if(kind==='json'){Promise.all([API('collections'),API('capsules')]).then(([c,caps])=>save('mediavault-backup.json',JSON.stringify({app:'MediaVault',version:5,exportedAt:new Date().toISOString(),entries,settings,sessions,journal,ratings:rates,collections:c.items,capsules:caps},null,2)),
    ()=>toast('Export needs the server, so that nothing is left out. Try again when it is reachable.'));return}
  if(kind==='csv')return save('mediavault-library.csv','﻿'+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(',')).join('\r\n'));
  try{await loadXlsx()}catch(e){return toast('The Excel library did not load. Check your connection, or use CSV instead.')}
  const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet(rows);
  ws['!cols']=[34,11,16,20,12,12,16,13,16,7,16,9,40,40,28,9,12,28,18,22].map(w=>({wch:w}));ws['!freeze']={xSplit:1,ySplit:1};
  XLSX.utils.book_append_sheet(wb,ws,'Log');
  const sum=[['Type','Total','Finished','Dropped','Avg score'],...[...new Set(entries.map(e=>e.type))].sort().map(t=>{const l=entries.filter(e=>e.type===t);return [t,l.length,l.filter(e=>e.status==='Finished').length,l.filter(e=>e.status==='DNF').length,avg(l)==null?'':+avg(l).toFixed(2)]})];
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sum),'Summary');
  save(`media-log-${THIS_YEAR}.xlsx`,XLSX.write(wb,{type:'array',bookType:'xlsx'}));
}
const MAP={'Title':'title','Type':'type','Platform / Source':'platform','Genre / Tags':'genres','Status':'status','Started':'started','Started (Approx)':'startedApprox','Finished / DNF':'finished','Finished (Approx)':'finishedApprox','Progress / Length':'progress','Score /10':'score','What I liked':'liked','What I disliked':'disliked','DNF / drop reason':'dropReason','Revisit?':'revisit','Recommend?':'recommend','Notes':'notes','Franchise':'franchise','Franchise / Universe':'franchise','Related title':'relatedTitle','Related Title':'relatedTitle','Replays':'repeats','Time to beat (h)':'ttb','Lists / tags':'tags','Added':'added','Last changed':'updated','Release date':'release'};
/* The app's own export is restored by the server, which can put back everything in it. */
async function restoreBackup(d,skipExamples){
  if(pending||dirty.size||setDirty)throw Error('Some changes are not saved yet. Wait for them, then restore again.');
  if(skipExamples)d.entries=d.entries.filter(x=>!/^example:/i.test(String(x.title||'')));
  const r=await API('restore',{method:'POST',body:JSON.stringify(d)});
  const extra=['sessions','journal','ratings','collections','capsules','settings'].filter(k=>r[k]).map(k=>`${r[k]} ${k}`).join(', ');
  alert(`Restored: ${r.added} added, ${r.updated} updated, ${r.kept} unchanged or newer here${r.skipped?`, ${r.skipped} skipped as invalid`:''}.${extra?'\nAlso: '+extra+'.':''}`);
  location.reload();
}
async function importFile(f){
  const msg=$('#impMsg'),skip=$('#skipEx').checked;let incoming=[],impSet=null;
  try{
    if(/\.json$/i.test(f.name)){const d=JSON.parse(await f.text());
      if(d&&d.app==='MediaVault'&&Array.isArray(d.entries))return restoreBackup(d,skip);impSet=d&&!Array.isArray(d)&&d.settings&&typeof d.settings==='object'?d.settings:null;incoming=(Array.isArray(d)?d:d.entries||[]).map(x=>({...x}))}
    else{
      try{await loadXlsx()}catch(e){throw Error('The spreadsheet reader did not load. Check your connection and retry.')}
      const wb=XLSX.read(await f.arrayBuffer(),{cellDates:true});let found=false;
      for(const name of wb.SheetNames){
        const rows=XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:'',raw:true}),hi=rows.findIndex(r=>String(r[0]).trim()==='Title');
        if(hi<0)continue;found=true;const h=rows[hi].map(x=>String(x).trim());
        rows.slice(hi+1).forEach(r=>{
          const o={};h.forEach((k,i)=>{const p=MAP[k];if(p&&r[i]!=='')o[p]=r[i]});
          if(o.title&&(o.type||o.status))incoming.push(o);
        });
        break;
      }
      if(!found)throw Error('No sheet with a “Title” header row was found.');
    }
    if(skip)incoming=incoming.filter(x=>!/^example:/i.test(String(x.title||'')));
    incoming=incoming.filter(x=>String(x.title||'').trim());
    if(!incoming.length)throw Error('No usable rows found.');
    if(demo){entries=[];demo=false}
    const by=new Map(entries.map(e=>[e.title.toLowerCase(),e]));let add=0,upd=0;const touched=[];
    incoming.forEach(x=>{
      const n=norm(x),old=by.get(n.title.toLowerCase());
      if(old){Object.keys(n).forEach(k=>{if(k!=='id'&&n[k]!==''&&!(Array.isArray(n[k])&&!n[k].length))old[k]=n[k]});touched.push(old);upd++}
      else{entries.push(n);by.set(n.title.toLowerCase(),n);touched.push(n);add++}
    });
    if(impSet&&Array.isArray(impSet.goals)&&!(settings.goals||[]).length){settings.goals=impSet.goals;saveSettings()}
    persistMany(touched);render();toast(`Imported: ${add} added, ${upd} updated.`);
  }catch(err){msg.className='hint warn';msg.textContent=err.message||'Import failed.'}
}

/* ---------- bulk select + edit ---------- */
let selMode=false,lastSel=null;const sel=new Set();
const listEls=()=>[...document.querySelectorAll('#list [data-open]')];
function paintSel(){
  document.body.classList.toggle('selecting',selMode);
  listEls().forEach(el=>el.classList.toggle('sel',sel.has(el.dataset.open)));
  $('#selBar').classList.toggle('on',selMode&&(view==='log'||view==='library'));
  $('#selN').textContent=sel.size+' selected';
  $('#selEdit').disabled=$('#selDel').disabled=!sel.size;{const c=$('#selCol');if(c)c.disabled=!sel.size}
}
function toggleSel(id,shift){
  const ids=listEls().map(el=>el.dataset.open);
  if(shift&&lastSel&&ids.includes(lastSel)){const a=ids.indexOf(lastSel),b=ids.indexOf(id);ids.slice(Math.min(a,b),Math.max(a,b)+1).forEach(i=>sel.add(i))}
  else sel.has(id)?sel.delete(id):sel.add(id);
  lastSel=id;paintSel();
}
const selEntries=()=>entries.filter(e=>sel.has(e.id));
function openBulk(){
  if(!sel.size)return;
  $('#bStatus').innerHTML='<option value="">Keep as is</option>'+STATUSES.map(t=>`<option>${t}</option>`).join('');
  $('#bType').innerHTML='<option value="">Keep as is</option>'+TYPES.map(t=>`<option>${esc(t)}</option>`).join('');
  ['bStarted','bFinished','bPlatform','bFranchise','bTagAdd','bTagDel','bFollow'].forEach(i=>$('#'+i).value='');
  $('#bWarn').textContent='';
  const l=selEntries(),ex=l.filter(e=>e.started||e.finished).length;
  $('#bulkSum').textContent=`${l.length} title${l.length===1?'':'s'} selected`+(ex?` · ${ex} already have an exact date`:'');
  $('#bulkBack').classList.add('open');setTimeout(()=>$('#bFinished').focus(),50);
}
const closeBulk=()=>$('#bulkBack').classList.remove('open');
$('#bulkForm').addEventListener('submit',ev=>{
  ev.preventDefault();
  const st=$('#bStarted').value.trim(),fi=$('#bFinished').value.trim(),same=$('#bSame').checked,skip=$('#bSkip').checked;
  const bad=[['Started',st],['Finished',fi]].filter(([,v])=>v&&!approxInterval(v));
  if(bad.length){$('#bWarn').className='hint warn';$('#bWarn').textContent='Could not read: '+bad.map(b=>b[0]).join(', ')+'. Try 2022, May 2022, Summer 2022 or 2019-2021.';return}
  const f={status:$('#bStatus').value,type:$('#bType').value,platform:$('#bPlatform').value.trim(),franchise:$('#bFranchise').value.trim()};
  const ta=normTags($('#bTagAdd').value),td=normTags($('#bTagDel').value).map(x=>x.toLowerCase());
  const fol=$('#bFollow').value,prev=[],touched=[];let skipped=0;
  selEntries().forEach(e=>{
    const before=cloneEntry(e);let ch=false;
    if(st||fi){
      if(skip&&(e.started||e.finished))skipped++;
      else{
        const sta=st||(same&&fi&&!e.startedApprox?fi:'');
        if(fi&&e.finishedApprox!==fi){e.finishedApprox=fi;ch=true}
        if(sta&&e.startedApprox!==sta){e.startedApprox=sta;ch=true}
      }
    }
    for(const k of ['status','type','platform','franchise'])if(f[k]&&e[k]!==f[k]){e[k]=f[k];ch=true}
    if(ta.length||td.length){const nt=normTags([...e.tags.filter(t=>!td.includes(t.toLowerCase())),...ta]);if(JSON.stringify(nt)!==JSON.stringify(e.tags)){e.tags=nt;ch=true}}
    if(fol!==''&&e.follow!==(fol==='1')){e.follow=fol==='1';ch=true}
    if(ch){prev.push(before);touched.push(e)}
  });
  persistMany(touched);if(fol==='1'&&touched.length)followKick();closeBulk();sel.clear();render();
  toast(`Updated ${prev.length} title${prev.length===1?'':'s'}${skipped?` (${skipped} skipped: exact date)`:''}.`,prev.length?'Undo':'',()=>{
    const back=[];prev.forEach(b=>{const e=entries.find(x=>x.id===b.id);if(e){const u=e.updated;Object.assign(e,b);e.updated=u;back.push(e)}});persistMany(back);render();
  });
});
function bulkDelete(btn){
  if(!sel.size)return;
  if(btn.dataset.sure!=='1'){btn.dataset.sure='1';btn.textContent='Click again: delete '+sel.size;setTimeout(()=>{btn.dataset.sure='';btn.textContent='Delete'},4000);return}
  btn.dataset.sure='';btn.textContent='Delete';
  const gone=selEntries();persistMany([],gone.map(e=>e.id));entries=entries.filter(e=>!sel.has(e.id));sel.clear();render();
  toast(`Deleted ${gone.length} title${gone.length===1?'':'s'}.`,'Undo',()=>{entries.unshift(...gone);persistMany(gone);render()});
}

/* ---------- extras: time, franchises, picker, covers, quick add, recap page ---------- */
let grp=false,frSug=[],nxCur=null,covBusy=false,covStop=false,qaBusy=false;
const PACE={ep:24,film:100,ch:5,page:2};
function hoursOf(e,any){
  if(!any&&e.status==='Planned')return 0;const p=e.progress||'',m=1+(e.repeats||0);
  if(e.type==='Anime')return /movie/i.test(p)?PACE.film*m/60:numIn(p,/(\d+)(?:\s*\/\s*\d+)?\s*eps?/i)*PACE.ep*m/60;
  if(READ.includes(e.type))return (numIn(p,/(\d+)(?:\s*\/\s*\d+)?\s*ch/i)||numIn(p,/ch\.?\s*(\d+)/i))*PACE.ch*m/60;
  if(e.type==='Book')return (any||e.status==='Finished'?numIn(p,/(\d+)\s*pages?/i):0)*PACE.page*m/60;
  if(e.type==='Game')return numIn(p,/(\d+(?:\.\d+)?)\s*h\b/i)||((any||e.status==='Finished')&&e.ttb?e.ttb*m:0);
  return 0;
}
const sumH=l=>l.reduce((a,e)=>a+hoursOf(e),0);
const fmtH=h=>h>=100?Math.round(h).toLocaleString()+'h':h>=10?Math.round(h)+'h':h.toFixed(1)+'h';
function timePanel(){
  const by={};entries.filter(inYear).forEach(e=>{const h=hoursOf(e);if(h>0)by[e.type]=(by[e.type]||0)+h});
  const rows=Object.entries(by).sort((a,b)=>b[1]-a[1]),tot=rows.reduce((a,r)=>a+r[1],0);
  return `<div class="panel"><h3>Time spent <small>${yLab()} · estimate</small></h3>${rows.length?`<div class="num" style="font-size:26px;font-weight:700;margin-bottom:10px">${Math.round(tot).toLocaleString()}h <span class="muted" style="font-size:13px;font-weight:400">≈ ${(tot/24).toFixed(1)} days</span></div>${lb(rows,rows[0][1],n=>fmtH(n))}`:'<div class="empty">Progress like “12 eps”, “40 ch” or “41h” gives time estimates.</div>'}<p class="hint">Assumes ${PACE.ep} min per episode, ${PACE.film} per film, ${PACE.ch} per chapter and ${PACE.page} per page. Games use logged playtime, or time to beat when a finished game has none. Replays count extra.</p></div>`;
}
function compPanel(){
  if(isAll())return `<div class="panel"><h3>Year over year</h3><div class="empty">Pick a single year to compare it with the one before.</div></div>`;
  const stat=y=>{const l=entries.filter(e=>yearOf(e)===y);return {fin:l.filter(e=>e.status==='Finished').length,dnf:l.filter(e=>e.status==='DNF').length,h:sumH(l),a:avg(l)}};
  const A=stat(year-1),B=stat(year),d=(x,y,r=0)=>{if(x==null||y==null)return '–';const z=+(y-x).toFixed(r);return (z>0?'+':'')+z};
  const row=(l,x,y,f,r)=>`<tr><td>${l}</td><td class="r num">${f(x)}</td><td class="r num">${f(y)}</td><td class="r num">${d(x,y,r)}</td></tr>`;
  return `<div class="panel"><h3>${year} vs ${year-1}</h3><div class="tw"><table><thead><tr><th></th><th class="r">${year-1}</th><th class="r">${year}</th><th class="r">Change</th></tr></thead><tbody>
  ${row('Finished',A.fin,B.fin,v=>v,0)}${row('Dropped',A.dnf,B.dnf,v=>v,0)}${row('Hours',A.h,B.h,v=>Math.round(v)+'h',0)}${row('Avg score',A.a,B.a,f1,1)}</tbody></table></div><p class="hint">Only titles with a date or approximate date are counted.</p></div>`;
}

/* franchises */
const famOf=t=>({Anime:'v',Game:'g',Book:'b',Movie:'f',TV:'f'}[t]||(READ.includes(t)?'m':'o'));
const STOP=new Set('my no re to the a an i in on of is at as go so'.split(' '));
function frKey(e){
  const w=e.title.toLowerCase().replace(/^\[|\]$/g,'').replace(/^(the|a|an)\s+/,'').split(/[^a-z0-9À-￿]+/).filter(Boolean);if(!w.length)return '';
  const f=w[0];if(/^\d+$/.test(f)||f.length>=4||(f.length>=2&&!STOP.has(f)))return f;return w.length>1?f+' '+w[1]:f;
}
function frSuggestions(){
  const g={};entries.forEach(e=>{if(e.franchise)return;const k=frKey(e);if(k)(g[famOf(e.type)+'|'+k]??=[]).push(e)});
  return Object.entries(g).filter(([,l])=>l.length>=2).map(([key,l])=>{
    const toks=l.map(e=>e.title.replace(/^\[|\]$/g,'').split(/\s+/));let n=0;
    while(toks.every(t=>t[n]&&t[n].toLowerCase()===toks[0][n].toLowerCase()))n++;
    const k=key.split('|')[1];let name=n?toks[0].slice(0,n).join(' ').replace(/[:\-–,]+$/,'').split(/:\s/)[0].trim():k[0].toUpperCase()+k.slice(1);
    return {name,list:l,strong:n};
  }).sort((a,b)=>b.strong-a.strong||b.list.length-a.list.length);
}
function openFr(){
  frSug=frSuggestions();
  $('#frList').innerHTML=frSug.length?frSug.map((x,i)=>`<div style="border-bottom:1px solid var(--line);padding-bottom:10px"><label class="bulk-opt"><input type="checkbox" data-frc="${i}" checked><input class="field" data-frn="${i}" aria-label="Franchise name" value="${esc(x.name)}" style="flex:1;min-width:0"><span class="muted num">${x.list.length}</span></label><span class="hint">${x.list.slice(0,6).map(e=>esc(e.title)).join(' · ')}${x.list.length>6?' …':''}</span></div>`).join(''):'<div class="empty">No obvious groups. Titles that start with the same word show up here.</div>';
  $('#frBack').classList.add('open');
}
function applyFr(){
  const changed=[];
  frSug.forEach((x,i)=>{
    if(!$(`[data-frc="${i}"]`).checked)return;const name=$(`[data-frn="${i}"]`).value.trim();if(!name)return;
    x.list.forEach(e=>{if(!e.franchise){e.franchise=name;changed.push(e)}});
  });
  persistMany(changed);$('#frBack').classList.remove('open');render();
  toast(`Franchise set on ${changed.length} title${changed.length===1?'':'s'}.`,changed.length?'Undo':'',()=>{changed.forEach(e=>{e.franchise=''});persistMany(changed);render()});
}

/* what next */
function nextPanel(){
  const pl=entries.filter(e=>e.status==='Planned');if(!pl.length||demo)return '';
  const types=[...new Set(pl.map(e=>e.type))].sort(),gens=[...new Set(pl.flatMap(e=>e.genres))].sort(),ptags=[...new Set(pl.flatMap(e=>e.tags||[]))].sort((a,b)=>a.localeCompare(b));
  return `<div class="panel" style="margin-bottom:14px"><h3>What next? <small>${pl.length} planned</small></h3>
  <div class="tools"><select class="field" id="nxType" aria-label="Type"><option value="">Any type</option>${types.map(t=>`<option>${esc(t)}</option>`).join('')}</select>
  <select class="field" id="nxGenre" aria-label="Genre"><option value="">Any genre</option>${gens.map(t=>`<option>${esc(t)}</option>`).join('')}</select>
  <select class="field" id="nxLen" aria-label="Length"><option value="">Any length</option><option value="s">Short (up to 6h)</option><option value="m">Medium (6 to 20h)</option><option value="l">Long (20h+)</option></select>
  <select class="field" id="nxTime" aria-label="Time tonight"><option value="">Any time</option><option value="1">Up to 1h</option><option value="2">Up to 2h</option><option value="3">Up to 3h</option></select>
  ${ptags.length?`<select class="field" id="nxTag" aria-label="Your tag"><option value="">Any tag</option>${ptags.map(t=>`<option>${esc(t)}</option>`).join('')}</select>`:''}
  <button class="btn primary" data-act="nx-pick">Pick for me</button></div><p class="hint" style="margin:8px 0 0">With a time limit, anime, TV and manga always count (you can stop anywhere). Games, books and films need a known length.</p><div id="nxOut" style="margin-top:14px"></div></div>`;
}
function nxPick(){
  const t=$('#nxType').value,g=$('#nxGenre').value,len=$('#nxLen').value,tm=+$('#nxTime').value||0,tg=$('#nxTag')?$('#nxTag').value:'';
  let pl=entries.filter(e=>e.status==='Planned'&&(!t||e.type===t)&&(!g||e.genres.includes(g))&&(!tg||hasTag(e,tg)));
  if(tm)pl=pl.filter(e=>fitsTonight(e,tm));
  if(len)pl=pl.filter(e=>{const h=hoursOf(e,true);return h>0&&(len==='s'?h<=6:len==='m'?h>6&&h<=20:h>20)});
  const out=$('#nxOut');if(!pl.length){out.innerHTML='<div class="empty">Nothing planned matches. Loosen a filter.</div>';return}
  const pool=pl.length>1?pl.filter(e=>e.id!==nxCur):pl,e=pool[Math.floor(Math.random()*pool.length)];nxCur=e.id;const h=hoursOf(e,true);
  out.innerHTML=`<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="width:72px;flex:none">${cover(e,false)}</div><div style="flex:1;min-width:160px"><b data-open="${esc(e.id)}" style="cursor:pointer">${esc(e.title)}</b><span class="muted" style="font-size:12px;display:block">${esc(e.type)}${e.genres.length?' · '+esc(e.genres.slice(0,3).join(', ')):''}${e.progress?' · '+esc(e.progress):''}${h?' · ≈ '+fmtH(h):''}</span></div><div class="tools"><button class="btn primary" data-start="${esc(e.id)}">Start it</button><button class="btn" data-act="nx-pick">Another</button>${aiChat?`<button class="btn" data-why="${esc(e.id)}" data-why-time="${tm}" data-why-hours="${h||0}">Why it fits</button>`:''}</div></div><div id="nxWhy" aria-live="polite" style="margin-top:10px"></div>`;
}
function startIt(id){
  const e=entries.find(x=>x.id===id);if(!e)return;e.status='In progress';if(!e.started&&!e.startedApprox)e.started=TODAY;persist(e);render();toast(`Started “${e.title}”.`);
}

/* covers + quick add helpers */
const bg2=s=>{s=foldT(s,true);const r=new Set();for(let i=0;i<s.length-1;i++)r.add(s.slice(i,i+2));return r};
const sim=(a,b)=>{const x=bg2(a),y=bg2(b);if(!x.size||!y.size)return 0;let n=0;x.forEach(v=>y.has(v)&&n++);return 2*n/(x.size+y.size)};
const MANGAISH=['Manga','Manhwa','Manhua','Light novel','Web novel'];
const fits=(t,r)=>t==='Game'?r.type==='Game':t==='Book'?r.type==='Book':t==='Anime'?r.type==='Anime':READ.includes(t)?MANGAISH.includes(r.type):(t==='Movie'||t==='TV')?(r.type==='Movie'||r.type==='TV'):true;
/* Time to beat from a search: prefer IGDB's data, fall back to the best similar result with hours (RAWG is rough). */
function hoursFor(title,results,own){
  const c=results.filter(r=>r.type==='Game'&&r.hours&&sim(title,r.title)>=.6).sort((a,b)=>sim(title,b.title)-sim(title,a.title));
  const ig=c.find(r=>r.src==='igdb');return ig?ig.hours:(own||(c[0]||{}).hours||null);
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function bestHit(title,type){
  const d=await API('search?q='+encodeURIComponent(title));
  const c=(d.results||[]).filter(r=>fits(type,r)).map(r=>[sim(title,r.title),r]).sort((a,b)=>b[0]-a[0])[0];
  return c&&c[0]>=0.55?c[1]:null;
}
const setMsg=(id,t)=>{const m=$('#'+id);if(m)m.textContent=t};
async function ttbRun(){
  if(covBusy||demo)return;
  const over=!!($('#ttbAll')&&$('#ttbAll').checked);
  try{const h=await API('health');
    if(!h.igdb&&!h.rawg){setMsg('ttbMsg','The server has no IGDB or RAWG key yet. IGDB is the accurate one: see the steps in the chat, then restart the container.');return}
    if(over&&!h.igdb){setMsg('ttbMsg','Overwriting needs IGDB. RAWG times are too rough to replace existing ones.');return}}
  catch(err){setMsg('ttbMsg','Could not reach the server.');return}
  covBusy=true;covStop=false;const todo=entries.filter(e=>e.type==='Game'&&(over||!e.ttb));let ok=0,i=0;
  try{for(const e of todo){
    if(covStop)break;i++;setMsg('ttbMsg',`Checking ${i} / ${todo.length}: ${e.title}`);
    try{const d=await API('search?q='+encodeURIComponent(e.title)+'&only=igdb,rawg'),h=hoursFor(e.title,d.results||[]);
      if(h){e.ttb=h;persist(e);ok++}}catch(err){}
    await sleep(150);
  }}finally{covBusy=false}   /* the flag is cleared however the loop ends */
  setMsg('ttbMsg',`${covStop?'Stopped':'Done'}: ${ok} time${ok===1?'':'s'} filled, ${i-ok} not found.`);
}
async function coverRun(){
  if(covBusy||demo)return;covBusy=true;covStop=false;
  const todo=entries.filter(e=>!e.cover);let ok=0,i=0;
  try{for(const e of todo){
    if(covStop)break;i++;setMsg('covMsg',`Checking ${i} / ${todo.length}: ${e.title}`);
    try{const r=await bestHit(e.title.replace(/^Example:\s*/i,''),e.type);
      if(r&&r.cover){const c=await API('cover',{method:'POST',body:JSON.stringify({url:r.cover})});e.cover=c.path;persist(e);ok++}}catch(err){}
    await sleep(150);
  }}finally{covBusy=false}
  setMsg('covMsg',`${covStop?'Stopped':'Done'}: ${ok} cover${ok===1?'':'s'} added, ${i-ok} not found.`);
}
const quickPanel=()=>`<div class="panel"><h3>Quick add from a list</h3><p>One title per line, with optional extras after pipes: <code>Title | Type | Status | Score | Year</code>. Example: <code>Solo Leveling | manhwa | Finished | 8.5 | 2023</code>. Types: anime, manga, manhwa, manhua, book, game, light novel, web novel, movie, tv. Each title is looked up for cover, genres and length.</p>
<textarea class="field" id="qaText" aria-label="Titles to add, one per line" rows="8" style="width:100%" placeholder="Solo Leveling | manhwa | Finished | 8.5 | 2023&#10;Project Hail Mary | book | Finished | 9 | 2022&#10;Vagabond | manga | Planned"></textarea>
<div class="tools" style="margin-top:10px"><select class="field" id="qaStatus" aria-label="Default status">${STATUSES.map(t=>`<option ${t==='Finished'?'selected':''}>${t}</option>`).join('')}</select><input class="field" id="qaPeriod" aria-label="Default period" placeholder="Default period, e.g. 2022" style="max-width:200px"><label class="bulk-opt"><input type="checkbox" id="qaLook" checked> Look up info and covers</label><button class="btn primary" data-act="qa-run" ${demo?'disabled':''}>Add all</button></div><p class="hint" id="qaMsg" style="margin-top:8px"></p></div>`;
const coverPanel=()=>{const n=demo?0:entries.filter(e=>!e.cover).length,g=demo?0:entries.filter(e=>e.type==='Game'&&!e.ttb).length,tg=demo?0:entries.filter(e=>e.type==='Game').length;return `<div class="panel"><h3>Game times</h3><p>${g} game${g===1?'':'s'} without a time to beat. This fills it from IGDB's time-to-beat data (needs <code>IGDB_ID</code> and <code>IGDB_SECRET</code> in docker-compose), or RAWG's rougher average if that is all you set. Finished games with no logged playtime then count with that time in your stats.</p><div class="tools"><button class="btn primary" data-act="ttb-run" ${tg?'':'disabled'}>Fill game times</button><button class="btn" data-act="cov-stop">Stop</button><label class="bulk-opt"><input type="checkbox" id="ttbAll"> Also replace existing times</label></div><p class="hint" id="ttbMsg" style="margin-top:8px"></p></div><div class="panel"><h3>Covers</h3><p>${n} title${n===1?'':'s'} without a cover. This looks each one up and saves the best match on your server, at about a second per title. You can stop at any time.</p><div class="tools"><button class="btn primary" data-act="cov-run" ${n?'':'disabled'}>Find missing covers</button><button class="btn" data-act="cov-stop">Stop</button></div><p class="hint" id="covMsg" style="margin-top:8px"></p></div>`};
const ST_W={finished:'Finished',done:'Finished',dnf:'DNF',dropped:'DNF',planned:'Planned',reading:'In progress','in progress':'In progress','on hold':'On hold'};
const TH={book:'Book',manhwa:'Manhwa',manga:'Manga',manhua:'Manhua',anime:'Anime',game:'Game','light novel':'Light novel',ln:'Light novel','web novel':'Web novel',movie:'Movie',tv:'TV'};
async function quickAdd(){
  if(qaBusy||demo)return;
  const lines=$('#qaText').value.split('\n').map(x=>x.trim()).filter(x=>x&&!x.startsWith('#'));if(!lines.length)return;
  const defS=$('#qaStatus').value,defP=$('#qaPeriod').value.trim(),look=$('#qaLook').checked;
  if(defP&&!approxInterval(defP)){setMsg('qaMsg','Could not read the default period. Try 2022, May 2022 or Summer 2022.');return}
  qaBusy=true;const added=[],skipped=[],bad=[],nz=x=>foldT(x);
  try{for(let i=0;i<lines.length;i++){
    const parts=lines[i].split(/\s*[|\t]\s*/),title=parts[0];if(!title)continue;
    const hint=TH[(parts[1]||'').toLowerCase()],status=ST_W[(parts[2]||'').toLowerCase()]||defS,sc=parseFloat(parts[3]),per=(parts[4]||'').trim()||defP;
    setMsg('qaMsg',`Adding ${i+1} / ${lines.length}: ${title}`);
    let hit=null;if(look){try{hit=await bestHit(title,hint||'')}catch(err){}}
    if(hit&&hint&&hit.type!==hint&&!(MANGAISH.includes(hint)&&MANGAISH.includes(hit.type)))hit=null;
    const typ=hint||(hit&&hit.type)||'Other',name=(hit&&hit.title)||title,when=parseWhen(per);
    if(when===null){bad.push(title);continue}   /* same rule as adding one title: an invalid exact date is refused, not guessed */
    if(entries.some(e=>famOf(e.type)===famOf(typ)&&nz(e.title)===nz(name))){skipped.push(name);continue}
    let cov='';if(hit&&hit.cover){try{cov=(await API('cover',{method:'POST',body:JSON.stringify({url:hit.cover})})).path}catch(err){}}
    const fin=status==='Finished'||status==='DNF',n=norm({title:name,type:typ,status,score:isNaN(sc)?'':sc,genres:hit?hit.genres:[],progress:hit?hit.length:'',platform:hit?hit.platform:'',ttb:hit&&hit.hours||'',cover:cov,src:hit?hit.src:'',srcId:hit?hit.id:'',added:nowIso(),
      finished:fin&&when.exact||'',started:!fin&&status!=='Planned'&&when.exact||'',finishedApprox:fin&&when.approx||'',startedApprox:status!=='Planned'&&when.approx||''});
    entries.unshift(n);persist(n);added.push(n);await sleep(150);
  }}finally{qaBusy=false}
  setMsg('qaMsg',`Added ${added.length}${skipped.length?`, skipped ${skipped.length} already in your library`:''}${bad.length?`, ${bad.length} not added because the date was not understood (${bad.slice(0,3).join(', ')}${bad.length>3?'…':''})`:''}.`);
  if(added.length){$('#qaText').value='';toast(`Added ${added.length} title${added.length===1?'':'s'}.`,'Undo',()=>{persistMany([],added.map(e=>e.id));entries=entries.filter(e=>!added.includes(e));render()})}
}
function exportRecap(){
  const clone=$('#view').cloneNode(true);
  clone.querySelectorAll('.tools,[data-act],.banner').forEach(n=>n.remove());
  clone.querySelectorAll('[data-open]').forEach(n=>{n.removeAttribute('data-open');n.style.cursor='default'});
  const css=[...document.querySelectorAll('style')].map(x=>x.textContent).join('\n'),links=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>l.outerHTML).join(''),r=document.documentElement;
  const t=isAll()?'My media, all time':'My media in '+year;
  save(`recap-${isAll()?'all-time':year}.html`,`<!doctype html><html lang="en"${r.dataset.theme?` data-theme="${r.dataset.theme}"`:''}${r.dataset.skin?` data-skin="${r.dataset.skin}"`:''}${r.dataset.mode?` data-mode="${r.dataset.mode}"`:''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title>${links}<style>${css}</style></head><body><div class="app" style="display:block"><main class="main" style="max-width:980px;margin:0 auto;padding:24px 16px"><h1 style="margin-bottom:16px">${t}</h1>${clone.innerHTML}</main></div></body></html>`);
}

/* ---------- follow: alerts for new sequels, games in Discover ---------- */
const al={list:[],last:'',err:'',running:false,followed:0,ntfy:false,igdb:false,loaded:false,t:0};
const setIg=m=>{al.igNote=m;setMsg('igMsg',m)},setFol=m=>{al.folNote=m;setMsg('folMsg',m)};
const unread=()=>al.list.filter(a=>!a.read);
async function loadAlerts(){
  try{const d=await API('alerts');Object.assign(al,{list:d.alerts||[],last:d.last||'',err:d.error||'',running:!!d.running,followed:d.followed||0,ntfy:!!d.ntfy,igdb:!!d.igdb,loaded:true,t:Date.now()})}catch(e){}
  paintBadge();if(view==='discover')fillFollow();else if(view==='overview')render();
}
function paintBadge(){
  try{const k=unread().length;const r=k?navigator.setAppBadge?.(k):navigator.clearAppBadge?.();r&&r.catch&&r.catch(()=>{})}catch(e){}  /* home-screen icon count (installed PWA); unsupported browsers skip it */
  const a=document.querySelector('#nav a[data-nav="discover"]');if(!a)return;
  let b=a.querySelector('.nbadge');const n=unread().length;
  if(!n){if(b)b.remove();return}
  if(!b){b=document.createElement('span');b.className='nbadge';a.appendChild(b)}
  b.textContent=n>99?'99+':n;
}
async function syncLinks(){  /* adopt links the server made on its own, so an edit here cannot wipe them */
  try{
    const list=await API('entries');let n=0;
    list.forEach(s=>{const e=entries.find(x=>x.id===s.id);if(!e)return;
      if(!e.igdb&&s.igdb){e.igdb=String(s.igdb);n++}
      if(!(e.src==='anilist'&&e.srcId)&&s.src==='anilist'&&s.srcId){e.src='anilist';e.srcId=String(s.srcId);n++}});
    if(n&&view==='discover')fillFollow();
  }catch(err){}
}
async function followKick(){
  qWrite(()=>API('follow/check',{method:'POST',body:'{}'}));
  for(let i=0;i<60;i++){await sleep(3000);await loadAlerts();if(!al.running&&i>0)break}
  await syncLinks();
}
function alertRow(a){
  return `<div class="arow ${a.read?'':'unread'}"><div class="at"><b>${esc(a.msg)}</b><span class="muted">${esc(relAgo(a.t))}</span></div><div class="tools"><button type="button" class="btn sm primary" data-aadd="${esc(a.id)}">Add as Planned</button>${a.read?'':`<button type="button" class="btn sm" data-aread="${esc(a.id)}">Mark read</button>`}<button type="button" class="btn sm ghost" data-adel="${esc(a.id)}" aria-label="Dismiss">×</button></div></div>`;
}
function alertPanel(){
  const u=unread();if(!u.length||demo)return '';
  return `<div class="panel" style="margin-bottom:14px"><h3>New sequels <small>${u.length} unread</small></h3>${u.slice(0,5).map(alertRow).join('')}<div class="tools" style="margin-top:10px"><a class="btn sm" href="#discover">Open Discover</a><button type="button" class="btn sm ghost" data-act="al-readall">Mark all read</button></div></div>`;
}
VIEWS.overview=(f=>()=>alertPanel()+f())(VIEWS.overview);
function fillFollow(){
  const fp=$('#folPanel'),ip=$('#igPanel');if(!fp)return;
  if(demo){fp.innerHTML=ip.innerHTML='';return}
  const fol=entries.filter(e=>e.follow),rows=al.list.slice(0,20);
  const last=al.last?`Last checked ${relAgo(al.last)}.`:'Not checked yet. The first check also records what exists today, so only later releases alert you.';
  fp.innerHTML=`<div class="panel" style="margin-bottom:14px"><h3>Alerts <small>${fol.length} followed</small></h3>
  ${rows.length?rows.map(alertRow).join(''):`<div class="empty">${fol.length?'No new sequels yet. You will see them here when one appears.':'Follow a title (in its edit form, or Select → Edit) and it will be watched for new sequels.'}</div>`}
  <div class="tools" style="margin-top:12px"><button type="button" class="btn" data-act="fol-check" ${al.running||!fol.length?'disabled':''}>${al.running?'Checking…':'Check now'}</button>${al.ntfy?'<button type="button" class="btn" data-act="ntfy-test">Send test notification</button>':''}${rows.length?'<button type="button" class="btn ghost" data-act="al-readall">Mark all read</button><button type="button" class="btn ghost" data-act="al-clear">Clear</button>':''}</div>
  <p class="hint" style="margin:8px 0 0">${esc(last)} Checked automatically once a day.${al.err?` <span class="warn">${esc(al.err)}</span>`:''}${al.ntfy?'':' Phone notifications are off: set NTFY_URL on the server (see the compose snippet).'}</p><p class="hint" id="folMsg" style="margin:4px 0 0">${esc(al.folNote||'')}</p>
  ${fol.length?`<details style="margin-top:10px"><summary class="muted" style="cursor:pointer">Following ${fol.length} title${fol.length===1?'':'s'}</summary>${fol.map(e=>`<div class="rank"><div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${esc(e.type)}</span></div><button type="button" class="btn sm" data-unf="${esc(e.id)}">Unfollow</button></div>`).join('')}</details>`:''}</div>`;
  const g=entries.filter(e=>e.type==='Game'),lg=linkedIg().length;
  ip.innerHTML=al.igdb&&g.length&&g.length<=lg&&!al.igNote?`<p class="hint linkok">IGDB: all ${g.length} games linked ✓</p>`:al.igdb&&g.length?`<div class="panel" style="margin-bottom:14px"><h3>IGDB link <small>${lg} of ${g.length} games linked</small></h3><p class="muted" style="margin:0 0 10px">Sequels and similar games for your games come from IGDB. Linking matches each game once.</p><div class="tools"><button type="button" class="btn primary" data-act="ig-link" ${g.length>lg?'':'disabled'}>${g.length>lg?`Link ${g.length-lg} game${g.length-lg===1?'':'s'}`:'All linked'}</button></div><p class="hint" id="igMsg" style="margin-top:8px">${esc(al.igNote||'')}</p></div>`:'';
}
async function igLink(){
  if(disc.linkingIg||demo)return;disc.linkingIg=true;
  const todo=entries.filter(e=>e.type==='Game'&&!igOf(e));let ok=0;
  for(let n=0;n<todo.length;n+=15){
    const chunk=todo.slice(n,n+15);setIg(`Matching ${Math.min(n+15,todo.length)} of ${todo.length}…`);
    let res;try{res=(await alCall('igdb/match',{items:chunk.map(e=>({k:e.id,title:e.title}))},m=>setIg(m))).results||{}}
    catch(err){setIg('IGDB did not answer. Check the keys and the server connection.');disc.linkingIg=false;return}
    const changed=[];
    chunk.forEach(e=>{let b=null,bs=0;(res[e.id]||[]).forEach(c=>{let sc=sim(e.title,c.title);const x=normT(e.title),y=normT(c.title);if(x&&y&&(x.includes(y)||y.includes(x))&&Math.min(x.length,y.length)>=5)sc=Math.max(sc,.8);if(sc>bs){bs=sc;b=c}});if(b&&bs>=.7){e.igdb=b.id;changed.push(e);ok++}});
    if(changed.length)persistMany(changed,[],true);
  }
  disc.linkingIg=false;render();setIg(`Linked ${ok} of ${todo.length}.`);discLoad(false);
}
async function alertAct(path,body){try{await API(path,{method:'POST',body:JSON.stringify(body)})}catch(e){}await loadAlerts()}
async function alertAdd(id,btn){
  const a=al.list.find(x=>x.id===id);if(!a||demo)return;btn.disabled=true;
  const from=entries.find(e=>e.id===a.entry);
  await addNode(a.node,from,'SEQUEL');alertAct('alerts/read',{ids:[id]});
}
function unfollow(id){const e=entries.find(x=>x.id===id);if(!e)return;e.follow=false;persist(e);fillFollow();loadAlerts()}
async function folCheck(){setFol('Checking…');qWrite(()=>API('follow/check',{method:'POST',body:'{}'}));al.running=true;fillFollow();for(let i=0;i<60;i++){await sleep(3000);await loadAlerts();if(!al.running)break}await syncLinks();setFol('Done.')}
async function ntfyTest(){try{const r=await API('ntfy/test',{method:'POST',body:'{}'});setFol(r.ok?'Sent. Check your phone.':'The server could not reach ntfy. Check NTFY_URL.')}catch(e){setFol('Could not send.')}}
window.addEventListener('beforeunload',e=>{if(pending>0||dirty.size>0||setDirty){e.preventDefault();e.returnValue=''}});

/* ---------- timestamps, history, finish, goals, tags ---------- */
const nowIso=()=>new Date().toISOString().replace(/\.\d+Z$/,'Z');
function relAgo(iso){
  if(!iso)return '';const t=Date.parse(iso);if(isNaN(t))return '';
  const m=Math.round((Date.now()-t)/60000);if(m<1)return 'just now';if(m<60)return m+' min ago';
  const h=Math.round(m/60);if(h<24)return h+' h ago';const d=Math.round(h/24);if(d<31)return d+' d ago';
  return fmtD(isoDate(new Date(t)));
}
const stampText=e=>`${e.added?'Added '+relAgo(e.added):'Added before tracking began'}${e.updated?' · changed '+relAgo(e.updated):''}${e.refreshed?' · info refreshed '+relAgo(e.refreshed):''}`;
const SRC_NAME={anilist:'AniList',openlibrary:'Open Library',steam:'Steam',rawg:'RAWG',igdb:'IGDB',tmdb:'TMDB'};
const goTo=id=>{if(location.hash==='#'+id)route();else location.hash='#'+id};

/* small dialog shared by the finish prompt and the goal editor */
function openDlg(title,html){$('#dlgT').textContent=title;$('#dlgBody').innerHTML=html;$('#dlgBack').classList.add('open')}
function closeDlg(){$('#dlgBack').classList.remove('open');$('#dlgBody').innerHTML=''}
$('#dlgBack').addEventListener('mousedown',ev=>{if(ev.target===$('#dlgBack'))closeDlg()});

/* history: status changes recorded by the server */
let histBusy=false;
async function histRefresh(rerender){
  if(histBusy||demo)return;histBusy=true;
  try{
    const h=await API('history');
    if(Array.isArray(h)){
      const changed=h.length!==hist.length;hist=h;
      if(rerender&&changed&&(view==='insights'||view==='overview')&&!document.querySelector('.back.open')&&!/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''))render();
    }
  }catch(e){}finally{histBusy=false}
}
/* Planned count per day, rebuilt by walking the recorded changes backwards from today's real count. */
function backlogSeries(){
  const ev=hist.filter(x=>x&&typeof x.t==='string').sort((a,b)=>a.t.localeCompare(b.t));
  if(!ev.length)return null;
  const start=ev[0].t.slice(0,10),end=new Date().toISOString().slice(0,10),by={};
  ev.forEach(x=>{const k=x.t.slice(0,10);by[k]=(by[k]||0)+(x.to==='Planned'?1:0)-(x.from==='Planned'?1:0)});
  const days=[];for(let t=Date.parse(start);t<=Date.parse(end);t+=864e5)days.push(new Date(t).toISOString().slice(0,10));
  const vals=Array(days.length);let c=entries.filter(e=>e.status==='Planned').length;
  for(let i=days.length-1;i>=0;i--){vals[i]=c;c-=by[days[i]]||0}
  return {days,vals,before:c,start,dayBefore:new Date(Date.parse(start)-864e5).toISOString().slice(0,10)};
}
function lineChart(vals,labels,{h=150}={}){
  const W=540,L=30,R=8,T=14,B=22,max=Math.max(1,...vals),n=vals.length;
  const x=i=>L+(n<2?0:(W-L-R)*i/(n-1)),y=v=>T+(h-T-B)*(1-v/max);
  const ticks=max<=4?Array.from({length:max+1},(_,i)=>i):[0,Math.round(max/2),max];
  let g=ticks.map(t=>`<line class="gl" x1="${L}" x2="${W-R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L-6}" y="${y(t)+4}" text-anchor="end">${t}</text>`).join('');
  g+=`<polyline class="ln" points="${vals.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ')}"/>`;
  [0,Math.floor((n-1)/2),n-1].filter((v,i,a)=>a.indexOf(v)===i).forEach(i=>{g+=`<text x="${x(i)}" y="${h-6}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}">${esc(labels[i])}</text>`});
  g+=`<circle class="ld" cx="${x(n-1)}" cy="${y(vals[n-1])}" r="3.5"/>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="Planned titles over time">${g}</svg>`;
}
function trackPanel(){
  if(demo)return '';
  const s=backlogSeries(),legacy=entries.filter(e=>!e.added).length;
  if(!s)return `<div class="panel" style="margin-bottom:14px"><h3>Backlog and history</h3><div class="empty"><b>History starts now</b>From today every add, start and finish is saved with its time, so the burn-down and monthly numbers fill in as you use the vault.</div></div>`;
  const planned=entries.filter(e=>e.status==='Planned').length,d=planned-s.before,mk=iso=>iso.slice(0,7);
  const months=[];{let y=+s.start.slice(0,4),m=+s.start.slice(5,7);const ey=new Date().getUTCFullYear(),em=new Date().getUTCMonth()+1;while(y<ey||(y===ey&&m<=em)){months.push(y+'-'+pad(m));if(++m>12){m=1;y++}}}
  const moves=(k,to)=>hist.filter(x=>x.t&&mk(x.t)===k&&x.to===to&&x.from&&x.from!==to).length;
  const endPlanned=k=>{const ix=s.days.map((dd,i)=>dd.startsWith(k)?i:-1).filter(i=>i>=0);return ix.length?s.vals[ix[ix.length-1]]:'–'};
  const rows=months.slice(-12).reverse().map(k=>`<tr><td>${MONTHS[+k.slice(5)-1]} ${k.slice(0,4)}</td><td class="r num">${entries.filter(e=>e.added&&mk(e.added)===k).length}</td><td class="r num">${moves(k,'In progress')}</td><td class="r num">${moves(k,'Finished')}</td><td class="r num">${moves(k,'DNF')}</td><td class="r num">${endPlanned(k)}</td></tr>`).join('');
  return `<div class="panel" style="margin-bottom:14px"><h3>Backlog burn-down <small>recorded since ${fmtD(s.start)}</small></h3>
  <div class="num" style="font-size:22px;font-weight:700;margin-bottom:6px">Planned: ${s.before} → ${planned} <span class="muted" style="font-size:13px;font-weight:400">${d>0?'+':d<0?'−':'±'}${Math.abs(d)} since ${fmtD(s.start)}</span></div>
  ${lineChart([s.before,...s.vals],[fmtD(s.dayBefore),...s.days.map(fmtD)])}
  <div class="tw" style="margin-top:10px"><table><thead><tr><th>Month</th><th class="r">Added</th><th class="r">Started</th><th class="r">Finished</th><th class="r">Dropped</th><th class="r">Planned at month end</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="hint">Started, finished and dropped count real status changes made in the vault, so they are honest per month. ${legacy?`${legacy} titles from before tracking have no added date and join the numbers the first time you change them. `:''}Nothing is guessed for earlier months.</p></div>`;
}
function backlogPanel(){
  const planned=entries.filter(e=>e.status==='Planned').length,s=backlogSeries(),d=s?planned-s.before:0;
  return `<div class="panel"><h3>Backlog <small>${s?'recorded since '+fmtD(s.start):'tracking starts now'}</small></h3><div class="num" style="font-size:26px;font-weight:700">${planned} <span class="muted" style="font-size:13px;font-weight:400">planned${s&&d?` · ${d>0?'+':'−'}${Math.abs(d)} since ${fmtD(s.start)}`:''}</span></div>${s&&s.days.length>1?lineChart([s.before,...s.vals],[fmtD(s.dayBefore),...s.days.map(fmtD)],{h:110}):'<p class="hint">The line fills in as titles move out of Planned.</p>'}<p class="hint">Insights has the monthly breakdown.</p></div>`;
}
function recentAddedPanel(){
  const l=entries.filter(e=>e.added).sort((a,b)=>b.added.localeCompare(a.added)).slice(0,6);
  return `<div class="panel"><h3>Recently added</h3>${l.map(e=>`<div class="rank" data-open="${esc(e.id)}" style="cursor:pointer"><div><b>${esc(e.title)}</b><span class="muted" style="font-size:12px">${relAgo(e.added)} · ${esc(e.type)}</span></div>${pill(e.status)}</div>`).join('')||'<div class="empty">Titles you add from now on appear here, newest first.</div>'}${l.length?'<p style="margin:10px 0 0"><button class="btn ghost" data-act="added-view">Open in Library</button></p>':''}</div>`;
}

/* finish in one tap */
let finId='';
const completeProgress=p=>{const m=/(\d+(?:[.,]\d+)?)(\s*(?:\/|of)\s*)(\d+(?:[.,]\d+)?)/i.exec(p||'');return m&&parseFloat(m[3])>=parseFloat(m[1])?p.replace(m[0],m[3]+m[2]+m[3]):p};
function finishIt(id){
  const e=live(id);if(!e||demo)return;finId=id;const cur=hasScore(e)?+e.score:'';
  openDlg(`Finished “${e.title}”?`,`<p class="muted" style="margin:0 0 12px">${fmtD(TODAY)} is saved as the finish date. Tap a score, or skip it.</p>
  <div class="scorepad">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button type="button" class="btn ${cur===n?'primary':''}" data-fscore="${n}">${n}</button>`).join('')}</div>
  <div class="tools" style="margin-top:12px"><input class="field" id="finExact" type="number" min="0" max="10" step="0.1" placeholder="Exact, like 8.5" value="${cur}" style="max-width:150px" aria-label="Exact score"><button type="button" class="btn" data-fexact>Save score</button><button type="button" class="btn ghost" data-fskip>No score</button></div>`);
}
function doFinish(id,score){
  const e=live(id);if(!e)return;const before=cloneEntry(e);
  e.status='Finished';
  if(!e.finished&&!e.finishedApprox)e.finished=TODAY;
  if(!e.started&&!e.startedApprox)e.started=e.finished||TODAY;
  e.progress=completeProgress(e.progress);
  const n=score===''||score==null?NaN:Number(score);
  if(!isNaN(n))e.score=Math.min(10,Math.max(0,n));
  persist(e);closeDlg();render();
  toast(`Finished “${e.title}”.`,'Undo',()=>{Object.assign(e,before);persist(e);render()});
}
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='finExact'){ev.preventDefault();doFinish(finId,ev.target.value)}});

/* yearly goals */
const TYPE_PL={Anime:'Anime',Manga:'Manga',Manhwa:'Manhwa',Manhua:'Manhua',Book:'Books','Web novel':'Web novels','Light novel':'Light novels',Game:'Games',Movie:'Movies',TV:'TV shows',Other:'Other'};
const goalYear=()=>isAll()?THIS_YEAR:year;
const goalName=g=>g.type?(TYPE_PL[g.type]||g.type):'Titles';
const goalCount=g=>entries.filter(e=>e.status==='Finished'&&yearOf(e)===g.year&&(!g.type||e.type===g.type)).length;
function goalsPanel(){
  if(demo)return '';
  const y=goalYear(),all=settings.goals||[],gs=all.filter(g=>g.year===y),prev=all.filter(g=>g.year===y-1);
  const frac=y===THIS_YEAR?(Date.now()-Date.UTC(y,0,1))/(Date.UTC(y+1,0,1)-Date.UTC(y,0,1)):y<THIS_YEAR?1:0;
  const card=g=>{
    const n=goalCount(g),p=Math.min(100,n/g.target*100),done=n>=g.target;let pace,cls='';
    if(done){pace='Goal reached';cls='good'}
    else if(y<THIS_YEAR){pace=`${g.target-n} short`;cls='warn'}
    else if(y>THIS_YEAR){pace='Not started'}
    else{const d=n-g.target*frac;if(d>=1){pace=`${Math.floor(d)} ahead`;cls='good'}else if(d>-1){pace='On pace';cls='good'}else{pace=`${Math.ceil(-d)} behind`;cls='warn'}}
    return `<button type="button" class="goal" data-goal="${esc(g.id)}" aria-label="Edit goal: ${esc(goalName(g))}, ${n} of ${g.target}"><svg class="ring ${done?'done':''}" viewBox="0 0 42 42" aria-hidden="true"><circle class="rt" cx="21" cy="21" r="15.915"/><circle class="rp" cx="21" cy="21" r="15.915" stroke-dasharray="${p} ${100-p}" stroke-dashoffset="25"/><text x="21" y="24" text-anchor="middle">${n}</text></svg><span class="t1"><b>${esc(goalName(g))}</b><span class="muted num">${n} of ${g.target}</span><span class="pace ${cls}">${pace}</span></span></button>`;
  };
  return `<div class="panel" style="margin-bottom:14px"><h3>Goals for ${y} <small><button type="button" class="btn sm ghost" data-act="goal-add">+ Add goal</button></small></h3>${gs.length?`<div class="goals">${gs.map(card).join('')}</div>`:`<div class="empty"><b>No goals for ${y}</b>Set a target like 20 books or 50 games and watch it fill in.<div class="tools" style="justify-content:center;margin-top:12px"><button type="button" class="btn primary" data-act="goal-add">Add a goal</button>${prev.length?`<button type="button" class="btn" data-act="goal-copy">Copy ${prev.length} from ${y-1}</button>`:''}</div></div>`}</div>`;
}
function editGoal(id){
  const g=id?(settings.goals||[]).find(x=>x.id===id):null,y=g?g.year:goalYear();
  const ys=[...new Set([THIS_YEAR-1,THIS_YEAR,THIS_YEAR+1,y])].sort();
  openDlg(g?'Edit goal':'New goal',`<div class="f"><label for="gType">Count</label><select class="field" id="gType" style="width:100%"><option value="">Any type</option>${TYPES.map(t=>`<option value="${esc(t)}" ${g&&g.type===t?'selected':''}>${esc(TYPE_PL[t]||t)}</option>`).join('')}</select></div>
  <div class="f" style="margin-top:10px"><label for="gTarget">Finish this many</label><input class="field" id="gTarget" type="number" min="1" max="9999" step="1" value="${g?g.target:20}"></div>
  <div class="f" style="margin-top:10px"><label for="gYear">In the year</label><select class="field" id="gYear" style="width:100%">${ys.map(v=>`<option ${v===y?'selected':''}>${v}</option>`).join('')}</select></div>
  <p class="hint warn" id="gMsg"></p>
  <div class="tools" style="margin-top:12px;justify-content:space-between"><span>${g?`<button type="button" class="btn danger" data-goal-del="${esc(g.id)}">Delete</button>`:''}</span><span class="tools"><button type="button" class="btn" data-dlg-close>Cancel</button><button type="button" class="btn primary" data-goal-save="${g?esc(g.id):''}">Save goal</button></span></div>`);
  setTimeout(()=>$('#gTarget')&&$('#gTarget').select(),30);
}
function saveGoal(id){
  const type=$('#gType').value,target=Math.floor(+$('#gTarget').value),yr=+$('#gYear').value;
  if(!(target>=1)){$('#gMsg').textContent='Enter a target of 1 or more.';return}
  settings.goals=settings.goals||[];
  const g=id?settings.goals.find(x=>x.id===id):null;
  if(g)Object.assign(g,{type,target,year:yr});else settings.goals.push({id:'g-'+Date.now().toString(36),type,target,year:yr});
  saveSettings();closeDlg();render();toast('Goal saved.');
}
function delGoal(id){
  const g=(settings.goals||[]).find(x=>x.id===id);if(!g)return;
  settings.goals=settings.goals.filter(x=>x.id!==id);saveSettings();closeDlg();render();
  toast('Goal deleted.','Undo',()=>{settings.goals.push(g);saveSettings();render()});
}
function copyGoals(){
  const y=goalYear(),src=(settings.goals||[]).filter(g=>g.year===y-1);
  settings.goals=[...(settings.goals||[]),...src.map(g=>({...g,id:'g-'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),year:y}))];
  saveSettings();render();toast(`Copied ${src.length} goal${src.length===1?'':'s'} from ${y-1}.`);
}

/* lists and tags */
const hasTag=(e,t)=>e.tags.some(x=>x.toLowerCase()===String(t).toLowerCase());
function allTags(){const m={};entries.forEach(e=>e.tags.forEach(t=>{const k=t.toLowerCase();(m[k]??={name:t,n:0}).n++}));return Object.values(m).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name)).map(x=>[x.name,x.n])}
function refreshTagList(){const d=$('#tagList');if(d)d.innerHTML=allTags().map(([t])=>`<option value="${esc(t)}">`).join('')}
function paintTagPick(){
  const cur=normTags($('#fTags').value).map(t=>t.toLowerCase());
  $('#tagPick').innerHTML=allTags().slice(0,30).map(([t])=>`<button type="button" class="tg ${cur.includes(t.toLowerCase())?'on':''}" data-tagtoggle="${esc(t)}">${esc(t)}</button>`).join('');
}
function toggleTag(t){
  const cur=normTags($('#fTags').value),i=cur.findIndex(x=>x.toLowerCase()===t.toLowerCase());
  if(i>=0)cur.splice(i,1);else cur.push(t);
  $('#fTags').value=cur.join(', ');paintTagPick();
}
function tagsPanel(){
  const tg=allTags();
  const rows=tg.map(([t,n])=>{const l=entries.filter(e=>hasTag(e,t)),fi=l.filter(e=>e.status==='Finished').length,h=sumH(l);
    return `<tr data-tagopen="${esc(t)}"><td><b>${esc(t)}</b></td><td class="r num">${n}</td><td class="r num">${fi}</td><td class="r num">${f1(avg(l))}</td><td class="r num">${h>0?fmtH(h):'–'}</td></tr>`}).join('');
  return `<div class="panel" style="margin-bottom:14px"><h3>Lists and tags <small>pick one to filter the Library</small></h3>${tg.length?`<div class="tw"><table><thead><tr><th>List</th><th class="r">Titles</th><th class="r">Finished</th><th class="r">Avg score</th><th class="r">Time</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty"><b>No lists yet</b>Add tags like “comfort anime” or “play with friends” in a title’s edit form, or tag a whole selection with Select, then Edit selected.</div>'}</div>`;
}

/* ---------- command palette (Ctrl+K) ---------- */
let palSel=0,palShown=[];
const palIsOpen=()=>$('#palBack').classList.contains('open');
function openPal(){$('#palBack').classList.add('open');$('#palIn').value='';palSel=0;paintPal();setTimeout(()=>$('#palIn').focus(),20)}
function closePal(){$('#palBack').classList.remove('open')}
function palAll(){
  const A=(label,run,hay='')=>({k:0,label,sub:'Action',hay,run});
  const out=[A('Add title',()=>openAdd(),'new create'),A('New goal',()=>{goTo('overview');setTimeout(()=>editGoal(),0)},'yearly target'),
    A('Switch theme',()=>$('#themeBtn').click(),'dark light'),
    A('Select several titles',()=>{if(demo)return;selMode=true;goTo('library')},'bulk edit tag'),
    A('Check for missing sequels',()=>{goTo('discover');discLoad(true)},'seasons anilist'),
    A('Suggest franchises',()=>openFr(),'group'),A('Export JSON backup',()=>exportX('json'),'download'),A('Export Excel file',()=>exportX('xlsx'),'download'),
    A('Refresh info for old titles',()=>goTo('settings'),'genres covers lengths')];
  if(!demo)entries.filter(e=>e.status==='In progress').forEach(e=>out.push({k:0.5,label:'Finish: '+e.title,sub:'Action',hay:'done complete',run:()=>finishIt(e.id)}));
  NAV.forEach(([id,l])=>out.push({k:1,label:'Go to '+l,sub:'View',hay:id,run:()=>goTo(id)}));
  allTags().forEach(([t,n])=>out.push({k:2,label:'List: '+t,sub:n+' title'+(n===1?'':'s'),hay:'tag',run:()=>{F.tag=t;F.q='';F.type='';F.status='';goTo('library')}}));
  entries.forEach(e=>out.push({k:3,label:e.title,sub:[e.type,e.status].join(' · '),hay:[e.franchise,e.platform,e.type,e.tags.join(' '),e.genres.join(' ')].join(' '),run:()=>openTitle(e.id)}));
  return out;
}
function palScore(hay,q){
  if(!q)return 1;const h=String(hay).toLowerCase();let s=0;
  for(const tok of q.toLowerCase().split(/\s+/).filter(Boolean)){
    const i=h.indexOf(tok);
    if(i<0){if(tok.length<3)return 0;let j=0;for(const c of tok){j=h.indexOf(c,j);if(j<0)return 0;j++}s+=1;continue}
    s+=i===0?10:h[i-1]===' '?6:3;
  }
  return s;
}
function paintPal(){
  const q=$('#palIn').value.trim();
  let l=palAll().map(it=>({it,s:q?(palScore(it.label,q)*3||palScore(it.hay,q)):1})).filter(x=>x.s>0&&(q||x.it.k<2));
  l.sort((a,b)=>b.s-a.s||a.it.k-b.it.k);
  palShown=l.slice(0,40).map(x=>x.it);palSel=Math.min(palSel,Math.max(0,palShown.length-1));
  $('#palList').innerHTML=palShown.length?palShown.map((it,i)=>`<div class="pal-i ${i===palSel?'on':''}" role="option" id="pal-${i}" aria-selected="${i===palSel}" data-pal="${i}"><span class="pl">${esc(it.label)}</span><span class="ps">${esc(it.sub)}</span></div>`).join(''):'<div class="pal-none">Nothing matches. Try part of a title, a view name or an action.</div>';
  $('#palIn').setAttribute('aria-activedescendant',palShown.length?'pal-'+palSel:'');
  const el=$('#pal-'+palSel);if(el)el.scrollIntoView({block:'nearest'});
}
function palRun(i){const it=palShown[i];if(!it)return;closePal();setTimeout(it.run,0)}
$('#palIn').addEventListener('keydown',ev=>{
  if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();if(palShown.length){palSel=(palSel+(ev.key==='ArrowDown'?1:-1)+palShown.length)%palShown.length;paintPal()}}
  else if(ev.key==='Enter'){ev.preventDefault();palRun(palSel)}
});
$('#palList').addEventListener('mousemove',ev=>{const r=ev.target.closest('[data-pal]');if(r&&+r.dataset.pal!==palSel){palSel=+r.dataset.pal;document.querySelectorAll('.pal-i').forEach((n,i)=>{n.classList.toggle('on',i===palSel);n.setAttribute('aria-selected',i===palSel)})}});
$('#palBack').addEventListener('mousedown',ev=>{if(ev.target===$('#palBack'))closePal()});

/* ---------- discover: sequels and suggestions from AniList ---------- */
const alKind=e=>e.type==='Anime'?'anime':MANGAISH.includes(e.type)?'manga':null;
/* One way to compare titles everywhere: accents and Arabic vowel marks are dropped, case, punctuation and spaces are ignored,
   and letters of every script (Japanese, Korean, Arabic, accented Latin) are kept. Same rule as the server's _fold. */
const foldT=(s,sp)=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g,'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,sp?' ':'').trim();
const normT=s=>foldT(s);
const disc={igRaw:{},linkingIg:false,linking:false,stop:false,relRaw:null,recRaw:null,loading:false,err:'',recMin:8,recKind:'',showPre:false,recLimit:18,seqLimit:18,prog:'',items:new Map(),missKey:''};
const igOf=e=>e.type==='Game'?(e.igdb||(e.src==='igdb'?e.srcId:'')):'';
const linkedIg=()=>entries.filter(e=>igOf(e));
const linkedAl=()=>entries.filter(e=>e.src==='anilist'&&e.srcId&&alKind(e));
function libKeys(){const ids=new Set(),titles=new Set();entries.forEach(e=>{if(e.src==='anilist'&&e.srcId)ids.add(e.srcId);if(igOf(e))ids.add('g'+igOf(e));titles.add(normT(e.title))});return {ids,titles}}
const inLib=(n,k)=>k.ids.has(String(n.id))||[n.title,n.romaji,n.english].some(t=>t&&k.titles.has(normT(t)));
const OKFMT=new Set(['TV','TV_SHORT','MOVIE','OVA','ONA']),FMT_LABEL={TV:'TV',TV_SHORT:'Short',MOVIE:'Movie',OVA:'OVA',ONA:'ONA'};
const fmtOk=n=>n.type!=='Anime'||!n.format||OKFMT.has(n.format);
const hiddenIds=()=>new Set((settings.dismissed||[]).map(String));
function alErr(err){let j={};try{j=JSON.parse(err.message)}catch(e){}return j.error==='rate'?`AniList is rate limiting requests. Try again in about ${j.retry||60} seconds.`:'AniList did not answer. Check that the server has internet access, then try again.'}
/* AniList allows roughly 30 requests a minute. When the server says "wait", count down and carry on instead of failing. */
async function alCall(path,body,note){
  for(let t=0;;t++){
    try{return await API(path,{method:'POST',body:JSON.stringify(body)})}
    catch(err){
      let j={};try{j=JSON.parse(err.message)}catch(e){}
      if(j.error==='rate'&&t<4){for(let r=Math.min(125,j.retry||30);r>0;r--){note(`AniList asked us to slow down. Continuing in ${r}s…`);await sleep(1000)}continue}
      throw err;
    }
  }
}
async function alBulk(path,ids,fresh,what){
  const out={},note=m=>{disc.prog=m;const el=$('#discProg');if(el)el.textContent=m};
  for(let i=0;i<ids.length;i+=25){
    note(`${what}: ${i} of ${ids.length}`);
    const r=await alCall(path,{ids:ids.slice(i,i+25),fresh:!!fresh},note);Object.assign(out,r.results||{});
  }
  note('');return out;
}
function pickAl(e,cands){
  const t=e.title.replace(/^Example:\s*/i,''),nt=normT(t);let best=null,bs=0;
  cands.forEach((c,i)=>{
    if(!c||!fits(e.type,c))return;
    const names=[c.title,c.romaji,c.english,...(c.synonyms||[])].filter(Boolean);
    let s=Math.max(0,...names.map(x=>sim(t,x)));
    names.forEach(x=>{const nx=normT(x);if(nx&&nt&&(nx.includes(nt)||nt.includes(nx))&&Math.min(nx.length,nt.length)>=5)s=Math.max(s,.8)});
    s-=i*.01;if(s>bs){bs=s;best=c}
  });
  return bs>=.6?best:null;
}
async function alLink(){
  if(disc.linking||demo)return;disc.linking=true;disc.stop=false;{const b=$('[data-act="al-stop"]');if(b)b.hidden=false}
  const todo=entries.filter(e=>alKind(e)&&!(e.src==='anilist'&&e.srcId));let ok=0,fail=[],stopped=false;
  try{for(let n=0;n<todo.length;n+=20){
    if(disc.stop){stopped=true;break}
    const chunk=todo.slice(n,n+20);setMsg('lkMsg',`Matching ${Math.min(n+20,todo.length)} of ${todo.length}…`);
    let res;
    try{res=(await alCall('anilist/match',{items:chunk.map(e=>({k:e.id,title:e.title.replace(/^Example:\s*/i,''),kind:alKind(e)}))},m=>setMsg('lkMsg',m))).results||{}}
    catch(err){setMsg('lkMsg',alErr(err)+` ${ok} linked so far.`);disc.linking=false;{const b=$('[data-act="al-stop"]');if(b)b.hidden=true}return}
    const changed=[];
    chunk.forEach(e=>{const b=pickAl(e,res[e.id]||[]);if(b){e.src='anilist';e.srcId=b.id;changed.push(e);ok++}else fail.push(e.title)});
    if(changed.length)persistMany(changed,[],true);
  }}finally{disc.linking=false;{const b=$('[data-act="al-stop"]');if(b)b.hidden=true}}
  const summary=`${stopped?'Stopped':'Done'}: ${ok} linked${fail.length?`, ${fail.length} not matched (${fail.slice(0,6).join(', ')}${fail.length>6?', …':''}). Open one and use Look up title to link it by hand.`:'.'}`;
  render();setMsg('lkMsg',summary);
  discLoad(false);
}
function vDiscover(){
  const alk=entries.filter(alKind),n=linkedAl().length,left=alk.length-n;
  return `${demoBanner()}<div id="folPanel"></div><div id="igPanel"></div>${left<=0&&!disc.linking&&!demo?`<p class="hint linkok">AniList: all ${alk.length} anime and manga linked ✓</p>`:`<div class="panel" style="margin-bottom:14px"><h3>AniList link <small>${n} of ${alk.length} anime and manga linked</small></h3>
  <p class="muted" style="margin:0 0 10px">Sequels and suggestions come from AniList. Linking matches each title in your library to its AniList page, once. Titles you add with Look up are linked automatically.</p>
  <div class="tools"><button type="button" class="btn primary" data-act="al-link" ${left>0&&!demo?'':'disabled'}>${left>0?`Link ${left} title${left===1?'':'s'}`:'All linked'}</button><button type="button" class="btn" data-act="al-stop" ${disc.linking?'':'hidden'}>Stop</button></div><p class="hint" id="lkMsg" style="margin-top:8px"></p></div>`}
  <div class="panel" style="margin-bottom:14px"><h3>Missing seasons and sequels <small id="seqCount"></small></h3><div id="seqBody"></div></div>
  <div class="panel"><h3>Because you liked… <small id="recCount"></small></h3><div id="recBody"></div></div>`;
}
function discEnter(){if(!demo&&!disc.relRaw&&!disc.loading&&linkedAl().length)discLoad(false)}
async function discLoad(fresh){
  if(demo||disc.loading)return;
  if(!al.loaded)await loadAlerts();
  const linked=linkedAl(),useIg=al.igdb&&linkedIg().length;
  if(!linked.length&&!useIg){disc.relRaw={};disc.recRaw={};fillDiscover();return}
  disc.loading=true;disc.err='';disc.prog='';fillDiscover();
  try{
    if(useIg){
      const ig=linkedIg(),ids=[...new Set([...ig.filter(e=>e.status==='Finished'),...ig.filter(e=>hasScore(e)&&+e.score>=7).sort((a,b)=>b.score-a.score).slice(0,25)].map(igOf))];
      disc.igRaw={};const note=m=>{disc.prog=m;const el=$('#discProg');if(el)el.textContent=m};
      for(let i=0;i<ids.length;i+=10){note(`Games: ${i} of ${ids.length}`);Object.assign(disc.igRaw,(await alCall('igdb/related',{ids:ids.slice(i,i+10).map(Number),fresh:!!fresh},note)).results||{})}
      note('');
    }
    const fin=[...new Set(linked.filter(e=>e.status==='Finished').map(e=>+e.srcId))];
    const top=[...new Set(linked.filter(e=>hasScore(e)&&+e.score>=7).sort((a,b)=>b.score-a.score).slice(0,25).map(e=>+e.srcId))];
    disc.relRaw=fin.length?await alBulk('anilist/relations',fin,fresh,'Sequels'):{};
    disc.recRaw=null;fillDiscover();   /* show sequels as soon as they are in, suggestions follow */
    disc.recRaw=top.length?await alBulk('anilist/recs',top,fresh,'Suggestions'):{};
  }catch(err){disc.err=alErr(err)}finally{disc.loading=false}
  fillDiscover();
}
function seqList(){
  const out=new Map(),k=libKeys(),hid=hiddenIds();
  entries.filter(e=>e.status==='Finished'&&e.src==='anilist'&&e.srcId&&alKind(e)).forEach(e=>{
    (disc.relRaw[e.srcId]||[]).forEach(n=>{
      if(n.relation!=='SEQUEL'&&!(disc.showPre&&n.relation==='PREQUEL'))return;
      if(alKind(e)==='anime'?n.type!=='Anime':!MANGAISH.includes(n.type))return;
      if(!fmtOk(n)||inLib(n,k)||hid.has(String(n.id)))return;
      const c=out.get(n.id)||{node:n,from:[]};c.from.push({e,rel:n.relation});out.set(n.id,c);
    });
  });
  entries.filter(e=>e.status==='Finished'&&igOf(e)).forEach(e=>{
    ((disc.igRaw||{})[igOf(e)]||{seq:[]}).seq.forEach(n=>{
      if(inLib(n,k)||hid.has(String(n.id)))return;
      const c=out.get(n.id)||{node:n,from:[]};c.from.push({e,rel:'SEQUEL'});out.set(n.id,c);
    });
  });
  const top=c=>Math.max(...c.from.map(f=>+f.e.score||0));
  return [...out.values()].sort((a,b)=>top(b)-top(a)||(a.node.year||0)-(b.node.year||0));
}
function recList(){
  const m=new Map(),k=libKeys(),hid=hiddenIds(),add=(e,r)=>{
    if(!fmtOk(r)||inLib(r,k)||hid.has(String(r.id)))return;
    const c=m.get(r.id)||{node:r,because:[],w:0};c.because.push(e);c.w+=Math.max(1,r.rating||1)*(+e.score/10);m.set(r.id,c);
  };
  if(disc.recKind!=='game')entries.filter(e=>e.src==='anilist'&&e.srcId&&hasScore(e)&&+e.score>=disc.recMin&&(!disc.recKind||alKind(e)===disc.recKind)&&disc.recRaw[e.srcId]).forEach(e=>disc.recRaw[e.srcId].forEach(r=>add(e,r)));
  if(!disc.recKind||disc.recKind==='game')entries.filter(e=>igOf(e)&&hasScore(e)&&+e.score>=disc.recMin&&(disc.igRaw||{})[igOf(e)]).forEach(e=>disc.igRaw[igOf(e)].sim.forEach(r=>add(e,r)));
  return [...m.values()].sort((a,b)=>b.because.length-a.because.length||b.w-a.w);
}
function dcard(n,why,id){
  const meta=[n.type,FMT_LABEL[n.format]||'',n.year,n.length==='Movie'&&n.format==='MOVIE'?'':n.length,n.score?'AniList '+n.score+'%':''].filter(Boolean).join(' · ')+(n.status==='NOT_YET_RELEASED'?' · not released yet':n.status==='RELEASING'?' · releasing':'');
  return `<div class="dcard"><div class="cover" style="--h:${hue(n.type)}">${n.cover?`<img src="${esc(n.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:`<div class="ph">${esc((n.title[0]||'?').toUpperCase())}</div>`}</div><div class="dt"><b>${esc(n.title)}</b><span class="muted">${esc(meta)}</span><span class="why">${why}</span><div class="tools" style="margin-top:auto;padding-top:6px"><button type="button" class="btn sm" data-dinfo="${esc(id)}">Details</button><button type="button" class="btn sm primary" data-ald="${esc(id)}">+ Planned</button><button type="button" class="btn sm ghost" data-alh="${esc(id)}">Hide</button></div></div></div>`;
}
function fillDiscover(){
  const seqB=$('#seqBody'),recB=$('#recBody');if(!seqB||!recB)return;
  fillFollow();
  disc.items=new Map();$('#seqCount').textContent=$('#recCount').textContent='';
  if(demo){seqB.innerHTML=recB.innerHTML='<div class="empty">Add your own titles first.</div>';return}
  if(!linkedAl().length&&!(al.igdb&&linkedIg().length)){seqB.innerHTML=recB.innerHTML='<div class="empty"><b>Nothing linked yet</b>Link your anime, manga and games above first. A few hundred titles take a few minutes.</div>';return}
  if(disc.loading&&!disc.relRaw){seqB.innerHTML=recB.innerHTML=`<div class="empty">Asking AniList… <span id="discProg">${esc(disc.prog)}</span><div class="hint" style="margin-top:8px">First time only. AniList allows about 30 requests a minute, so a big library takes a few minutes. Results are then cached on your server for a week.</div></div>`;return}
  if(disc.err){seqB.innerHTML=recB.innerHTML=`<div class="empty"><b>Could not load</b>${esc(disc.err)}<div style="margin-top:10px"><button type="button" class="btn" data-act="al-refresh">Try again</button></div></div>`;return}
  if(!disc.relRaw){seqB.innerHTML=recB.innerHTML='<div class="empty">Loading…</div>';return}
  const miss=linkedAl().filter(e=>e.status==='Finished'&&!(e.srcId in disc.relRaw)).concat(al.igdb?linkedIg().filter(e=>e.status==='Finished'&&!(igOf(e) in (disc.igRaw||{}))):[]),key=miss.map(e=>e.id).join(',');
  if(miss.length&&disc.missKey!==key){disc.missKey=key;setTimeout(()=>discLoad(false),0)}
  const seq=seqList();$('#seqCount').textContent=seq.length?`${seq.length} to consider`:'';
  seqB.innerHTML=`<div class="tools" style="margin-bottom:12px"><label class="bulk-opt"><input type="checkbox" id="showPre" ${disc.showPre?'checked':''}> Also show missing prequels</label><button type="button" class="btn ghost" data-act="al-refresh">Check again</button></div>`+
    (seq.length?`<div class="dgrid">${seq.slice(0,disc.seqLimit).map(c=>{disc.items.set(String(c.node.id),c);const f=c.from[0];return dcard(c.node,`${f.rel==='PREQUEL'?'Prequel':'Sequel'} to <b>${esc(f.e.title)}</b>, which you finished${c.from.length>1?` (+${c.from.length-1} more)`:''}`,c.node.id)}).join('')}</div>${seq.length>disc.seqLimit?'<p style="margin:14px 0 0"><button type="button" class="btn" data-act="seq-more">Show more</button></p>':''}`:'<div class="empty"><b>No gaps found</b>Every sequel of a title you finished is already in your library or hidden.</div>');
  if(!disc.recRaw){recB.innerHTML=`<div class="empty">Asking AniList for suggestions… <span id="discProg">${esc(disc.prog)}</span></div>`;return}
  const rec=recList();$('#recCount').textContent=rec.length?`${rec.length} suggestions`:'';
  recB.innerHTML=`<div class="tools" style="margin-bottom:12px"><select class="field" id="recMin" aria-label="Based on titles rated">${[9,8,7].map(v=>`<option value="${v}" ${disc.recMin===v?'selected':''}>Based on titles rated ${v}+</option>`).join('')}</select><select class="field" id="recKind" aria-label="Kind"><option value="">Everything</option><option value="anime" ${disc.recKind==='anime'?'selected':''}>Anime only</option><option value="manga" ${disc.recKind==='manga'?'selected':''}>Manga only</option><option value="game" ${disc.recKind==='game'?'selected':''}>Games only</option></select></div>`+
    (rec.length?`<div class="dgrid">${rec.slice(0,disc.recLimit).map(c=>{disc.items.set(String(c.node.id),c);const b=c.because.slice().sort((x,y)=>y.score-x.score);return dcard(c.node,`Because you liked <b>${esc(b[0].title)}</b>${b[1]?`, <b>${esc(b[1].title)}</b>`:''}${b.length>2?` (+${b.length-2})`:''}`,c.node.id)}).join('')}</div>${rec.length>disc.recLimit?'<p style="margin:14px 0 0"><button type="button" class="btn" data-act="rec-more">Show more</button></p>':''}`:'<div class="empty"><b>Nothing new to suggest</b>Rate more linked titles, or lower the rating cut-off.</div>')+
    '<p class="hint" style="margin-top:12px">Suggestions and sequel data come from AniList, ranked by how many of your favourites point to a title.</p>';
}
async function addNode(n,from,rel){
  let cov='';
  if(n.cover){try{cov=(await API('cover',{method:'POST',body:JSON.stringify({url:n.cover})})).path}catch(e){}}
  const g=n.src==='igdb',ne=norm({title:n.title,type:n.type,status:'Planned',genres:n.genres,progress:n.length,platform:g?(n.platform||''):'',cover:cov,src:g?'igdb':'anilist',srcId:g?n.raw:n.id,igdb:g?n.raw:'',
    franchise:from?from.franchise:'',relatedTitle:from?`${rel==='PREQUEL'?'Prequel':'Sequel'} of ${from.title}`:'',added:nowIso()});
  entries.unshift(ne);persist(ne);
  toast(`Added “${ne.title}” to Planned.`,'Undo',()=>{unpersist(ne.id);entries=entries.filter(x=>x!==ne);fillDiscover();if(view==='overview')render()});
  return ne;
}
async function addAni(id,btn){
  const c=disc.items.get(String(id));if(!c||demo)return;btn.disabled=true;
  const f=c.from?c.from[0]:null;await addNode(c.node,f?f.e:null,f?f.rel:'');fillDiscover();
}
function hideAni(id){settings.dismissed=[...new Set([...(settings.dismissed||[]).map(String),String(id)])].slice(-1000);saveSettings();fillDiscover();toast('Hidden from suggestions.')}

/* ---------- refresh info for old entries ---------- */
const isLen=p=>!p||/^\s*(\d+\s*(eps?|ch|vols?|pages?)|movie)\s*$/i.test(p);
const MATCH_SURE=.72,MATCH_MAYBE=.55;  /* title similarity: above SURE is linked automatically, between the two is only reported, never applied */
async function fetchInfo(e){
  if(e.src==='anilist'&&e.srcId){try{const r=await API('details?src=anilist&id='+encodeURIComponent(e.srcId));if(r&&r.id)return r}catch(err){}}
  const list=(await API('search?q='+encodeURIComponent(e.title.replace(/^Example:\s*/i,'')))).results||[];
  let hit=e.src&&e.srcId?list.find(r=>r.src===e.src&&r.id===e.srcId):null;
  if(!hit){const c=list.filter(r=>fits(e.type,r)).map(r=>[sim(e.title,r.title),r]).sort((a,b)=>b[0]-a[0])[0];if(c&&c[0]>=MATCH_SURE)hit=c[1];else if(c&&c[0]>=MATCH_MAYBE)return {unsure:c[1].title}}
  if(!hit)return null;
  hit={...hit};
  if(hit.src==='steam'){try{const x=await API('details?src=steam&id='+encodeURIComponent(hit.id));if(!(hit.genres||[]).length)hit.genres=x.genres||[]}catch(err){}}
  if(hit.type==='Game'){const h=hoursFor(e.title,list,hit.hours);if(h)hit.hours=h}
  return hit;
}
async function applyInfo(e,r,o){
  let ch=false;const rep=o.over;
  if(!e.src||!e.srcId){e.src=r.src;e.srcId=r.id;ch=true}
  if(o.genres&&r.genres&&r.genres.length&&(rep||!e.genres.length)&&JSON.stringify(e.genres)!==JSON.stringify(r.genres)){e.genres=r.genres.slice();ch=true}
  if(o.length&&r.length&&(!e.progress||(rep&&isLen(e.progress)))&&e.progress!==r.length){e.progress=r.length;ch=true}
  if(o.ttb&&e.type==='Game'&&r.hours&&(rep||!e.ttb)&&e.ttb!==r.hours){e.ttb=r.hours;ch=true}
  if(o.cover&&r.cover&&(!e.cover||(rep&&e.cover.startsWith('/covers/')))){
    try{const c=(await API('cover',{method:'POST',body:JSON.stringify({url:r.cover})})).path;if(c!==e.cover){e.cover=c;ch=true}}catch(err){}
  }
  return ch;
}
const refreshPanel=()=>{
  const types=[...new Set(entries.map(e=>e.type))].sort();
  return `<div class="panel"><h3>Refresh info</h3><p>Re-pull genres, length, cover and time to beat from the databases for titles you added a while ago. Linked titles are refreshed by their link; others are matched by title and linked on the way. Your progress, scores, notes and uploaded covers are never changed, and you can undo the run.</p>
  <div class="tools"><select class="field" id="rfType" aria-label="Type"><option value="">All types</option>${types.map(t=>`<option>${esc(t)}</option>`).join('')}</select>
  <select class="field" id="rfAge" aria-label="Which titles"><option value="new">Never refreshed</option><option value="90">Not refreshed in 90 days</option><option value="all">Every title</option></select></div>
  <div class="tools" style="margin-top:10px"><label class="bulk-opt"><input type="checkbox" id="rfGenres" checked> Genres</label><label class="bulk-opt"><input type="checkbox" id="rfLength" checked> Length</label><label class="bulk-opt"><input type="checkbox" id="rfCover" checked> Covers</label><label class="bulk-opt"><input type="checkbox" id="rfTtb" checked> Time to beat</label></div>
  <div class="tools" style="margin-top:10px"><label class="bulk-opt"><input type="checkbox" id="rfOver"> Replace values that are already filled in</label></div>
  <div class="tools" style="margin-top:10px"><button type="button" class="btn primary" data-act="rf-run" ${demo?'disabled':''}>Refresh</button><button type="button" class="btn" data-act="cov-stop">Stop</button></div><p class="hint" id="rfMsg" style="margin-top:8px"></p></div>`;
};
async function rfRun(){
  if(covBusy||demo)return;
  const o={genres:$('#rfGenres').checked,length:$('#rfLength').checked,cover:$('#rfCover').checked,ttb:$('#rfTtb').checked,over:$('#rfOver').checked};
  if(!(o.genres||o.length||o.cover||o.ttb)){setMsg('rfMsg','Pick at least one thing to refresh.');return}
  const type=$('#rfType').value,age=$('#rfAge').value,day=864e5;
  const todo=entries.filter(e=>(!type||e.type===type)&&(age==='all'||!e.refreshed||(age!=='new'&&!(Date.now()-Date.parse(e.refreshed)<(+age)*day))));
  covBusy=true;covStop=false;const prev=[],unsure=[];let i=0,found=0,changed=0;
  try{
  for(const e of todo){
    if(covStop)break;i++;setMsg('rfMsg',`Checking ${i} of ${todo.length}: ${e.title}`);
    try{
      const r=await fetchInfo(e);
      if(r&&r.unsure){unsure.push(`${e.title} (closest: ${r.unsure})`);continue}
      if(r){found++;const before=cloneEntry(e),ch=await applyInfo(e,r,o);e.refreshed=nowIso();if(ch){prev.push(before);changed++}persist(e,true)}
    }catch(err){}
    await sleep(150);
  }
  }finally{covBusy=false}
  
  const summary=`${covStop?'Stopped':'Done'}: ${changed} updated, ${found-changed} already up to date, ${i-found-unsure.length} not found.${unsure.length?` ${unsure.length} not applied because the match was uncertain, link them by hand with Look up title: ${unsure.slice(0,6).join('; ')}${unsure.length>6?'; …':''}.`:''}`;
  render();setMsg('rfMsg',summary);
  if(prev.length)toast(`Refreshed ${changed} title${changed===1?'':'s'}.`,'Undo',()=>{const back=[];prev.forEach(b=>{const e=live(b.id);if(e){const u=e.updated;Object.assign(e,b);e.updated=u;back.push(e)}});persistMany(back,[],true);render()});
}
async function refreshOne(){
  const m=$('#afMsg'),id=$('#fId').value;if(!id)return;
  m.className='hint';m.textContent='Checking the databases…';
  const probe={title:$('#fTitle').value.trim(),type:$('#fType').value,src:$('#fSrc').value,srcId:$('#fSrcId').value};
  try{
    const r=await fetchInfo(probe);
    if(!r){m.className='hint warn';m.textContent='No confident match. Try Look up title and pick one by hand.';return}
    if(r.genres&&r.genres.length)$('#fGenres').value=r.genres.join(', ');
    if(r.length&&isLen($('#fProgress').value.trim()))$('#fProgress').value=r.length;
    if(probe.type==='Game'&&r.hours)$('#fTtb').value=r.hours;
    $('#fSrc').value=r.src;$('#fSrcId').value=r.id;$('#fRefreshed').value=nowIso();
    if(r.cover&&!String(coverData).startsWith('data:')){try{coverData=(await API('cover',{method:'POST',body:JSON.stringify({url:r.cover})})).path;paintCover()}catch(err){}}
    m.textContent='Refreshed from '+(SRC_NAME[r.src]||r.src)+'. Check it, then save.';
  }catch(err){m.className='hint warn';m.textContent='Refresh failed. Check that the server has internet access.'}
}
async function offsiteStatus(){
  try{
    const h=await API('health'),m=$('#offMsg');if(!m)return;const o=h.offsite,sn=h.snapshots,sm=$('#snapMsg');
    if(sm&&sn){sm.className='hint'+(sn.count?'':' warn');sm.textContent=sn.count?`Server snapshots: ${sn.count} kept, newest from ${sn.latest}.`:'Server snapshots: none yet. The first change of the day creates one.'}
    if(!o||!o.time){m.className='hint warn';m.textContent='Offsite copy: none recorded yet. backup/README.md explains the nightly copy.';return}
    const age=(Date.now()-Date.parse(o.time))/36e5;
    m.className='hint'+(!o.ok||age>72?' warn':'');
    m.textContent=o.ok?`Offsite copy: last finished ${relAgo(o.time)}${age>72?'. That is over 3 days ago, check the timer.':'.'}`:`Offsite copy: the last run failed ${relAgo(o.time)}. Check the backup log.`;
  }catch(e){}
}

/* click / action / change hooks for the features above */
function clickExtras(ev){
  const c=s=>ev.target.closest(s);let x;
  if(xClick(ev))return true;
  if(x=c('[data-fscore]')){doFinish(finId,x.dataset.fscore);return true}
  if(c('[data-fexact]')){doFinish(finId,$('#finExact').value);return true}
  if(c('[data-fskip]')){doFinish(finId,'');return true}
  if(c('[data-dlg-close]')){closeDlg();return true}
  if(x=c('[data-goal]')){editGoal(x.dataset.goal);return true}
  if(x=c('[data-goal-save]')){saveGoal(x.dataset.goalSave);return true}
  if(x=c('[data-goal-del]')){delGoal(x.dataset.goalDel);return true}
  if(x=c('[data-tagtoggle]')){toggleTag(x.dataset.tagtoggle);return true}
  if(x=c('[data-tagopen]')){F.tag=x.dataset.tagopen;F.q='';F.type='';F.status='';goTo('library');return true}
  if(x=c('[data-pal]')){palRun(+x.dataset.pal);return true}
  if(x=c('[data-aadd]')){alertAdd(x.dataset.aadd,x);return true}
  if(x=c('[data-aread]')){alertAct('alerts/read',{ids:[x.dataset.aread]});return true}
  if(x=c('[data-adel]')){alertAct('alerts/read',{ids:[x.dataset.adel],clear:true});return true}
  if(x=c('[data-unf]')){unfollow(x.dataset.unf);return true}
  if(x=c('[data-ald]')){addAni(x.dataset.ald,x);return true}
  if(x=c('[data-alh]')){hideAni(x.dataset.alh);return true}
  return false;
}
function actExtras(k,a){
  if(xAct(k,a))return true;
  if(k==='sync-retry'){retryDirty();return true}
  if(k==='palette'){openPal();return true}
  if(k==='refresh-one'){refreshOne();return true}
  if(k==='rf-run'){rfRun();return true}
  if(k==='al-link'){alLink();return true}
  if(k==='ig-link'){igLink();return true}
  if(k==='al-readall'){alertAct('alerts/read',{all:true});return true}
  if(k==='al-clear'){alertAct('alerts/read',{all:true,clear:true});return true}
  if(k==='fol-check'){folCheck();return true}
  if(k==='ntfy-test'){ntfyTest();return true}
  if(k==='al-stop'){disc.stop=true;covStop=true;return true}
  if(k==='al-refresh'){discLoad(true);return true}
  if(k==='seq-more'){disc.seqLimit+=18;fillDiscover();return true}
  if(k==='rec-more'){disc.recLimit+=18;fillDiscover();return true}
  if(k==='goal-add'){editGoal();return true}
  if(k==='goal-copy'){copyGoals();return true}
  if(k==='added-view'){F.sort='added';F.q='';F.type='';F.status='';F.tag='';goTo('library');return true}
  return false;
}
function changeExtras(id,v,ev){
  if(xChange(id,v))return true;
  if(id==='recMin'){disc.recMin=+v;fillDiscover();return true}
  if(id==='recKind'){disc.recKind=v;fillDiscover();return true}
  if(id==='showPre'){disc.showPre=ev.target.checked;fillDiscover();return true}
  return false;
}

/* ---------- events ---------- */
document.addEventListener('click',ev=>{
  if(selMode&&(view==='log'||view==='library')){
    const g=ev.target.closest('[data-selgroup]');
    if(g){const ids=g.dataset.selgroup.split(','),all=ids.every(i=>sel.has(i));ids.forEach(i=>all?sel.delete(i):sel.add(i));paintSel();return}
    const so=ev.target.closest('#list [data-open]');
    if(so&&!ev.target.closest('[data-bump]')&&!ev.target.closest('[data-finish]')){ev.preventDefault();toggleSel(so.dataset.open,ev.shiftKey);return}
  }
  const fb=ev.target.closest('[data-finish]');if(fb){ev.stopPropagation();finishIt(fb.dataset.finish);return}
  if(clickExtras(ev))return;
  const bp=ev.target.closest('[data-bump]');
  if(bp){ev.stopPropagation();const e=entries.find(x=>x.id===bp.dataset.bump);
    if(e&&!demo){const prev=e.progress;
      if(bumpProgress(e)){persist(e);const sid=xStep(e);
        const p=bp.closest('.card')?.querySelector('[data-prog]');if(p)p.textContent=e.progress;
        toast(`${e.title}: ${e.progress}`,'Undo',()=>{e.progress=prev;persist(e);fillLib();if(sid)sessDel(sid)});
      }else toast('Nothing to increment. Use Finish when you are done.');}
  return}
  const pk=ev.target.closest('[data-pick]');if(pk){pick(+pk.dataset.pick);return}
  const m=ev.target.closest('[data-add-month]');if(m){openModal(null,{started:m.dataset.addMonth});return}
  const stb=ev.target.closest('[data-start]');if(stb){startIt(stb.dataset.start);return}
  const fcard=ev.target.closest('[data-fr]');if(fcard){F.q=fcard.dataset.fr;grp=false;render();return}
  const o=ev.target.closest('[data-open]');
  const a=ev.target.closest('[data-act]');
  if(a){
    const k=a.dataset.act;
    if(k==='selmode'){selMode=!selMode;if(!selMode)sel.clear();render();return}
    if(k==='sel-all'){if(view==='library')libGrow(true);listEls().forEach(el=>sel.add(el.dataset.open));paintSel();return}
    if(k==='sel-none'){sel.clear();paintSel();return}
    if(k==='sel-edit'){openBulk();return}
    if(k==='sel-del'){bulkDelete(a);return}
    if(k==='bulk-close'){closeBulk();return}
    if(k==='grp'){grp=!grp;render();return}
    if(k==='fr-suggest'){openFr();return}
    if(k==='fr-close'){$('#frBack').classList.remove('open');return}
    if(k==='fr-apply'){applyFr();return}
    if(k==='nx-pick'){nxPick();return}
    if(k==='cov-run'){coverRun();return}
    if(k==='ttb-run'){ttbRun();return}
    if(k==='cov-stop'){covStop=true;return}
    if(k==='qa-run'){quickAdd();return}
    if(k==='x-recap'){exportRecap();return}
    if(actExtras(k,a))return;
    if(k==='add'){openAdd();return}
    if(k==='close'){closeModal();return}
    if(k==='delete'){del();return}
    if(k==='lookup'){lookup();return}
    if(k==='cover-clear'){coverData='';paintCover();return}
    if(k==='theme'){const cur=document.documentElement.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),nx=cur==='dark'?'light':'dark';document.documentElement.dataset.theme=nx;lsSet('mv.theme',nx);render();return}
    if(k==='logdir'){logDesc=!logDesc;render();return}
    if(k==='x-xlsx'||k==='x-csv'||k==='x-json'){exportX(k.slice(2));return}
    if(k==='wipe'){
      if(a.dataset.sure!=='1'){a.dataset.sure='1';a.textContent='Click again to delete everything';return}
      const ids=entries.filter(e=>!demo).map(e=>e.id);
      if(demo){entries=SEED.slice()}else{entries=[];demo=false}
      persistMany([],ids);render();toast('Library cleared.');return;
    }
    return;
  }
  if(o)openTitle(o.dataset.open)
});
document.addEventListener('keydown',ev=>{
  const t=ev.target,typing=/INPUT|TEXTAREA|SELECT/.test(t.tagName);
  if((ev.ctrlKey||ev.metaKey)&&!ev.altKey&&ev.key.toLowerCase()==='k'){ev.preventDefault();palIsOpen()?closePal():openPal();return}
  if(ev.key==='Escape'){if(palIsOpen()){closePal();return}if($('#dlgBack').classList.contains('open')){closeDlg();return}if($('#addBack').classList.contains('open')){closeAdd();return}if($('#detBack').classList.contains('open')){closeDet();return}if($('#bulkBack').classList.contains('open')){closeBulk();return}if($('#frBack').classList.contains('open')){$('#frBack').classList.remove('open');return}if(selMode&&!$('#back').classList.contains('open')){selMode=false;sel.clear();render();return}closeModal();return}
  if((ev.key==='Enter'||ev.key===' ')&&t.matches&&t.matches('[data-open][tabindex]')){ev.preventDefault();if(selMode&&(view==='log'||view==='library'))toggleSel(t.dataset.open,false);else openTitle(t.dataset.open);return}
  if(typing||ev.metaKey||ev.ctrlKey||ev.altKey)return;
  if(ev.key==='n'){ev.preventDefault();openAdd()}
  if(ev.key==='/'){const q=$('#q');if(q){ev.preventDefault();q.focus()}}
});
document.addEventListener('input',ev=>{
  const id=ev.target.id;
  if(id==='q'){F.q=ev.target.value;if(view==='log')fillLog();else{clearTimeout(libT);libT=setTimeout(fillLib,80);clearTimeout(aiT);if(F.ai)aiT=setTimeout(aiRun,400)}}
  if(id==='palIn'){palSel=0;paintPal();return}
  if(id==='fTags'){paintTagPick();return}
  if(['fScore','fStarted','fFinished','fTitle','fStartedApprox','fFinishedApprox'].includes(id)){hint();if(id==='fTitle'){paintCover();lookupSoon()}}
});
document.addEventListener('change',ev=>{
  const id=ev.target.id,v=ev.target.value;
  if(id==='fType'&&$('#back').classList.contains('open')){paintCover();hint();return}
  if(id==='fStatus'&&$('#back').classList.contains('open')){
    if((v==='Finished'||v==='DNF')&&!$('#fFinished').value&&!$('#fFinishedApprox').value)$('#fFinished').value=TODAY;
    if((v==='In progress'||v==='Finished'||v==='DNF')&&!$('#fStarted').value&&!$('#fStartedApprox').value)$('#fStarted').value=TODAY;
    hint();return;
  }
  if(id==='fCover'){setCover(ev.target.files[0]);return}
  if(id==='yearSel'){year=v==='all'?'all':+v;render()}
  else if(id==='logYearSel'){logYear=v==='all'?'all':+v;render()}
  else if(ev.target.closest('.bar-tools')&&id&&id!=='q'){
    if(id==='fltTag')F.tag=v;
    if(id==='fltType')F.type=v;if(id==='fltDate')F.date=v;if(id==='fltStat')F.status=v;if(id==='fltRated')F.rated=v;if(id==='fltAge')F.age=+v||0;if(id==='sortSel')F.sort=v;
    view==='log'?fillLog():fillLib();
  }
  if(changeExtras(id,v,ev))return;
  if(id==='imp'&&ev.target.files.length){importFiles([...ev.target.files]);ev.target.value=''}
});
$('#form').addEventListener('submit',saveForm);
document.addEventListener('paste',ev=>{
  if(!$('#back').classList.contains('open'))return;
  const f=[...((ev.clipboardData&&ev.clipboardData.files)||[])].find(x=>x.type.startsWith('image/'));
  if(f){ev.preventDefault();setCover(f);toast('Cover added.')}
});
{const z=document.querySelector('.covrow');
 z.addEventListener('dragover',ev=>{ev.preventDefault();z.classList.add('over')});
 z.addEventListener('dragleave',()=>z.classList.remove('over'));
 z.addEventListener('drop',ev=>{ev.preventDefault();z.classList.remove('over');const f=[...ev.dataTransfer.files].find(x=>x.type.startsWith('image/'));if(f){setCover(f);toast('Cover added.')}});}
$('#back').addEventListener('mousedown',ev=>{if(ev.target===$('#back'))closeModal()});
/* board drag and drop */
document.addEventListener('dragstart',ev=>{const c=ev.target.closest&&ev.target.closest('.bcard[data-id]');if(c&&!demo){ev.dataTransfer.setData('text/plain',c.dataset.id);ev.dataTransfer.effectAllowed='move'}});
document.addEventListener('dragover',ev=>{const l=ev.target.closest&&ev.target.closest('.lane');if(l){ev.preventDefault();l.classList.add('over')}});
document.addEventListener('dragleave',ev=>{const l=ev.target.closest&&ev.target.closest('.lane');if(l)l.classList.remove('over')});
document.addEventListener('drop',ev=>{
  const l=ev.target.closest&&ev.target.closest('.lane');if(!l)return;ev.preventDefault();
  const e=entries.find(x=>x.id===ev.dataTransfer.getData('text/plain'));if(!e||demo)return;
  const s=l.dataset.lane;if(e.status===s){render();return}
  e.status=s;if((s==='Finished'||s==='DNF')&&!e.finished&&!e.finishedApprox)e.finished=TODAY;if(s!=='Planned'&&!e.started&&!e.startedApprox)e.started=TODAY;
  persist(e);render();toast(`Moved to ${s}.`);
});

/* =====================================================================================
   CRAFT LAYER (behaviour). Sits inside the app closure so it can reuse its helpers; it only
   wraps existing functions, it never rewrites them.
   1 theme label · 2 vault presence · 3 cover-driven accent · 4 sound · 5 keyboard flow
   ===================================================================================== */
const RT=document.documentElement;
const MOD=/Mac|iPhone|iPad/.test(navigator.platform||'')?'⌘':'Ctrl';
const overlayOpen=()=>document.querySelector('.back.open');
const isTyping=t=>!!t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);

/* ---- 1 · the theme button names what it will switch to ---- */
function themeLabel(){
  const dark=RT.dataset.mode==='dark',b=$('#themeBtn');if(!b)return;
  b.textContent='Theme: '+(dark?'Dark':'Light');b.setAttribute('aria-label','Switch to '+(dark?'light':'dark')+' theme');
}
new MutationObserver(()=>{themeLabel();if($('#back').classList.contains('open'))ambient()}).observe(RT,{attributes:true,attributeFilter:['data-mode']});
themeLabel();
{const k=document.querySelector('[data-act="palette"] kbd');if(k)k.textContent=MOD+' K'}

/* ---- 2 · vault presence: the rail, Overview and Backup say how safe the library is ---- */
const vault={data:null,at:0,busy:false};
const ageH=iso=>{const t=Date.parse(iso);return isNaN(t)?null:(Date.now()-t)/36e5};
const fmtBytes=n=>n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
function upFmt(iso){const s=(Date.now()-Date.parse(iso))/1000;if(!(s>=0))return '';const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?`${d}d ${h}h`:h?`${h}h ${m}m`:`${m}m`}
function vaultRail(){
  const sn=vault.data&&vault.data.snapshots;
  return ['Stored on your server',sn&&sn.latest?`Snapshot ${sn.latest}`:'A daily snapshot is kept'];
}
function offsiteBrief(o){
  if(!o||!o.time)return {cls:'none',txt:'Offsite copy not recorded yet'};
  const a=ageH(o.time);
  if(!o.ok)return {cls:'warn',txt:'Offsite copy failed '+relAgo(o.time)};
  if(a!=null&&a>72)return {cls:'warn',txt:'Offsite copy is '+Math.round(a/24)+' days old'};
  return {cls:'ok',txt:'Offsite copy '+relAgo(o.time)};
}
function vaultPaint(){
  const x=$('#syncX');if(!x)return;
  if(!vault.data||syncMode==='error'){x.textContent='';x.removeAttribute('data-s');return}
  const b=offsiteBrief(vault.data.offsite);x.textContent=b.txt;x.dataset.s=b.cls;
}
function vaultLine(){
  const d=vault.data;
  if(demo||!d)return '<div class="vaultline" id="vaultLine" hidden></div>';
  const sn=d.snapshots||{},b=offsiteBrief(d.offsite);
  return `<div class="vaultline" id="vaultLine"><span class="vl-dot"></span><span>Vault online</span><span class="num">${+d.entries||0} titles</span><span>${sn.count?`${sn.count} daily snapshot${sn.count===1?'':'s'}, newest ${esc(sn.latest)}`:'No snapshot yet'}</span><span data-s="${b.cls}">${esc(b.txt)}</span><a href="#backup">Details</a></div>`;
}
async function vaultPoll(force){
  if(vault.busy||(!force&&Date.now()-vault.at<15000))return;
  vault.busy=true;
  try{vault.data=await API('health');vault.at=Date.now();if(syncMode==='ok')setSync('ok')}catch(e){}finally{vault.busy=false}
  vaultPaint();if(view==='backup')vaultFill();
  const vl=$('#vaultLine');if(vl)vl.outerHTML=vaultLine();
}
function vaultPanel(){return `<div class="panel vaultpanel" id="vaultPanel"><h3>Vault status <small>this server, right now</small></h3><div id="vpBody"><div class="muted">Checking the server…</div></div></div>`}
function vaultFill(){
  const b=$('#vpBody');if(!b)return;
  const d=vault.data;if(!d){b.innerHTML='<div class="muted">The server did not answer.</div>';return}
  const sn=d.snapshots||{},days=new Set(sn.days||[]),cells=[];
  for(let i=29;i>=0;i--){const k=isoDate(new Date(Date.now()-i*864e5)),on=days.has(k);cells.push(`<i class="${on?'on':''}" title="${k}${on?': snapshot':''}"></i>`)}
  const off=offsiteBrief(d.offsite),le=+lsGet('mv.lastExport')||0,leAge=le?(Date.now()-le)/864e5:null;
  const item=(l,v,w)=>`<div class="vp-i"><small>${l}</small><b${w?' class="warn"':''}>${v}</b></div>`;
  b.innerHTML=`<div class="vp-grid">
    ${item('Server','Online'+(d.started?' · up '+esc(upFmt(d.started)):''))}
    ${item('Library',`${+d.entries||0} titles`+(d.lib_bytes?' · '+fmtBytes(d.lib_bytes):''))}
    ${item('Snapshots',sn.count?`${sn.count} kept · newest ${esc(sn.latest)}`:'None yet',!sn.count)}
    ${item('Offsite copy',esc(off.txt),off.cls==='warn')}
    ${item('Export from this browser',le?relAgo(new Date(le).toISOString()):'Never',!le||leAge>30)}
  </div>
  ${sn.days?`<div class="snapstrip" role="img" aria-label="Snapshots over the last 30 days">${cells.join('')}</div><p class="hint" style="margin:0 0 12px">Last 30 days, oldest on the left. A snapshot is taken before the first change of each day, so a day without edits has none.</p>`:''}
  <p class="hint" style="margin:0">Restore points: <code>python3 server.py --backups</code> lists them; with the server stopped, <code>python3 server.py --restore library-${esc(sn.latest||'YYYY-MM-DD')}.json</code> brings one back and keeps the current file beside it. In Docker, run the same through <code>docker compose run --rm &lt;service&gt;</code>.</p>`;
}
{const _set=setSync;let prev='ok';
 setSync=function(s){_set(s);vaultPaint();if(prev==='saving'&&s==='ok')vaultPoll();prev=s}}
{const _off=offsiteStatus;offsiteStatus=function(){vaultFill();vaultPoll(true);return _off()}}
{const _ex=exportX;exportX=async function(k){const r=await _ex(k);if(!demo){lsSet('mv.lastExport',String(Date.now()));if(view==='backup')vaultFill()}return r}}
VIEWS.overview=(f=>()=>f()+vaultLine())(VIEWS.overview);
VIEWS.backup=(f=>()=>f().replace('<div class="set">',m=>m+vaultPanel()))(VIEWS.backup);
setTimeout(()=>vaultPoll(true),600);
setInterval(()=>vaultPoll(),5*60*1000);
/* Another device may have changed the library while this one was asleep: reload it on return, unless there are unsaved
   edits, an open dialog or a field being typed in. */
async function syncEntries(){
  if(stale||syncBusy||demo||pending||dirty.size||Date.now()-syncAt<10000)return;
  if(document.querySelector('.back.open')||/INPUT|TEXTAREA|SELECT/.test((document.activeElement||{}).tagName||''))return;
  syncBusy=true;
  try{
    const list=await API('entries');
    if(pending||dirty.size||document.querySelector('.back.open'))return;
    syncAt=Date.now();
    const next=list.map(norm),sig=a=>a.map(e=>e.id+'|'+(e.updated||'')).sort().join('\n');
    if(sig(next)!==sig(entries)){entries=next;seedSt();saveSnap(list);setSync('ok');render();histRefresh(true)}
  }catch(e){}finally{syncBusy=false}
}
addEventListener('focus',()=>{vaultPoll();syncEntries()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){vaultPoll();syncEntries()}});
addEventListener('pageshow',ev=>{if(ev.persisted)syncEntries()});

/* ---- 3 · cover-driven accent: a muted tint from the artwork, inside the theme's own palette ---- */
const ambCache=new Map(),ambKey=s=>s.length>300?s.slice(0,60)+s.length+s.slice(-40):s;
function ambApply(raw){
  const f=$('#form');if(!f)return;
  if(!raw){f.style.removeProperty('--amb');f.classList.remove('has-amb');return}
  const dark=RT.dataset.mode==='dark',s=Math.min(raw.s,.5)*(dark?.9:1),l=dark?.62:.34;
  f.style.setProperty('--amb',`hsl(${Math.round(raw.h)} ${Math.round(s*100)}% ${Math.round(l*100)}%)`);f.classList.add('has-amb');
}
function ambFrom(src,cb){
  const key=ambKey(src);if(ambCache.has(key))return cb(ambCache.get(key));
  const im=new Image();
  im.onload=()=>{
    let res=null;
    try{
      const W=24,H=32,c=document.createElement('canvas');c.width=W;c.height=H;
      const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,W,H);
      const d=x.getImageData(0,0,W,H).data,bins=Array.from({length:12},()=>({w:0,s:0,hx:0,hy:0}));let total=0;
      for(let i=0;i<d.length;i+=4){
        if(d[i+3]<200)continue;
        const r=d[i]/255,g=d[i+1]/255,b=d[i+2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,dl=mx-mn;
        if(dl<.08||l<.1||l>.94)continue;
        const s=dl/(1-Math.abs(2*l-1));let h=mx===r?((g-b)/dl)%6:mx===g?(b-r)/dl+2:(r-g)/dl+4;h=(h*60+360)%360;
        const w=s*(1-Math.abs(2*l-1)),B=bins[Math.floor(h/30)%12],a=h*Math.PI/180;
        B.w+=w;B.s+=s*w;B.hx+=Math.cos(a)*w;B.hy+=Math.sin(a)*w;total+=w;
      }
      const top=bins.reduce((a,b)=>b.w>a.w?b:a);
      if(total>4&&top.w>0)res={h:(Math.atan2(top.hy,top.hx)*180/Math.PI+360)%360,s:top.s/top.w};
    }catch(e){res=null}   /* a cover from another site taints the canvas: no accent, no error */
    ambCache.set(key,res);cb(res);
  };
  im.onerror=()=>{ambCache.set(key,null);cb(null)};
  im.src=src;
}
function ambient(){
  const img=$('#covPrev img');
  if(!img){ambApply(null);return}
  const src=img.getAttribute('src');
  ambFrom(src,raw=>{const cur=$('#covPrev img');if(cur&&cur.getAttribute('src')===src)ambApply(raw)});
}
{const _pc=paintCover;paintCover=function(){_pc();ambient()}}

/* ---- 4 · sound: theme-reactive, quiet, off by default, stored on this device only ---- */
const snd={on:lsGet('mv.sound')==='1',ctx:null,last:0};
function actx(){
  if(!snd.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;try{snd.ctx=new C()}catch(e){return null}}
  if(snd.ctx.state==='suspended')snd.ctx.resume().catch(()=>{});
  return snd.ctx;
}
function tone(c,t,f,dur,type,vol,f2){
  const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);
  if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+dur+.02);
}
function rustle(c,t,dur,vol,freq){
  const n=Math.floor(c.sampleRate*dur),buf=c.createBuffer(1,n,c.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)*(.55+.45*Math.sin(i/n*38));
  const s=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();
  s.buffer=buf;fl.type='bandpass';fl.frequency.value=freq;fl.Q.value=.9;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(fl);fl.connect(g);g.connect(c.destination);s.start(t);
}
function sfx(kind,force){
  if(!snd.on&&!force)return;
  const now=performance.now();if(now-snd.last<45)return;snd.last=now;
  const c=actx();if(!c)return;const t=c.currentTime+.005,sk=RT.dataset.skin||'nier';
  try{
    if(sk==='sig'){            /* terminal tick */
      if(kind==='done'){tone(c,t,880,.05,'square',.045);tone(c,t+.07,1320,.07,'square',.045)}
      else if(kind==='close')tone(c,t,520,.03,'square',.03);
      else tone(c,t,kind==='theme'?1500:1800,.022,'square',.04);
    }else if(sk==='fata'){     /* a soft pluck */
      if(kind==='done'){tone(c,t,523.25,.4,'triangle',.05);tone(c,t+.09,659.25,.5,'triangle',.045)}
      else if(kind==='close')tone(c,t,330,.18,'triangle',.03);
      else{tone(c,t,kind==='theme'?392:440,.32,'triangle',.045);rustle(c,t,.07,.012,1800)}
    }else{                     /* parchment rustle */
      if(kind==='done'){rustle(c,t,.12,.05,2800);tone(c,t+.06,587.33,.3,'sine',.028)}
      else if(kind==='close')rustle(c,t,.06,.035,2200);
      else rustle(c,t,kind==='theme'?.15:.09,kind==='theme'?.06:.05,3200);
    }
  }catch(e){}
}
function setSound(v){
  snd.on=!!v;lsSet('mv.sound',v?'1':'0');if(v)sfx('theme',true);
  const c=$('#sndOn');if(c)c.checked=snd.on;toast(v?'Interface sounds on.':'Interface sounds off.');
}
function shortcutList(){
  const r=(k,d)=>`<dt>${k.split('+').map(x=>`<kbd>${esc(x)}</kbd>`).join('')}</dt><dd>${d}</dd>`;
  return `<dl class="kbds">${r(MOD+'+K','Search titles, views and actions')}${r('/','Focus the search box (opens Library when needed)')}${r('N','Add a title')}${r('?','Show this list')}${r('Esc','Close the open panel, or leave select mode')}${r('Enter','Open the focused title; in the palette, run the highlighted result')}${r('Shift+Click','Select a range while selecting')}</dl>`;
}
function uiPanel(){
  return `<div class="panel"><h3>Interface</h3><p>Quiet sounds that follow the theme: a parchment rustle for NieR, a terminal tick for Signalis, a soft pluck for Morgana. Off by default, kept on this device only.</p>
  <div class="tools" style="margin-bottom:10px"><label class="bulk-opt"><input type="checkbox" id="spoilOn" ${spoilOn()?'checked':''}> Spoiler-safe mode</label></div><p class="hint" style="margin-top:-4px">Blurs “after” and “revisit” journal notes until a title is Finished, and synopses in previews. Tap blurred text to show it.</p>
  <div class="tools"><label class="bulk-opt"><input type="checkbox" id="sndOn" ${snd.on?'checked':''}> Interface sounds</label><button type="button" class="btn sm" data-act="snd-test">Play a sample</button></div>
  <h3 style="margin-top:18px">Keyboard</h3>${shortcutList()}</div>`;
}
function openKeys(){
  openDlg('Keyboard shortcuts',shortcutList()+'<div class="tools" style="margin-top:14px;justify-content:flex-end"><button type="button" class="btn primary" data-dlg-close>Done</button></div>');
}
{const _df=doFinish;doFinish=function(id,score){const r=_df(id,score);sfx('done');return r}}
{const _pa=palAll;palAll=function(){
  const l=_pa();
  l.splice(3,0,
    {k:0,label:snd.on?'Mute interface sounds':'Turn on interface sounds',sub:'Action',hay:'sound audio mute quiet',run:()=>setSound(!snd.on)},
    {k:0,label:'Keyboard shortcuts',sub:'Action',hay:'help keys hotkeys',run:openKeys});
  return l}}
document.addEventListener('change',ev=>{
  if(ev.target.id==='skinSel')setTimeout(()=>sfx('theme'),0);
  if(ev.target.id==='sndOn')setSound(ev.target.checked);
});
document.addEventListener('click',ev=>{
  if(ev.target.closest('[data-act="theme"]'))sfx('theme');
  if(ev.target.closest('[data-act="snd-test"]'))sfx('theme',true);
});

/* ---- 5 · keyboard-first flow: focus goes where you expect and comes back ---- */
const retFocus=new Map(),mo=new MutationObserver(list=>list.forEach(m=>{
  const el=m.target,was=(m.oldValue||'').split(/\s+/).includes('open'),is=el.classList.contains('open');
  if(is&&!was){
    retFocus.set(el,document.activeElement);sfx('open');
    setTimeout(()=>{   /* an overlay that did not take focus itself gets its first useful control */
      const box=el.querySelector('.drawer,.dlg,.pal');if(!box||!el.classList.contains('open')||box.contains(document.activeElement))return;
      const f=box.querySelector('#gTarget,#finExact,[data-dlg-close],input:not([type=hidden]),select,textarea,button');if(f)f.focus({preventScroll:true});
    },70);
  }else if(!is&&was){
    const r=retFocus.get(el);retFocus.delete(el);sfx('close');
    if(r&&r!==document.body&&(document.activeElement===document.body||el.contains(document.activeElement)))
      setTimeout(()=>{if(r.isConnected&&!overlayOpen())try{r.focus({preventScroll:true})}catch(e){}},0);
  }
}));
document.querySelectorAll('.back').forEach(b=>mo.observe(b,{attributes:true,attributeFilter:['class'],attributeOldValue:true}));

document.addEventListener('keydown',ev=>{   /* capture: n and / must not reach the page behind an open panel */
  if((ev.key==='n'||ev.key==='/')&&!ev.metaKey&&!ev.ctrlKey&&!ev.altKey&&overlayOpen()&&!isTyping(ev.target))ev.stopPropagation();
},true);
document.addEventListener('keydown',ev=>{
  const t=ev.target;
  if(ev.key==='Tab'){   /* keep Tab inside the open panel */
    const ov=[...document.querySelectorAll('.back.open')].pop();if(!ov)return;
    const box=ov.querySelector('.drawer,.dlg,.pal')||ov;
    const f=[...box.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(n=>n.offsetParent!==null||n===document.activeElement);
    if(!f.length)return;const first=f[0],last=f[f.length-1];
    if(!box.contains(document.activeElement)){ev.preventDefault();first.focus()}
    else if(ev.shiftKey&&document.activeElement===first){ev.preventDefault();last.focus()}
    else if(!ev.shiftKey&&document.activeElement===last){ev.preventDefault();first.focus()}
    return;
  }
  if(ev.key==='Escape'&&t&&t.id==='q'&&!overlayOpen()){t.blur();return}
  if(isTyping(t)||ev.metaKey||ev.ctrlKey||ev.altKey||overlayOpen())return;
  if(ev.key==='/'&&!$('#q')){ev.preventDefault();goTo('library');setTimeout(()=>{const q=$('#q');if(q)q.focus()},40)}
  else if(ev.key==='?'){ev.preventDefault();openKeys()}
});

/* =====================================================================
   v2 · title page, ranking, sessions, journal, relations, queue, taste
   Data: sessions.jsonl / journal.jsonl / ratings.jsonl on the server;
   rank, rankAt, links, postponed live on the entry itself.
   ===================================================================== */
let sessions=[],journal=[],rates=[],xBack=null,detId=null,xj={id:''},xRelCache={},xRelNodes=[];
const rk={tier:'',scope:'score',queue:[],cur:'',lo:0,hi:0,peers:[],stack:[],msg:''};
const REL_LABEL={SEQUEL:'Sequel',PREQUEL:'Prequel',ADAPTATION:'Adaptation',SOURCE:'Based on',SIDE_STORY:'Side story',SPIN_OFF:'Spin-off',PARENT:'Parent story',ALTERNATIVE:'Alternative version',SUMMARY:'Summary',OTHER:'Related',UNIVERSE:'Same universe'};
const REL_INV={SEQUEL:'PREQUEL',PREQUEL:'SEQUEL',ADAPTATION:'SOURCE',SOURCE:'ADAPTATION',SPIN_OFF:'PARENT',PARENT:'SPIN_OFF',UNIVERSE:'UNIVERSE'};
const MANUAL_REL=[['SEQUEL','Its sequel is'],['PREQUEL','Its prequel is'],['ADAPTATION','Its adaptation is'],['SOURCE','Its source is'],['SPIN_OFF','Its spin-off is'],['PARENT','Its parent story is'],['UNIVERSE','Shares a universe with']];
const PH={before:'Before',during:'During',after:'After',revisit:'Revisit'};
const UNIT_L={min:'min',h:'h',pages:'pages',ch:'ch',eps:'eps',vol:'vol',step:'steps'};
const unitTxt=(n,u)=>n===1&&u==='eps'?'ep':n===1&&u==='step'?'step':n===1&&u==='pages'?'page':(UNIT_L[u]||u);
const HOURS_DEFAULT={Anime:10,TV:10,Manga:8,Manhwa:8,Manhua:8,'Light novel':15,'Web novel':15,Book:8,Game:20,Movie:2,Other:5};
const dayFmt=d=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d||'');return m?`${SHORT[+m[2]-1]} ${+m[3]}, ${m[1]}`:(d||'')};
const unitFor=t=>t==='Anime'||t==='TV'?'eps':READ.includes(t)?'ch':t==='Game'?'h':'step';
const kindFor=t=>t==='Game'?'play':t==='Anime'||t==='TV'||t==='Movie'?'watch':'read';
const newId=p=>p+uid().slice(2);
const isoNow=()=>new Date().toISOString().slice(0,19)+'Z';
const byD=(a,b)=>a.d<b.d?1:a.d>b.d?-1:(a.t<b.t?1:a.t>b.t?-1:0);
const xlink=e=>`<b class="xlink" role="link" tabindex="0" data-open="${esc(e.id)}">${esc(e.title)}</b>`;

/* ---------- loading and writing the logs ---------- */
async function loadLogs(){
  const g=async p=>{try{const r=await API(p);return Array.isArray(r)?r:[]}catch(e){return []}};
  [sessions,journal,rates]=await Promise.all([g('sessions'),g('journal'),g('ratings')]);
}
/* Sessions and journal notes made while the server cannot be reached are kept on the device and sent later. */
const logPost=(path,o)=>API(path,{method:'POST',body:JSON.stringify(o)}).catch(err=>{
  if(err&&err.status)throw err;  /* the server answered and said no: that is a real error */
  try{localStorage.setItem(OUT+'l:'+path+':'+o.id,JSON.stringify({path,o}))}catch(e){throw err}
  toast('Saved on this device. It is sent when the server is back.');
  return {ok:true,queued:true,item:Object.assign({},o)};
});
const outKeys=p=>{const l=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(OUT+p))l.push(k)}}catch(e){}return l};
let flushing=false;
async function outFlush(){
  if(flushing)return;flushing=true;
  try{
    for(const k of outKeys('l:')){
      let v;try{v=JSON.parse(localStorage.getItem(k))}catch(e){localStorage.removeItem(k);continue}
      try{await API(v.path,{method:'POST',body:JSON.stringify(v.o)});localStorage.removeItem(k)}
      catch(err){if(err&&err.status)localStorage.removeItem(k);else return}  /* refused: drop it; unreachable: try later */
    }
    const cs=outKeys('c:');
    if(cs.length){
      let now;try{now=await API('collections')}catch(e){return}
      for(const k of cs){
        let v;try{v=JSON.parse(localStorage.getItem(k))}catch(e){localStorage.removeItem(k);continue}
        const cur=(now.items||[]).find(c=>c.id===k.slice((OUT+'c:').length));
        localStorage.removeItem(k);
        if(!cur||(cur.rev||0)!==v.base){toast('A collection was changed elsewhere, so your offline edit was not applied.');continue}
        try{await API('collections/'+encodeURIComponent(cur.id),{method:'PUT',body:JSON.stringify(v.body)})}catch(e){}
      }
      colsLoad();
    }
  }finally{flushing=false}
}
window.addEventListener('online',()=>{if(!stale)outFlush()});
function sessAdd(row){
  sessions.push(row);
  logPost('sessions',row).catch(()=>{sessions=sessions.filter(s=>s.id!==row.id);toast('Could not save that session.');if(view==='title')render()});
}
function sessDel(id){
  const old=sessions.find(s=>s.id===id);sessions=sessions.filter(s=>s.id!==id);
  logPost('sessions',{id,op:'del'}).catch(()=>{if(old)sessions.push(old);toast('Could not delete that session.');if(view==='title')render()});
}
async function jSave(o){const r=await logPost('journal',o),it=r.item;journal=journal.filter(j=>j.id!==it.id);journal.push(it);return it}
async function jDel(id){await logPost('journal',{id,op:'del'});journal=journal.filter(j=>j.id!==id)}
function xStep(e){   /* the +1 button doubles as a session */
  if(demo)return '';
  const row={id:newId('s'),e:e.id,d:TODAY,t:isoNow(),k:'step',n:1,u:unitFor(e.type),note:''};
  sessAdd(row);return row.id;
}

/* ---------- opening a title ---------- */
function openTitle(id){
  if(demo){openModal(id);return}
  if(view!=='title')xBack={view,y:window.scrollY};
  goTo('t/'+encodeURIComponent(id));
}
function navOf(v){return v==='title'?'library':v==='import'?'backup':v==='collection'?'library':v==='map'?'franchises':v}

/* ---------- ranking helpers ---------- */
function rankOf(e){return e.rank!==''&&e.rank!=null&&e.rankAt!==''&&e.rankAt!=null&&+e.rankAt===+e.score?+e.rank:Infinity}
function rkOrd(a,b){const x=rankOf(a),y=rankOf(b);return x<y?-1:x>y?1:0}
function byScore(a,b){return (+b.score)-(+a.score)||rkOrd(a,b)}
const rkPlaced=e=>rankOf(e)<Infinity;
const rkPeerSet=e=>entries.filter(x=>x.id!==e.id&&hasScore(x)&&+x.score===+e.score&&(rk.scope==='type'?x.type===e.type:true));
function rankInfo(e){
  if(!hasScore(e))return '';
  const g=entries.filter(x=>hasScore(x)&&+x.score===+e.score);if(g.length<2)return '';
  const placed=g.filter(rkPlaced).sort(rkOrd),s=(+e.score).toFixed(1);
  if(rkPlaced(e))return `#${placed.indexOf(e)+1} of ${placed.length} placed at ${s}${g.length>placed.length?` (${g.length-placed.length} not placed yet)`:''}`;
  return `Tied with ${g.length-1} other title${g.length===2?'':'s'} at ${s}, not placed yet`;
}
function rkTiers(){
  const m=new Map();
  entries.filter(hasScore).forEach(e=>{const k=String(+e.score);if(!m.has(k))m.set(k,[]);m.get(k).push(e)});
  return [...m.entries()].map(([k,list])=>({k,list,un:list.filter(e=>!rkPlaced(e)).length})).filter(t=>t.list.length>1).sort((a,b)=>+b.k-+a.k);
}
function rkPlace(e,peers,pos){
  const order=peers.slice();order.splice(pos,0,e);
  const prev=order[pos-1],next=order[pos+1];
  let r;
  if(!prev&&!next)r=1000;else if(!prev)r=rankOf(next)-1000;else if(!next)r=rankOf(prev)+1000;else r=(rankOf(prev)+rankOf(next))/2;
  if(prev&&next&&Math.abs(rankOf(next)-rankOf(prev))<1e-6){   /* gaps used up: renumber this group evenly */
    order.forEach((x,i)=>{x.rank=(i+1)*1000;x.rankAt=+x.score});persistMany(order,[],true);return;
  }
  e.rank=r;e.rankAt=+e.score;persist(e,true);
}
function rkStart(ids,scope){
  if(scope)rk.scope=scope;
  rk.queue=ids.slice();rk.msg='';rk.cur='';rkNext();
}
function rkNext(){
  while(rk.queue.length){
    const e=live(rk.queue.shift());if(!e||!hasScore(e))continue;
    const all=rkPeerSet(e);if(!all.length)continue;
    const peers=all.filter(rkPlaced).sort(rkOrd);
    if(!peers.length){rkPlace(e,[],0);continue}
    rk.cur=e.id;rk.peers=peers.map(p=>p.id);rk.lo=0;rk.hi=peers.length;rk.stack=[];return;
  }
  rk.cur='';
}
function rkChoose(side){
  if(!rk.cur)return;
  rk.stack.push([rk.lo,rk.hi]);
  const mid=(rk.lo+rk.hi)>>1;
  if(side==='a')rk.hi=mid;else if(side==='b')rk.lo=mid+1;else{rk.lo=rk.hi=mid+1}
  if(rk.lo>=rk.hi)rkFinish(rk.lo);else rkPaint();
}
function rkFinish(pos){
  const e=live(rk.cur),peers=rk.peers.map(live).filter(Boolean);
  if(e){rkPlace(e,peers,pos);rk.msg=`“${e.title}” is now #${pos+1} of ${peers.length+1}.`}
  rkNext();rkPaint();
}
function rkUndo(){if(rk.stack.length){[rk.lo,rk.hi]=rk.stack.pop();rkPaint()}}
function rkPaint(){
  const box=$('#rkBox');if(!box)return;
  const tiers=rkTiers();
  if(!tiers.length){box.innerHTML='<div class="empty"><b>Nothing to rank</b>Ranking only matters when two or more titles share a score, and right now every score is different.</div>';return}
  if(!tiers.some(t=>t.k===rk.tier))rk.tier=(tiers.find(t=>t.un>0)||tiers[0]).k;
  const t=tiers.find(x=>x.k===rk.tier),placed=t.list.filter(rkPlaced).sort(rkOrd),un=t.list.filter(e=>!rkPlaced(e));
  let h='';
  const ctl=`<div class="tools" style="margin:12px 0">
    <label class="hint" for="rkTier">Score</label><select class="field" id="rkTier">${tiers.map(x=>`<option value="${x.k}" ${x.k===rk.tier?'selected':''}>${(+x.k).toFixed(1)} · ${x.list.length} titles${x.un?`, ${x.un} not placed`:''}</option>`).join('')}</select>
    <label class="hint" for="rkScope">Compare</label><select class="field" id="rkScope"><option value="score" ${rk.scope==='score'?'selected':''}>across all media</option><option value="type" ${rk.scope==='type'?'selected':''}>within the same medium</option></select>
    <button class="btn primary" data-act="x-rkgo" ${un.length?'':'disabled'}>Place ${un.length} unplaced</button>
    <button class="btn" data-act="x-rkall">Re-rank this score</button></div>`;
  if(rk.cur){
    const e=live(rk.cur),o=live(rk.peers[(rk.lo+rk.hi)>>1]);
    if(e&&o){
      const side=(x,k)=>`<button type="button" class="duel" data-duel="${k}"><span class="xcov">${cover(x,true,true)}</span><b>${esc(x.title)}</b><span class="muted">${esc(x.type)}${x.franchise?' · '+esc(x.franchise):''}</span></button>`;
      const est=Math.ceil(Math.log2(rk.peers.length+1));
      h+=`<p><b>Which one do you rate higher?</b> <span class="hint">Question ${rk.stack.length+1} of about ${est}. ${rk.queue.length?rk.queue.length+' more titles waiting. ':''}${HK?'Keys: ← or 1 for the left one, → or 2 for the right one.':''}</span></p>
        <div class="duels">${side(e,'a')}${side(o,'b')}</div>
        <div class="tools"><button class="btn" data-duel="eq">About equal</button><button class="btn" data-act="x-rkundo" ${rk.stack.length?'':'disabled'}>Undo</button><button class="btn" data-act="x-rkskip">Skip this title</button><button class="btn ghost" data-act="x-rkstop">Stop</button></div>`;
    }
  }else if(rk.msg)h+=`<p class="hint" role="status">${esc(rk.msg)}</p>`;
  h=rk.cur?h+ctl:'<p>Titles with the same score are ordered by head-to-head choices. Each new title is slotted in with a few questions, and every list that shows your best titles uses this order to break ties.</p>'+ctl+h;
  h+=`<h3 style="margin-top:18px">Order at ${(+t.k).toFixed(1)}</h3>`;
  h+=placed.length?`<ol class="xlist">${placed.map((e,i)=>`<li><span class="xrk">${i+1}</span><div class="xt">${xlink(e)}<span class="muted">${esc(e.type)}</span></div></li>`).join('')}</ol>`:'<p class="hint">Nothing is placed yet.</p>';
  if(un.length)h+=`<h3 style="margin-top:14px">Not placed yet</h3><ul class="xlist">${un.map(e=>`<li><div class="xt">${xlink(e)}<span class="muted">${esc(e.type)}</span></div><button class="btn sm" data-act="x-rkone" data-id="${esc(e.id)}">Place</button></li>`).join('')}</ul>`;
  box.innerHTML=h;
}
function vRank(){
  return `<div class="panel"><div id="rkBox"></div></div>`;
}
function xSavedToast(n,old,prevScore){
  const msg=old?'Saved.':'Added to your log.';
  const changed=hasScore(n)&&(!old||String(prevScore)!==String(n.score));
  if(changed&&entries.some(x=>x.id!==n.id&&hasScore(x)&&+x.score===+n.score))toast(msg,'Place it',()=>{rkStart([n.id]);goTo('rank')});
  else toast(msg);
}

/* ---------- title page ---------- */
const jOf=id=>journal.filter(j=>j.e===id).sort(byD);
const sOf=id=>sessions.filter(s=>s.e===id).sort(byD);
function sessSummary(list){
  let h=0,ch=0,eps=0,pg=0,vol=0,st=0;
  list.forEach(s=>{if(s.u==='h')h+=s.n;else if(s.u==='min')h+=s.n/60;else if(s.u==='ch')ch+=s.n;else if(s.u==='eps')eps+=s.n;else if(s.u==='pages')pg+=s.n;else if(s.u==='vol')vol+=s.n;else st+=s.n});
  const p=[];if(h)p.push(fmtH(h));if(ch)p.push(ch+' ch');if(eps)p.push(eps+' ep'+(eps===1?'':'s'));if(pg)p.push(pg+' pages');if(vol)p.push(vol+' vol');if(st)p.push(st+' step'+(st===1?'':'s'));
  return p.join(' · ');
}
function xEdges(e){
  const out=[],seen=new Set(),add=(type,id,own)=>{const k=type+'|'+id;if(seen.has(k)||id===e.id)return;seen.add(k);out.push({type,id,own})};
  (e.links||[]).forEach(l=>{const [t,id]=String(l).split('|');if(t&&id)add(t,id,true)});
  entries.forEach(x=>(x.links||[]).forEach(l=>{const [t,id]=String(l).split('|');if(id===e.id)add(REL_INV[t]||'OTHER',x.id,false)}));
  return out.filter(o=>live(o.id));
}
const xPrereqs=e=>xEdges(e).filter(o=>o.type==='PREQUEL').map(o=>live(o.id));
const xLinked=e=>xEdges(e).map(o=>live(o.id));
const xFamily=e=>e.franchise?entries.filter(x=>x.id!==e.id&&x.franchise&&normT(x.franchise)===normT(e.franchise)):[];

function tHero(e){
  const ri=rankInfo(e),dates=[e.started||e.startedApprox,isDone(e)?(e.finished||e.finishedApprox):''].filter(Boolean).join(' → '),kept=!isDone(e)?(e.finished||e.finishedApprox):'';
  const kv=[['Progress',e.progress],['Dates',dates],['Last finished',kept],['Platform',e.platform],['Franchise',e.franchise],['Genres',(e.genres||[]).join(', ')],['Tags',(e.tags||[]).join(', ')]].filter(r=>r[1]);
  const acts=[`<button class="btn primary" data-act="x-edit">Edit</button>`];
  if(e.status==='Planned'||e.status==='On hold')acts.push(`<button class="btn" data-start="${esc(e.id)}">Start</button>`);
  if(e.status==='In progress')acts.push(`<button class="btn" data-finish="${esc(e.id)}">Finish</button>`);
  if(hasScore(e)||e.status==='Finished')acts.push(`<button class="btn" data-act="x-rerate">Revisit and re-rate</button>`);
  if(hasScore(e))acts.push(`<button class="btn" data-act="x-place">Place in ranking</button>`);
  return `<div class="panel xhero"><span class="xcov">${cover(e,true,true)}</span><div class="xinfo">
    <div class="xrow">${chip(e.type)}${pill(e.status)}${hasScore(e)?scoreEl(e):''}</div>
    ${ri?`<p class="hint" style="margin:0">${esc(ri)}</p>`:''}
    <dl class="xkv">${kv.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <div class="tools">${acts.join('')}</div></div></div>`;
}
function tThenNow(e){
  const ev=rates.filter(r=>r.id===e.id).sort((a,b)=>a.t<b.t?-1:1);
  const notes=jOf(e.id).filter(j=>j.ph==='after'||j.ph==='revisit').reverse();
  if(!ev.length&&!notes.length)return '<div id="thenNow"></div>';  /* a lone current rating is already in the hero */
  const then=ev.length?(ev[0].from!=null?ev[0].from:ev[0].to):null,now=hasScore(e)?+e.score:null;
  const delta=then!=null&&now!=null&&then!==now?`<b class="num" style="font-size:20px">${then.toFixed(1)} → ${now.toFixed(1)}</b> <span class="muted">${now>then?'higher':'lower'} than before</span>`:(now!=null?`<b class="num" style="font-size:20px">${now.toFixed(1)}</b> <span class="muted">${ev.some(r=>r.from!=null)?'unchanged':'current rating'}</span>`:'');
  const tl=ev.map(r=>`<li><span class="muted">${dayFmt(r.t)}</span> ${r.from==null?'Rated':`${(+r.from).toFixed(1)} →`} <b>${(+r.to).toFixed(1)}</b></li>`).join('');
  const first=notes[0],last=notes.length>1?notes[notes.length-1]:null;
  return `<div class="panel" id="thenNow" style="margin-top:14px"><h3>Then vs. now</h3><div>${delta}</div>
    ${tl?`<ul class="xlist" style="margin-top:8px">${tl}</ul>`:`<p class="hint">Only the current rating is on record. From now on every change is kept here.</p>`}
    ${first?`<p class="hint" style="margin-bottom:0">What you wrote ${dayFmt(first.d)} (${PH[first.ph].toLowerCase()}):</p><div class="xquote">${esc(first.x.length>300?first.x.slice(0,300)+'…':first.x)}</div>`:''}
    ${last?`<p class="hint" style="margin-bottom:0">Latest note, ${dayFmt(last.d)}:</p><div class="xquote">${esc(last.x.length>300?last.x.slice(0,300)+'…':last.x)}</div>`:''}</div>`;
}
function tJournal(e){
  const list=jOf(e.id),edit=xj.id?list.find(j=>j.id===xj.id):null;
  return `<div class="panel" style="margin-top:14px"><h3>Journal</h3>
    ${list.length?list.map(j=>`<div class="xnote"><div class="xrow"><span class="pill">${PH[j.ph]||esc(j.ph)}</span><span class="muted">${dayFmt(j.d)}</span><span style="flex:1"></span><button class="btn sm ghost" data-act="x-jedit" data-id="${esc(j.id)}">Edit</button><button class="btn sm ghost" data-act="x-jdel" data-id="${esc(j.id)}">Delete</button></div>${spoilNote(j,e)}</div>`).join(''):'<p class="hint">Nothing written yet. Notes are saved with a phase, so you can see how your view of a title changed.</p>'}
    <div class="f" style="margin-top:12px"><label for="jPh">${edit?'Edit note':'New note'}</label>
    <select class="field" id="jPh">${Object.entries(PH).map(([k,v])=>`<option value="${k}" ${(edit?edit.ph:(e.status==='Finished'?'after':e.status==='In progress'?'during':'before'))===k?'selected':''}>${v}</option>`).join('')}</select>
    <textarea class="field" id="jTx" rows="4" placeholder="What did you expect, think or feel?">${esc(edit?edit.x:'')}</textarea></div>
    <div class="tools" style="margin-top:8px"><button class="btn primary" data-act="x-jsave">${edit?'Save changes':'Save note'}</button>${edit?'<button class="btn" data-act="x-jcancel">Cancel</button>':''}</div></div>`;
}
/* "At your pace you finish around mid-January". Needs "a / b" progress and 3+ sessions in the title's own unit; the pace is the last 28 days (at least 7). */
function finishForecast(e){
  if(e.status!=='In progress')return '';
  const m=/(\d+(?:[.,]\d+)?)\s*(?:\/|of)\s*(\d+(?:[.,]\d+)?)/i.exec(e.progress||'');if(!m)return '';
  const left=parseFloat(m[2].replace(',','.'))-parseFloat(m[1].replace(',','.')),u=unitFor(e.type);
  if(!(left>0)||u==='step'||u==='h')return '';
  const t0=utcDay(TODAY),list=sOf(e.id).filter(s=>s.u===u&&ISO_D.test(s.d||'')&&t0-utcDay(s.d)>=0);
  if(list.length<3)return '';
  const first=Math.min(...list.map(s=>utcDay(s.d))),win=Math.min(28,Math.max(7,(t0-first)/864e5+1));
  const got=list.filter(s=>(t0-utcDay(s.d))/864e5<win).reduce((a,s)=>a+(+s.n||0),0);
  if(!(got>0))return '';
  const rate=got/win,dleft=Math.ceil(left/rate);
  if(dleft>730)return `At your pace (${fmtN(+(rate*7).toFixed(1))} ${UNIT_L[u]}/week) this takes more than two years.`;
  const d=new Date(t0+dleft*864e5),day=d.getUTCDate(),when=dleft<=10?`in about ${dleft} day${dleft===1?'':'s'}`:`around ${day<=10?'early':day<=20?'mid':'late'} ${MONTHS[d.getUTCMonth()]}${d.getUTCFullYear()!==THIS_YEAR?' '+d.getUTCFullYear():''}`;
  return `At your pace (${fmtN(+(rate*7).toFixed(1))} ${UNIT_L[u]}/week) you finish ${when}.`;
}
function tSessions(e){
  const list=sOf(e.id),sum=sessSummary(list),u=unitFor(e.type),fc=finishForecast(e);
  const quick=e.type==='Game'?[[30,'min'],[1,'h'],[2,'h']]:[[1,u],[3,u]];
  const defU=e.type==='Game'?'h':u==='step'?'pages':u;
  return `<div class="panel" style="margin-top:14px"><h3>Sessions</h3>
    <p class="hint">${list.length?`${list.length} session${list.length===1?'':'s'}${sum?' · '+sum:''} · last ${dayFmt(list[0].d)}`:'No sessions logged. The +1 button on a card logs one automatically.'}</p>
    ${fc?`<p class="hint">${esc(fc)}</p>`:''}
    <div class="tools" style="margin-bottom:10px">${quick.map(([n,un])=>`<button class="btn sm" data-act="x-squick" data-n="${n}" data-u="${un}">+${n} ${UNIT_L[un]}</button>`).join('')}</div>
    ${(xSAll?list:list.slice(0,12)).map(s=>xSE===s.id?sessEditRow(s):`<div class="xnote"><div class="xrow"><b class="num">${s.n} ${unitTxt(s.n,s.u)}</b><span class="muted">${dayFmt(s.d)}</span>${s.note?`<span>${esc(s.note)}</span>`:''}<span style="flex:1"></span><button class="btn sm ghost" data-act="x-sedit" data-id="${esc(s.id)}">Edit</button><button class="btn sm ghost" data-act="x-sdel" data-id="${esc(s.id)}">Delete</button></div></div>`).join('')}
    ${list.length>12?`<p class="hint">${xSAll?`Showing all ${list.length}.`:`Showing the 12 most recent of ${list.length}.`} <button type="button" class="btn sm ghost" data-act="x-sall">${xSAll?'Show fewer':'Show all'}</button></p>`:''}
    <div class="tools" style="margin-top:12px"><input class="field" id="sN" type="number" min="0" step="any" placeholder="Amount" style="width:96px" aria-label="Amount">
    <select class="field" id="sU" aria-label="Unit">${Object.keys(UNIT_L).filter(x=>x!=='step').map(x=>`<option value="${x}" ${x===defU?'selected':''}>${UNIT_L[x]}</option>`).join('')}</select>
    <input class="field" id="sD" type="text" inputmode="numeric" value="${TODAY}" style="width:120px" aria-label="Date (YYYY-MM-DD)">
    <input class="field" id="sT" type="text" placeholder="Note (optional)" style="flex:1;min-width:140px" aria-label="Note"></div>
    ${u==='h'?'':'<label class="hint" style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="sP" checked> Add episodes, chapters or pages to progress</label>'}
    <div class="tools" style="margin-top:8px"><button class="btn primary" data-act="x-ssave">Log session</button></div></div>`;
}
function tRelations(e){
  const edges=xEdges(e),fam=xFamily(e);
  const rows=edges.map(o=>{const x=live(o.id);return `<li><div class="xt">${xlink(x)}<span class="muted">${esc(REL_LABEL[o.type]||o.type)} · ${esc(x.type)}</span></div>${pill(x.status)}${o.own?`<button class="btn sm ghost" data-act="x-lkdel" data-id="${esc(o.id)}" data-t="${esc(o.type)}">Remove</button>`:''}</li>`}).join('');
  const famRows=fam.filter(x=>!edges.some(o=>o.id===x.id)).map(x=>`<li><div class="xt">${xlink(x)}<span class="muted">Same franchise · ${esc(x.type)}</span></div>${pill(x.status)}</li>`).join('');
  return `<div class="panel" style="margin-top:14px"><h3>Related works</h3>${edges.length||fam.length?`<div class="tools"><button type="button" class="btn sm" data-mp="e:${esc(e.id)}">Show map</button></div>`:''}
    <div id="relBox" class="hint">${demo?'':'Looking up online relations…'}</div>
    ${rows||famRows?`<h3 style="margin-top:14px;font-size:14px">In your library</h3><ul class="xlist">${rows}${famRows}</ul>`:''}
    <div class="tools" style="margin-top:12px"><select class="field" id="lkT" aria-label="Relation">${MANUAL_REL.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select>
    <input class="field" id="lkY" list="xTitles" placeholder="Type a title from your library" style="flex:1;min-width:160px" aria-label="Title to link">
    <button class="btn" data-act="x-lkadd">Link</button></div><datalist id="xTitles">${entries.filter(x=>x.id!==e.id).map(x=>`<option value="${esc(x.title)}">`).join('')}</datalist></div>`;
}
function vTitle(){
  const e=live(detId);
  if(!e)return `<div class="panel empty"><b>Title not found</b>It may have been deleted. <a href="#library">Back to the library</a></div>`;
  return `<div class="tools" style="margin-bottom:12px">${titleBack()}</div><div class="xtop">${tHero(e)}${tThenNow(e)}</div>${tRecap(e)}${tCols(e)}${tTimeline(e)}<div class="cols eq2" style="margin-top:0"><div>${tJournal(e)}${tRelations(e)}</div><div>${tSessions(e)}</div></div><div id="simBox"></div>`;
}
async function xFetchRel(e){
  if(e.src==='anilist'&&/^\d+$/.test(e.srcId)){const r=await alCall('anilist/web',{ids:[+e.srcId]},()=>{});return (r.results||{})[e.srcId]||[]}
  const g=igOf(e);
  if(g&&/^\d+$/.test(g)){const r=await alCall('igdb/related',{ids:[+g]},()=>{});return ((r.results||{})[g]||{seq:[]}).seq.map(n=>({...n,relation:'SEQUEL'}))}
  return null;
}
function relHtml(nodes){
  if(nodes===null)return 'This title has no AniList or IGDB link, so only your own links appear. Link it in the edit form to get sequels and adaptations automatically.';
  if(!nodes.length)return 'No related works found online.';
  const order=['PREQUEL','SEQUEL','SOURCE','ADAPTATION','SIDE_STORY','SPIN_OFF','PARENT','ALTERNATIVE','SUMMARY','OTHER'];
  xRelNodes=[...nodes].sort((a,b)=>order.indexOf(a.relation)-order.indexOf(b.relation));
  return `<ul class="xlist">${xRelNodes.map((n,i)=>{
    const mine=entries.find(x=>(n.src==='anilist'&&x.src==='anilist'&&x.srcId===String(n.id))||(n.src==='igdb'&&igOf(x)===String(n.raw))||normT(x.title)===normT(n.title));
    return `<li>${n.cover?`<img class="xthumb" src="${esc(n.cover)}" alt="" loading="lazy" decoding="async">`:'<span class="xthumb"></span>'}<div class="xt">${mine?xlink(mine):`<b>${esc(n.title)}</b>`}<span class="muted">${REL_LABEL[n.relation]||'Related'} · ${esc(n.type||'')}${n.year?' · '+n.year:''}</span></div>${mine?pill(mine.status):`<button class="btn sm ghost" data-x-reldet="${i}">Details</button><button class="btn sm" data-x-addrel="${i}">Add</button>`}</li>`}).join('')}</ul>`;
}
async function xTitleFill(){
  const e=live(detId);if(!e||demo)return;const mine=detId;
  API('ratings').then(r=>{if(Array.isArray(r)&&detId===mine&&r.length!==rates.length){rates=r;const tn=$('#thenNow');if(tn)tn.outerHTML=tThenNow(live(detId))}}).catch(()=>{});
  if(aiOn)API('ai/similar?id='+encodeURIComponent(mine)).then(r=>{const sb=$('#simBox');if(!sb||detId!==mine)return;const l=r.items.map(x=>live(x.id)).filter(Boolean).slice(0,6);if(l.length)sb.innerHTML=`<div class="panel"><h3>Similar in your library</h3><ul class="xlist">${l.map(x=>`<li><div class="xt">${xlink(x)}<span class="muted">${esc(x.type)}${x.genres.length?' · '+esc(x.genres.slice(0,3).join(', ')):''}</span></div></li>`).join('')}</ul></div>`}).catch(()=>{});
  const box=$('#relBox');if(!box)return;
  try{
    if(!(e.id in xRelCache))xRelCache[e.id]=await xFetchRel(e);
    if(detId!==mine||view!=='title'||!$('#relBox'))return;
    $('#relBox').innerHTML=relHtml(xRelCache[e.id]);
  }catch(err){const b=$('#relBox');if(b)b.textContent='Online relations are not available right now.'}
}
function jSaveForm(){
  const e=live(detId);if(!e||demo)return;
  const x=$('#jTx').value.trim(),ph=$('#jPh').value,prev=xj.id?journal.find(j=>j.id===xj.id):null;
  if(!x){toast('Write something first.');return}
  jSave({id:prev?prev.id:newId('j'),e:e.id,ph,x,d:prev?prev.d:TODAY}).then(()=>{xj={id:''};render();toast(prev?'Note updated.':'Note saved.')}).catch(()=>toast('Could not save the note. Is the server reachable?'));
}
function xLogSession(e,n,u,d,note,alsoProgress){
  const row={id:newId('s'),e:e.id,d,t:isoNow(),k:kindFor(e.type),n,u,note:note||''};
  const prev=e.progress;let moved=false;
  sessAdd(row);
  if(alsoProgress&&['eps','ch','pages'].includes(u)&&e.status==='In progress'&&Number.isInteger(n)&&bumpProgress(e,n)){persist(e);moved=true}
  render();
  toast('Session logged.','Undo',()=>{sessDel(row.id);if(moved){e.progress=prev;persist(e)}render()});
}
function sessFromForm(){
  const e=live(detId);if(!e||demo)return;
  const n=parseFloat($('#sN').value),u=$('#sU').value,d=($('#sD').value||TODAY).trim();
  if(!(n>0)){toast('Enter an amount greater than zero.');return}
  {const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d);if(!m||!realDay(+m[1],+m[2],+m[3])){toast('Use a real date, YYYY-MM-DD.');return}}  /* same test as the server */
  xLogSession(e,n,u,d,$('#sT').value.trim(),$('#sP')?$('#sP').checked:false);
}
function reRateDlg(){
  const e=live(detId);if(!e||demo)return;
  const first=jOf(e.id).filter(j=>j.ph==='after'||j.ph==='revisit').pop();
  openDlg('Revisit “'+e.title+'”',`<p class="hint">${hasScore(e)?`You rate it ${(+e.score).toFixed(1)} now.`:'It has no score yet.'}</p>
    ${first?`<p class="hint" style="margin-bottom:0">What you wrote ${dayFmt(first.d)}:</p><div class="xquote">${esc(first.x.slice(0,400))}</div>`:''}
    <div class="f"><label for="rrS">New score (0 to 10)</label><input id="rrS" class="field" type="number" min="0" max="10" step="0.1" value="${hasScore(e)?e.score:''}"></div>
    <div class="f"><label for="rrN">What changed? (saved to your journal)</label><textarea id="rrN" class="field" rows="3"></textarea></div>
    <div class="tools" style="margin-top:12px"><button class="btn primary" data-act="x-rrsave">Save</button><button class="btn" data-dlg-close>Cancel</button></div>`);
}
function rrSave(){
  const e=live(detId);if(!e)return;
  const v=$('#rrS').value.trim(),n=v===''?NaN:Number(v),note=$('#rrN').value.trim();
  if(v!==''&&(isNaN(n)||n<0||n>10)){toast('A score is a number from 0 to 10.');return}
  const prev=hasScore(e)?+e.score:null;
  if(!isNaN(n)&&prev!==n){e.score=n;persist(e);rates.push({t:isoNow(),id:e.id,title:e.title,from:prev,to:n})}
  closeDlg();
  if(note)jSave({id:newId('j'),e:e.id,ph:'revisit',x:note,d:TODAY}).then(()=>render()).catch(()=>toast('The note was not saved.'));
  render();
  if(!isNaN(n)&&prev!==n&&entries.some(x=>x.id!==e.id&&hasScore(x)&&+x.score===n))toast('Score updated.','Place it',()=>{rkStart([e.id]);goTo('rank')});
}

/* ---------- queue (what to start next) ---------- */
function qModel(){
  const cfg=Object.assign({hours:8,size:8},settings.planner||{});
  const done=entries.filter(e=>e.status==='Finished'&&hasScore(e)),mean=a=>a.reduce((x,y)=>x+y,0)/a.length,all=done.length?mean(done.map(e=>+e.score)):7;
  const gS={},tS={};
  done.forEach(e=>{e.genres.forEach(g=>{(gS[g]=gS[g]||[]).push(+e.score)});(tS[e.type]=tS[e.type]||[]).push(+e.score)});
  const items=[],skipped=[];
  entries.filter(e=>e.status==='Planned'||e.status==='On hold').forEach(e=>{
    const rel=xFamily(e).concat(xLinked(e)),reasons=[];let s=0;
    const bad=rel.find(x=>x.status==='DNF'||(x.status==='Finished'&&hasScore(x)&&+x.score<=5));
    if(bad){skipped.push({e,why:`You ${bad.status==='DNF'?'dropped':'rated low'} “${bad.title}” from the same franchise.`});return}
    const gs=e.genres.filter(g=>(gS[g]||[]).length>=2);
    if(gs.length){
      const st=gs.map(g=>({g,m:mean(gS[g]),n:gS[g].length})).sort((a,b)=>b.m-a.m),d=mean(st.map(x=>x.m))-all;
      s+=d*1.5;
      if(d>0.2)reasons.push(`You rate ${st[0].g} well (${st[0].m.toFixed(1)} across ${st[0].n} titles).`);
      else if(d<-0.4)reasons.push(`${st[st.length-1].g} has been a weaker genre for you (${st[st.length-1].m.toFixed(1)}).`);
    }
    if(tS[e.type]&&tS[e.type].length>=3)s+=(mean(tS[e.type])-all)*0.7;
    const liked=rel.filter(x=>x.status==='Finished'&&hasScore(x)&&+x.score>=8).sort((a,b)=>b.score-a.score);
    if(liked.length){s+=2.5;reasons.push(`Continues a franchise you liked: “${liked[0].title}” (${(+liked[0].score).toFixed(1)}).`)}
    const pre=xPrereqs(e).filter(x=>x.status!=='Finished');
    if(pre.length){s-=6;reasons.push(`Finish “${pre[0].title}” first.`)}
    if(e.status==='On hold'){s+=0.8;reasons.push('Already started, so it is quick to pick back up.')}
    if(e.postponed){s-=Math.min(e.postponed,5);reasons.push(`Postponed ${e.postponed} time${e.postponed===1?'':'s'}.`)}
    const known=hoursOf(e,true)||(e.ttb?+e.ttb:0),h=known||HOURS_DEFAULT[e.type]||5;
    items.push({e,s,reasons,h,est:!known});
  });
  const chosen=[],pool=items.slice();
  while(chosen.length<cfg.size&&pool.length){
    let bi=0,bs=-1e9;
    pool.forEach((it,i)=>{
      let s=it.s;const last=chosen[chosen.length-1];
      if(last&&last.e.type===it.e.type)s-=0.8;
      if(chosen.slice(-2).filter(c=>c.e.type===it.e.type).length===2)s-=0.8;
      if(s>bs){bs=s;bi=i}
    });
    chosen.push(pool.splice(bi,1)[0]);
  }
  let cum=0;chosen.forEach(c=>{cum+=c.h;c.week=Math.max(1,Math.ceil(cum/cfg.hours))});
  return {cfg,chosen,skipped,total:items.length};
}
function vQueue(){
  const m=qModel(),opt=(arr,cur,fmt)=>arr.map(v=>`<option value="${v}" ${+v===+cur?'selected':''}>${fmt(v)}</option>`).join('');
  const head=`<div class="panel"><p>A suggested order for your Planned and On hold titles. It leans on the genres and media you rate highest, franchises you liked, and the prequels you have linked. Titles you keep postponing slide down.</p>
    <div class="tools"><label class="hint" for="qHours">Time per week</label><select class="field" id="qHours">${opt([2,4,6,8,10,15,20,30],m.cfg.hours,v=>v+' h')}</select>
    <label class="hint" for="qSize">Queue length</label><select class="field" id="qSize">${opt([5,8,12,20],m.cfg.size,v=>v+' titles')}</select></div></div>`;
  if(!m.chosen.length)return head+`<div class="panel empty" style="margin-top:14px"><b>Nothing to queue</b>Add some titles with the status Planned, or put something On hold, and they will show up here.</div>`;
  const rows=m.chosen.map((c,i)=>`<li class="xqrow"><span class="xrk">${i+1}</span><div class="xt">${xlink(c.e)}<span class="muted">${esc(c.e.type)} · ${esc(c.e.status)} · ${c.est?'about ':''}${fmtH(c.h)} · week ${c.week}</span>${c.reasons.length?`<ul class="xwhy">${c.reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:'<span class="muted" style="display:block;font-size:12.5px">No strong signal either way.</span>'}</div>
    <div class="xact"><button class="btn sm primary" data-start="${esc(c.e.id)}">Start</button><button class="btn sm" data-act="x-qnot" data-id="${esc(c.e.id)}">Not now</button></div></li>`).join('');
  const sk=m.skipped.length?`<details class="panel" style="margin-top:14px"><summary>Left out (${m.skipped.length})</summary><ul class="xlist">${m.skipped.map(s=>`<li><div class="xt">${xlink(s.e)}<span class="muted">${esc(s.why)}</span></div></li>`).join('')}</ul></details>`:'';
  return head+`<div class="panel" style="margin-top:14px"><ol class="xlist" style="padding:0">${rows}</ol><p class="hint">Hours are an estimate where no length is known. Weeks assume the time per week above.</p></div>`+sk;
}

/* ---------- taste: media DNA, evolution, archive ---------- */
const tOf=e=>{const a=ts(e.started);if(a!=null)return a;const b=approxInterval(e.startedApprox);if(b)return b.start;const c=ts(e.finished);if(c!=null)return c;const d=approxInterval(e.finishedApprox);return d?d.start:null};
function dnaModel(){
  const st=entries.filter(e=>e.status!=='Planned'),n=st.length;if(n<5)return null;
  const cnt={};st.forEach(e=>{cnt[e.type]=(cnt[e.type]||0)+1});
  const types=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
  const fin=entries.filter(e=>e.status==='Finished').length,dnf=entries.filter(e=>e.status==='DNF').length;
  const completion=fin+dnf?fin/(fin+dnf):1;
  const sc=entries.filter(e=>hasScore(e)&&e.status!=='Planned').map(e=>+e.score),mean=sc.length?sc.reduce((a,b)=>a+b,0)/sc.length:null;
  const nines=sc.length?sc.filter(v=>v>=9).length/sc.length:0,lows=sc.length?sc.filter(v=>v<=5).length/sc.length:0;
  const g={};entries.filter(e=>hasScore(e)&&e.status==='Finished').forEach(e=>e.genres.forEach(x=>{(g[x]=g[x]||[]).push(+e.score)}));
  const gl=Object.entries(g).filter(([,a])=>a.length>=3).map(([k,a])=>({k,n:a.length,m:a.reduce((x,y)=>x+y,0)/a.length}));
  const core=[...gl].sort((a,b)=>b.n*Math.max(.3,b.m-5)-a.n*Math.max(.3,a.m-5)).slice(0,4),cold=gl.filter(x=>x.m<=6.3).sort((a,b)=>a.m-b.m).slice(0,2);
  const dropBy=types.filter(([t,c])=>c>=8).map(([t])=>{const l=entries.filter(e=>e.type===t&&(e.status==='Finished'||e.status==='DNF'));return {t,r:l.length?l.filter(e=>e.status==='DNF').length/l.length:0}}).sort((a,b)=>b.r-a.r)[0];
  const broad=types.filter(([,c])=>c>=5).length>=5,tone=mean==null?'':mean>=8?'generous':mean>=6.8?'balanced':'tough';
  const role=completion>=.9?'completionist':completion<.75?'ruthless dropper':broad?'omnivore':'explorer';
  const primary=types[0][0];
  const label=[tone&&tone[0].toUpperCase()+tone.slice(1),primary.toLowerCase()+'-first',core[0]&&core[0].k.toLowerCase(),role].filter(Boolean).join(' ');
  const pct=v=>Math.round(v*100)+'%';
  const text=[`You have started ${n} titles, ${pct(types[0][1]/n)} of them ${primary.toLowerCase()}.`,
    core.length?`Your strongest ground is ${core.map(x=>x.k.toLowerCase()).join(', ')}.`:'',
    `Of the titles you have finished or dropped, ${pct(completion)} were finished.`,
    mean!=null?`You score ${tone==='tough'?'toughly':tone==='generous'?'generously':'evenly'}: the average is ${mean.toFixed(1)}, with ${pct(nines)} at 9 or higher.`:'',
    cold.length?`Weak spots: ${cold.map(x=>`${x.k.toLowerCase()} (${x.m.toFixed(1)})`).join(', ')}.`:'',
    dropBy&&dropBy.r>=.15?`You drop ${dropBy.t.toLowerCase()} the most (${pct(dropBy.r)}).`:''].filter(Boolean).join(' ');
  return {n,types,completion,mean,nines,lows,core,cold,label,text,role};
}
function tasteDNA(){
  const d=dnaModel();
  if(!d)return '<div class="panel empty"><b>Not enough yet</b>Your profile needs at least five titles that are not just Planned.</div>';
  const seg=d.types.map(([t,c])=>`<i style="flex:${c};background:hsl(${hue(t)} 42% 46%)" title="${esc(t)}: ${c}"></i>`).join('');
  const leg=d.types.slice(0,6).map(([t,c])=>`${chip(t)} <span class="muted">${Math.round(c/d.n*100)}%</span>`).join(' ');
  return `<div class="panel"><h3>Media DNA</h3><p style="font:600 20px var(--f-display);margin:4px 0">${esc(d.label)}</p><div class="xsplit">${seg}</div><div class="xchips">${leg}</div>
    <p>${esc(d.text)}</p><div class="tools"><button class="btn" data-act="x-dna-copy">Copy as text</button></div></div>`;
}
function evolution(){
  const sc=entries.filter(e=>hasScore(e)&&e.status!=='Planned'&&yearOf(e));
  const years=[...new Set(sc.map(yearOf))].sort(),use=years.filter(y=>sc.filter(e=>yearOf(e)===y).length>=3).slice(-8);
  if(use.length<2)return '<div class="panel"><h3>Taste over time</h3><p class="hint">This needs at least two years with three or more scored titles each.</p></div>';
  const all=sc.reduce((a,e)=>a+ +e.score,0)/sc.length;
  const rows=use.map(y=>{const l=sc.filter(e=>yearOf(e)===y),a=l.reduce((s,e)=>s+ +e.score,0)/l.length;return {y,n:l.length,a,hi:l.filter(e=>+e.score>=9).length/l.length}});
  const late=rows.slice(-3),early=rows.slice(0,-3),m=r=>r.reduce((s,x)=>s+x.a*x.n,0)/r.reduce((s,x)=>s+x.n,0);
  const drift=early.length?m(late)-m(early):null;
  const ys=entries.filter(e=>yearOf(e)&&e.status!=='Planned');
  const gc={};ys.forEach(e=>e.genres.forEach(x=>{gc[x]=(gc[x]||0)+1}));
  const top=Object.entries(gc).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0]);
  const yrs=use,share=(y,g)=>{const l=ys.filter(e=>yearOf(e)===y);return l.length?l.filter(e=>e.genres.includes(g)).length/l.length:0};
  const heat=top.length?`<div style="overflow-x:auto"><table class="xheat"><tr><th>Genre share</th>${yrs.map(y=>`<th>${y}</th>`).join('')}</tr>${top.map(g=>`<tr><th>${esc(g)}</th>${yrs.map(y=>{const v=share(y,g);return `<td style="${v?`background:color-mix(in srgb,var(--accent) ${Math.min(70,Math.round(v*180))}%,transparent);color:${v*180>=40?'var(--accent-fg)':'var(--fg)'}`:''}">${v?Math.round(v*100)+'%':''}</td>`}).join('')}</tr>`).join('')}</table></div>`:'';
  const rec=yrs.slice(-2),old=yrs.slice(0,-2),sh=(ys2,g)=>ys2.length?ys2.filter(e=>e.genres.includes(g)).length/ys2.length:0;
  const recE=ys.filter(e=>rec.includes(yearOf(e))),oldE=ys.filter(e=>old.includes(yearOf(e)));
  let moves='';
  if(recE.length>=6&&oldE.length>=6){
    const mv=Object.keys(gc).filter(g=>gc[g]>=4).map(g=>({g,d:(sh(recE,g)-sh(oldE,g))*100})).sort((a,b)=>b.d-a.d);
    const up=mv.filter(x=>x.d>=3).slice(0,3),dn=mv.filter(x=>x.d<=-3).slice(-3).reverse();
    moves=`<p>${up.length?`Rising lately: ${up.map(x=>`${esc(x.g)} (+${Math.round(x.d)} points)`).join(', ')}. `:''}${dn.length?`Fading: ${dn.map(x=>`${esc(x.g)} (${Math.round(x.d)} points)`).join(', ')}.`:''}</p>`;
  }
  return `<div class="panel" style="margin-top:14px"><h3>Taste over time</h3>
    <p class="hint">Average score by the year you watched, read or played, across ${sc.length} scored titles. Years with fewer than three are left out.</p>
    ${rows.map(r=>`<div class="lb"><span>${r.y}</span><span class="tr"><i style="width:${r.a*10}%"></i></span><span>${r.a.toFixed(1)} · ${r.n}</span></div>`).join('')}
    ${drift!=null?`<p>${Math.abs(drift)<.2?'Your scores have stayed steady':drift>0?`Your last three years run ${drift.toFixed(1)} points higher than before`:`Your last three years run ${Math.abs(drift).toFixed(1)} points lower than before`} (overall average ${all.toFixed(1)}). That mixes two things, what you chose to watch and how generously you scored it.</p>`:''}
    ${heat}${moves}</div>`;
}
function rerated(){
  const by={};rates.forEach(r=>{(by[r.id]=by[r.id]||[]).push(r)});
  const out=[];
  Object.entries(by).forEach(([id,l])=>{
    l.sort((a,b)=>a.t<b.t?-1:1);const e=live(id);if(!e||!l.some(r=>r.from!=null))return;
    const first=l[0].from!=null?l[0].from:l[0].to,last=l[l.length-1].to;
    if(first!==last)out.push({e,first,last,d:last-first,t:l[l.length-1].t});
  });
  return out.sort((a,b)=>b.t<a.t?-1:1);
}
function thenNowPanel(){
  const l=rerated();
  if(!l.length)return `<div class="panel" style="margin-top:14px"><h3>Re-rated titles</h3><p class="hint">Nothing yet. When you change a score, the old one is kept, and this panel shows how your opinions moved.</p></div>`;
  const avgd=l.reduce((a,x)=>a+x.d,0)/l.length;
  return `<div class="panel" style="margin-top:14px"><h3>Re-rated titles</h3><p class="hint">${l.length} title${l.length===1?'':'s'} re-rated, on average ${avgd>=0?'up':'down'} ${Math.abs(avgd).toFixed(1)}.</p>
    <ul class="xlist">${l.slice(0,8).map(x=>`<li><div class="xt">${xlink(x.e)}<span class="muted">${dayFmt(x.t)}</span></div><b class="num">${(+x.first).toFixed(1)} → ${(+x.last).toFixed(1)}</b></li>`).join('')}</ul></div>`;
}
function archivePanel(){
  const F=(l,b,h)=>`<div class="fact"><small>${l}</small><b>${b}</b>${h?`<span class="muted" style="font-size:12px;display:block">${h}</span>`:''}</div>`;
  const dated=entries.map(e=>({e,t:tOf(e)})).filter(x=>x.t!=null),f=[];
  if(dated.length){const o=dated.reduce((a,b)=>b.t<a.t?b:a);f.push(F('Oldest entry on record',xlink(o.e),esc(o.e.started||o.e.startedApprox||o.e.finished||o.e.finishedApprox)))}
  const firsts={};dated.forEach(x=>{if(!firsts[x.e.type]||x.t<firsts[x.e.type].t)firsts[x.e.type]=x});
  const fl=Object.values(firsts).sort((a,b)=>a.t-b.t).slice(0,6);
  if(fl.length>1)f.push(F('First of each medium',fl.map(x=>`${esc(x.e.type)}: ${xlink(x.e)}`).join('<br>')));
  const fr={};entries.forEach(e=>{if(e.franchise&&yearOf(e)){const k=normT(e.franchise);(fr[k]=fr[k]||{n:e.franchise,ys:[]}).ys.push(yearOf(e))}});
  const lf=Object.values(fr).filter(x=>x.ys.length>=2).map(x=>({n:x.n,span:Math.max(...x.ys)-Math.min(...x.ys),c:x.ys.length,a:Math.min(...x.ys)})).sort((a,b)=>b.span-a.span||b.c-a.c)[0];
  if(lf&&lf.span>0)f.push(F('Longest-running franchise',esc(lf.n),`${lf.c} titles over ${lf.span} years, from ${lf.a}`));
  const rv=entries.filter(e=>e.repeats>0).sort((a,b)=>b.repeats-a.repeats)[0];
  if(rv)f.push(F('Most revisited',xlink(rv),`${rv.repeats} time${rv.repeats===1?'':'s'} again`));
  const hr=entries.map(e=>({e,h:hoursOf(e,true)})).filter(x=>x.h>0).sort((a,b)=>b.h-a.h)[0];
  if(hr)f.push(F('Most time spent',xlink(hr.e),fmtH(hr.h)));
  const yrs=[...new Set(entries.filter(e=>hasScore(e)&&yearOf(e)).map(yearOf))].sort((a,b)=>b-a).slice(0,12);
  const best=yrs.map(y=>({y,e:entries.filter(e=>hasScore(e)&&yearOf(e)===y).sort(byScore)[0]}));
  return `<div class="facts" style="margin-top:14px">${f.join('')}</div>${best.length?`<div class="panel"><h3>Best of each year</h3><p class="hint">Ties are settled by your ranking.</p><ul class="xlist">${best.map(b=>`<li><span class="xrk">${b.y}</span><div class="xt">${xlink(b.e)}<span class="muted">${esc(b.e.type)}</span></div><b class="num">${(+b.e.score).toFixed(1)}</b></li>`).join('')}</ul></div>`:''}`;
}
function recentSessions(){
  const l=sessions.filter(s=>live(s.e)).sort(byD).slice(0,10);
  if(!l.length)return '';
  return `<div class="panel" style="margin-top:14px"><h3>Recent sessions</h3><ul class="xlist">${l.map(s=>`<li><div class="xt">${xlink(live(s.e))}<span class="muted">${dayFmt(s.d)}${s.note?' · '+esc(s.note):''}</span></div><b class="num">${s.n} ${unitTxt(s.n,s.u)}</b></li>`).join('')}</ul></div>`;
}
function vTaste(){return tasteDNA()+evolution()+thenNowPanel()+archivePanel()+recentSessions()}

/* ---------- wiring ---------- */
function xAfter(){
  if(view==='title')xTitleFill();
  if(view==='rank')rkPaint();
}
function xClick(ev){
  if(x2Click(ev))return true;
  const c=s=>ev.target.closest(s);let x;
  if(x=c('[data-duel]')){rkChoose(x.dataset.duel==='eq'?'eq':x.dataset.duel);return true}
  if(x=c('[data-x-addrel]')){
    const n=xRelNodes[+x.dataset.xAddrel],e=live(detId);if(!n)return true;
    openModal(null,{title:n.title,type:n.type||'Anime',src:n.src||'',srcId:n.src==='anilist'?String(n.id):'',igdb:n.src==='igdb'?String(n.raw||''):'',genres:n.genres||[],franchise:e?e.franchise:''});return true;
  }
  return false;
}
function xAct(k,a){
  if(k.slice(0,2)!=='x-'||k==='x-xlsx'||k==='x-csv'||k==='x-json')return false;  /* the export buttons are handled elsewhere */
  const e=live(detId),id=a.dataset.id;
  switch(k){
    case 'x-edit':openModal(detId);break;
    case 'x-jsave':jSaveForm();break;
    case 'x-jedit':xj={id};render();{const t=$('#jTx');if(t)t.focus()}break;
    case 'x-jcancel':xj={id:''};render();break;
    case 'x-jdel':
      if(a.dataset.sure!=='1'){a.dataset.sure='1';a.textContent='Sure?';break}
      jDel(id).then(()=>{xj={id:''};render()}).catch(()=>toast('Could not delete that note.'));break;
    case 'x-ssave':sessFromForm();break;
    case 'x-squick':if(e&&!demo)xLogSession(e,+a.dataset.n,a.dataset.u,TODAY,'',true);break;
    case 'x-sdel':sessDel(id);render();break;
    case 'x-sedit':xSE=id;render();{const i=$('#seN');if(i)i.focus()}break;
    case 'x-scancel':xSE='';render();break;
    case 'x-sall':xSAll=!xSAll;render();break;
    case 'x-sedsave':sessEditSave(id);break;
    case 'x-tlsort':xTLNew=!xTLNew;render();break;
    case 'x-tlexport':tlExport(e);break;
    case 'x-lkadd':{
      if(!e||demo)break;
      const name=$('#lkY').value.trim(),t=$('#lkT').value,y=entries.find(x=>x.id!==e.id&&x.title===name)||entries.find(x=>x.id!==e.id&&normT(x.title)===normT(name));
      if(!y){toast('Pick a title that is in your library.');break}
      const v=t+'|'+y.id;if((e.links||[]).includes(v)){toast('Already linked.');break}
      e.links=[...(e.links||[]),v];persist(e,true);render();break;
    }
    case 'x-lkdel':if(e){e.links=(e.links||[]).filter(l=>l!==a.dataset.t+'|'+id);persist(e,true);render()}break;
    case 'x-rerate':reRateDlg();break;
    case 'x-rrsave':rrSave();break;
    case 'x-place':rkStart([detId]);goTo('rank');break;
    case 'x-rkgo':{const t=rkTiers().find(x=>x.k===rk.tier);if(t)rkStart(t.list.filter(x=>!rkPlaced(x)).map(x=>x.id));rkPaint();break}
    case 'x-rkall':{const t=rkTiers().find(x=>x.k===rk.tier);if(t)rkStart(t.list.map(x=>x.id));rkPaint();break}
    case 'x-rkone':rkStart([id]);rkPaint();break;
    case 'x-rkundo':rkUndo();break;
    case 'x-rkskip':rk.msg='Skipped.';rkNext();rkPaint();break;
    case 'x-rkstop':rk.queue=[];rk.cur='';rk.msg='Stopped.';rkPaint();break;
    case 'x-qnot':{const q=live(id);if(q){q.postponed=(q.postponed||0)+1;persist(q,true);render();toast('Pushed back. It ranks lower next time.')}break}
    case 'x-dna-copy':{const d=dnaModel();if(d&&navigator.clipboard)navigator.clipboard.writeText(`${d.label}\n${d.text}`).then(()=>toast('Copied.')).catch(()=>toast('Could not copy.'));break}
  }
  return true;
}
function xChange(id,v){
  if(id==='rkTier'){rk.tier=v;rkPaint();return true}
  if(id==='rkScope'){rk.scope=v;rkPaint();return true}
  if(id==='qHours'||id==='qSize'){
    settings.planner=Object.assign({hours:8,size:8},settings.planner||{});settings.planner[id==='qHours'?'hours':'size']=+v;saveSettings();render();return true;
  }
  return false;
}
document.addEventListener('keydown',ev=>{
  if(view!=='rank'||!rk.cur||ev.metaKey||ev.ctrlKey||ev.altKey||isTyping(ev.target)||overlayOpen())return;
  if(ev.key==='ArrowLeft'||ev.key==='1'){ev.preventDefault();rkChoose('a')}
  else if(ev.key==='ArrowRight'||ev.key==='2'){ev.preventDefault();rkChoose('b')}
  else if(ev.key==='z'){ev.preventDefault();rkUndo()}
});
{
  const at=NAV.findIndex(n=>n[0]==='backup'),ins=at<0?NAV.length:at;
  NAV.splice(ins,0,
    ['rank','Ranking','<path d="M8 21V10M16 21V4M12 21v-7M4 21h16"/>'],
    ['queue','Queue','<path d="M4 6h13M4 12h13M4 18h8M19 14l2 2-2 2"/>'],
    ['taste','Taste','<path d="M3 17l5-6 4 4 6-9 3 4"/>']);
  Object.assign(VIEWS,{title:vTitle,rank:vRank,queue:vQueue,taste:vTaste});
  Object.assign(INFO,{
    title:['Title',''],
    rank:['Ranking','Break ties between titles with the same score, one comparison at a time.'],
    queue:['Queue','What to start next, and roughly when.'],
    taste:['Taste','Your profile, how it changed, and the milestones in your history.']});
  const _pa2=palAll;
  palAll=function(){
    const l=_pa2();
    l.splice(4,0,{k:0,label:'Rank tied titles',sub:'Action',hay:'ranking duel compare order tie',run:()=>goTo('rank')},{k:0,label:'What should I start next?',sub:'Action',hay:'queue planner backlog next',run:()=>goTo('queue')});
    return l;
  };
}

/* =====================================================================
   v3 · add-title sheet (search first, then confirm) and Discover preview
   ===================================================================== */
const ADD_GROUPS=[['','All'],['anime','Anime'],['manga','Manga & manhwa'],['novel','Novels'],['game','Games'],['book','Books'],['screen','Movies & TV']];
const GRP_TYPES={anime:['Anime'],manga:['Manga','Manhwa','Manhua'],novel:['Light novel','Web novel'],game:['Game'],book:['Book'],screen:['Movie','TV']};
const SRC_L={anilist:'AniList',mangaupdates:'MangaUpdates',openlibrary:'Open Library',steam:'Steam',igdb:'IGDB',rawg:'RAWG',tmdb:'TMDB'};
const FOLLOW_T=['Anime','Manga','Manhwa','Manhua','Light novel','Web novel','Game'];
const add={step:'search',q:'',grp:'',results:[],view:[],busy:false,err:'',errs:[],hl:0,seq:0,timer:null,sel:null,det:{},hours:'',pre:{},last:'Planned',
  title:'',type:'Other',status:'Planned',score:'',when:'',progress:'',platform:'',why:'',follow:false,opener:null};
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:'';
const grpOf=t=>Object.keys(GRP_TYPES).find(k=>GRP_TYPES[k].includes(t))||'';
const grpTypes=g=>g?GRP_TYPES[g]:null;
function inLibResult(x){
  return entries.find(e=>!demo&&((x.src&&e.src===x.src&&String(e.srcId)===String(x.id))||(x.src==='igdb'&&igOf(e)===String(x.id))||(normT(e.title)===normT(x.title)&&(fits(e.type,x)||e.type===x.type))))||null;
}
function parseWhen(v){
  v=(v||'').trim();if(!v)return {};
  if(/^\d{4}-\d{2}-\d{2}$/.test(v))return ts(v)!=null?{exact:v}:null;
  return approxInterval(v)?{approx:v}:null;
}

/* ---------- open / close ---------- */
function openAdd(pre){
  pre=pre||{};
  Object.assign(add,{step:'search',q:'',grp:'',results:[],view:[],busy:false,err:'',errs:[],hl:0,sel:null,det:{},hours:'',pre,opener:document.activeElement});
  if(pre.title&&(pre.src||pre.srcId||pre.igdb)){
    addSelect({src:pre.src||'',id:pre.src==='igdb'?(pre.igdb||pre.srcId):(pre.srcId||''),title:pre.title,type:pre.type||'Anime',genres:pre.genres||[],cover:pre.cover||'',platform:'',length:'',year:null},false);
  }else if(pre.title){add.q=pre.title}
  $('#addBack').classList.add('open');addPaint();
  {const d=$('#addBack .drawer');if(d)d.scrollTop=0;$('#addBody').scrollTop=0}
  if(add.step==='search'){setTimeout(()=>{const i=$('#addQ');if(i){i.focus({preventScroll:true});i.select()}},40);if(add.q.trim().length>=2)addSearch()}
}
function closeAdd(){
  $('#addBack').classList.remove('open');add.seq++;clearTimeout(add.timer);
  const o=add.opener;if(o&&o.focus&&o.isConnected)try{o.focus()}catch(e){}
}

/* ---------- step 1: search ---------- */
function addPaint(){
  const body=$('#addBody'),foot=$('#addFoot');
  const dr=$('#addBack .drawer');if(dr)dr.classList.toggle('srch',add.step!=='confirm');
  if(add.step==='confirm'){addConfirmPaint();return}
  $('#addT').textContent='Add a title';
  body.innerHTML=`<div class="addtop"><label class="hint" for="addQ">What did you watch, read or play?</label>
  <input class="field" id="addQ" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search anime, manga, novels, games, books…" value="${esc(add.q)}" style="width:100%;font-size:16px">
  <div class="addchips" id="addChips" role="group" aria-label="Filter results by kind"></div></div><div id="addRes" role="listbox" aria-label="Search results" aria-live="polite"></div>`;
  foot.innerHTML=`<button type="button" class="btn ghost" data-x2="list">Add many from a list</button><button type="button" class="btn" data-x2="close">Cancel</button>`;
  addPaintRes();
}
function addVisible(){
  const g=grpTypes(add.grp);
  return (g?add.results.filter(x=>g.includes(x.type)):add.results).slice(0,20);
}
function addPaintRes(){
  const box=$('#addRes'),chips=$('#addChips');if(!box||!chips)return;
  const cnt={};add.results.forEach(x=>{const k=grpOf(x.type);cnt[k]=(cnt[k]||0)+1});
  chips.innerHTML=add.results.length?ADD_GROUPS.map(([k,l])=>`<button type="button" class="chipbtn${add.grp===k?' on':''}" aria-pressed="${add.grp===k}" data-x2="grp" data-g="${k}">${l}${k===''?` ${add.results.length}`:cnt[k]?` ${cnt[k]}`:''}</button>`).join(''):'';
  const q=add.q.trim();
  if(q.length<2){
    const recent=entries.filter(e=>!demo).slice(0,5);
    box.innerHTML=`<p class="hint" style="margin:16px 0 8px">Start typing and pick a match. Everything is filled in for you, and you only choose a status.</p>${recent.length?`<p class="hint" style="margin:14px 0 6px">Recently added</p><ul class="xlist">${recent.map(e=>`<li><div class="xt">${xlink(e)}<span class="muted">${esc(e.type)} · ${esc(e.status)}</span></div></li>`).join('')}</ul>`:''}`;
    return;
  }
  const view=addVisible();add.view=view;
  if(add.hl>=view.length)add.hl=Math.max(0,view.length-1);
  let h='';
  if(add.busy&&!view.length)h='<div class="addskel"><i></i><i></i><i></i></div>';
  else if(add.err)h=`<p class="hint warn" role="alert">${esc(add.err)}</p>`;
  else if(!view.length&&!add.busy)h=`<p class="hint" style="margin:14px 0">${add.results.length?'Nothing of that kind in the results. Try All.':'No matches. Check the spelling, or add it yourself below.'}</p>`;
  h+=view.map((x,i)=>{
    const mine=inLibResult(x);
    return `<button type="button" class="addrow${i===add.hl?' on':''}" role="option" aria-selected="${i===add.hl}" data-addpick="${i}">${x.cover?`<img class="xthumb addthumb" src="${esc(x.cover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:'<span class="xthumb addthumb"></span>'}
      <span class="addtxt"><b>${esc(x.title)}</b><small>${chip(x.type)} ${esc([x.year,x.creator||x.platform,x.length].filter(Boolean).join(' · '))}</small></span>${mine?`<span class="pill">In library</span>`:`<span class="muted addsrc">${esc(SRC_L[x.src]||'')}</span>`}</button>`}).join('');
  if(add.busy&&view.length)h+='<p class="hint">Still searching…</p>';
  if(add.errs.length&&!add.busy)h+=`<p class="hint">${esc(add.errs.map(s=>SRC_L[String(s).toLowerCase().replace(/\s+/g,'')]||s).join(', '))} did not respond, so some results may be missing.</p>`;
  h+=`<button type="button" class="addrow addnew" data-addpick="manual"><span class="xthumb addthumb addplus">+</span><span class="addtxt"><b>Add “${esc(q)}” without a match</b><small>Use this for web novels and anything the databases do not have</small></span></button>`;
  box.innerHTML=h;
  const on=box.querySelector('.addrow.on');if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest'});
}
function addType(){
  const v=$('#addQ').value;add.q=v;clearTimeout(add.timer);add.seq++;
  if(v.trim().length<2){add.results=[];add.err='';add.errs=[];add.busy=false;addPaintRes();return}
  add.busy=true;add.hl=0;addPaintRes();add.timer=setTimeout(addSearch,380);
}
async function addSearch(){
  const q=add.q.trim().replace(/^Example:\s*/i,''),seq=++add.seq;if(q.length<2)return;
  add.busy=true;add.err='';
  try{
    const r=await API('search?q='+encodeURIComponent(q));if(seq!==add.seq)return;
    add.results=(r.results||[]).map((x,i)=>({x,i,s:sim(q,x.title)})).sort((a,b)=>b.s-a.s||a.i-b.i).map(o=>o.x);
    add.errs=r.errors||[];add.hl=0;
  }catch(e){if(seq!==add.seq)return;add.err='The search failed. Check that the server has internet access.';add.results=[]}
  add.busy=false;addPaintRes();
}

/* ---------- step 2: confirm ---------- */
function addSelect(x,paint=true){
  add.sel=x;add.step='confirm';add.det={};add.hours='';
  add.title=x.title;add.type=TYPES.includes(x.type)?x.type:'Other';add.status=(add.last&&Date.now()-(add.lastAt||0)<180000)?add.last:'Planned';add.score='';add.when=TODAY;add.progress='';add.platform=x.platform||'';add.why='';add.follow=false;
  if(add.pre&&add.pre.started){add.status='Finished';const mm=/^(\d{4})-(\d{2})$/.exec(add.pre.started);add.when=mm?`${MONTHS[+mm[2]-1]} ${mm[1]}`:add.pre.started}
  (async()=>{
    try{if(x.src==='steam')add.det=await API('details?src=steam&id='+encodeURIComponent(x.id))}catch(e){}
    try{add.hours=hoursFor(x.title,add.results,x.hours)||x.hours||''}catch(e){}
  })();
  if(paint)addPaint();
}
function addRead(){
  const g=id=>{const el=$(id);return el?el.value:null},v=(k,id)=>{const r=g(id);if(r!==null)add[k]=r};
  v('title','#addTitle');v('type','#addType');v('score','#addScore');v('when','#addWhen');v('progress','#addProg');v('why','#addWhy');v('platform','#addPlat');
  const f=$('#addFollow');if(f)add.follow=f.checked;
}
function addExtra(){
  const s=add.status,x=add.sel||{};
  const when=lbl=>`<div class="f"><label for="addWhen">${lbl}</label><input class="field" id="addWhen" value="${esc(add.when)}" placeholder="Today, or 2022, Summer 2022, 2024-05-17" inputmode="text" style="width:100%"><span class="hint" id="addWhenHint"></span></div>`;
  const prog=`<div class="f"><label for="addProg">Progress</label><input class="field" id="addProg" value="${esc(add.progress)}" placeholder="${esc(x.length||'Ch 12 / 200, 5h')}" style="width:100%"></div>`;
  let h='';
  if(s==='Finished')h=`<div class="f"><label for="addScore">Score (0 to 10)</label><div class="addscore"><input class="field" id="addScore" type="number" min="0" max="10" step="0.1" value="${esc(add.score)}" inputmode="decimal" style="width:96px">${[6,7,8,9,10].map(n=>`<button type="button" class="chipbtn${+add.score===n&&add.score!==''?' on':''}" data-x2="sc" data-n="${n}">${n}</button>`).join('')}</div></div>${when('Finished')}`;
  else if(s==='In progress')h=when('Started')+prog;
  else if(s==='On hold')h=prog;
  else if(s==='DNF')h=when('Dropped')+`<div class="f"><label for="addWhy">Why did you drop it? (optional)</label><input class="field" id="addWhy" value="${esc(add.why)}" style="width:100%"></div>`;
  if(FOLLOW_T.includes(add.type))h+=`<label class="bulk-opt" style="margin-top:6px"><input type="checkbox" id="addFollow" ${add.follow?'checked':''}> Follow for new sequels</label>`;
  return h;
}
function addConfirmPaint(){
  {const dr=$('#addBack .drawer');if(dr)dr.classList.remove('srch')}
  const x=add.sel||{},mine=inLibResult({...x,title:add.title}),body=$('#addBody'),foot=$('#addFoot');
  $('#addT').textContent=x.manual?'Add it yourself':'Add to your library';
  const gen=(x.genres&&x.genres.length?x.genres:add.det.genres||[]).slice(0,5);
  body.innerHTML=`<div class="addhead"><span class="xcov addcov"><div class="cover" style="--h:${hue(add.type)}">${x.cover?`<img src="${esc(x.cover)}" alt="" referrerpolicy="no-referrer">`:`<div class="ph">${esc((add.title[0]||'?').toUpperCase())}</div>`}</div></span>
    <div class="addinfo"><label class="hint" for="addTitle">Title</label><input class="field" id="addTitle" value="${esc(add.title)}" style="width:100%">
    <label class="hint" for="addType" style="margin-top:8px;display:block">Type</label><select class="field" id="addType">${TYPES.map(t=>`<option ${t===add.type?'selected':''}>${esc(t)}</option>`).join('')}</select>
    <p class="hint" style="margin:8px 0 0">${esc([x.manual?'Added by hand':SRC_L[x.src]?'From '+SRC_L[x.src]:'',x.year,x.length].filter(Boolean).join(' · '))}${gen.length?'<br>'+esc(gen.join(', ')):''}</p></div></div>
    ${mine?`<p class="addwarn" role="alert">This looks like <b class="xlink" role="link" tabindex="0" data-x2="open" data-id="${esc(mine.id)}">${esc(mine.title)}</b>, which is already in your library (${esc(mine.status)}).</p>`:''}
    <div class="f" style="margin-top:14px"><span class="hint" id="addStatusLbl">Status</span><div class="seg" role="radiogroup" aria-labelledby="addStatusLbl">${STATUSES.map(s=>`<button type="button" role="radio" aria-checked="${s===add.status}" class="${s===add.status?'on':''}" data-x2="st" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
    <div id="addExtra">${addExtra()}</div><p class="hint warn" id="addNote" role="alert"></p>`;
  foot.innerHTML=`<button type="button" class="btn ghost" data-x2="back">← Back to results</button><div class="tools"><button type="button" class="btn" data-x2="more">More fields</button><button type="button" class="btn primary" data-x2="commit">${mine?'Add anyway':'Add to library'}</button></div>`;
  setTimeout(()=>{const f=$('#addScore')||$('#addWhen');if(f&&add.status==='Finished'&&!add.score)f.focus()},40);
}
function addMsg(t){const m=$('#addNote');if(m)m.textContent=t}
async function addCommit(mode){
  addRead();
  const x=add.sel||{},title=add.title.trim();
  if(!title){addMsg('Give it a title first.');return}
  const sc=add.score.trim();
  if(add.status==='Finished'&&sc!==''&&(isNaN(+sc)||+sc<0||+sc>10)){addMsg('A score is a number from 0 to 10.');return}
  const w=parseWhen(add.when);
  if(w===null){addMsg(`“${add.when}” is not a day or period I can read. Try 2024-05-17, May 2022, Summer 2022 or 2019-2021.`);return}
  const e={title,type:add.type,status:add.status,platform:add.platform||x.platform||'',genres:(x.genres&&x.genres.length?x.genres:add.det.genres)||[],
    progress:(add.progress||'').trim()||x.length||'',ttb:add.type==='Game'&&add.hours?add.hours:'',
    cover:x.cover||'',src:x.src||'',srcId:x.src?String(x.id||''):'',igdb:x.src==='igdb'?String(x.id):'',
    franchise:(add.pre&&add.pre.franchise)||'',follow:!!add.follow,added:nowIso()};
  if(add.status==='Finished'&&sc!=='')e.score=+sc;
  if(add.status==='DNF'&&add.why.trim())e.dropReason=add.why.trim();
  const put=(a,b)=>{if(w.exact)e[a]=w.exact;else if(w.approx)e[b]=w.approx};
  if(add.status==='Finished'||add.status==='DNF')put('finished','finishedApprox');else if(add.status==='In progress')put('started','startedApprox');
  if(mode==='more'){
    closeAdd();
    let cov=e.cover;if(cov&&!cov.startsWith('/covers/')){try{cov=(await API('cover',{method:'POST',body:JSON.stringify({url:cov})})).path}catch(err){}}
    openModal(null,{...e,cover:cov,__full:true});return;
  }
  if(demo){entries=[];demo=false}
  const ne=norm(e);ne.updated=ne.added;entries.unshift(ne);persist(ne);if(ne.follow)followKick();
  add.last=ne.status;add.lastAt=Date.now();closeAdd();render();
  toast(`Added “${ne.title}” as ${ne.status}.`,'Undo',()=>{unpersist(ne.id);entries=entries.filter(y=>y!==ne);render()});
  if(ne.cover&&!ne.cover.startsWith('/covers/')){   /* keep a copy on your server so it still shows if the source goes away */
    API('cover',{method:'POST',body:JSON.stringify({url:ne.cover})}).then(c=>{if(c&&c.path&&entries.includes(ne)){ne.cover=c.path;persist(ne,true);if(view==='library'||view==='overview')render()}}).catch(()=>{});
  }
  if(mode==='open')openTitle(ne.id);
}

/* ---------- wiring for the add sheet ---------- */
{
  const bk=$('#addBack');
  bk.addEventListener('mousedown',ev=>{if(ev.target===bk)bk._md=true});
  bk.addEventListener('click',ev=>{if(ev.target===bk&&bk._md){bk._md=false;closeAdd()}else bk._md=false});
  bk.addEventListener('input',ev=>{
    const t=ev.target;if(t.id==='addQ')addType();
    else if(t.id==='addWhen'){const h=$('#addWhenHint');if(h){const w=parseWhen(t.value);h.className='hint'+(w===null?' warn':'');h.textContent=w===null?'Not a day or period I can read.':''}}
    else if(t.id==='addScore'){add.score=t.value;const c=bk.querySelectorAll('[data-x2="sc"]');c.forEach(b=>b.classList.toggle('on',+b.dataset.n===+t.value&&t.value!==''))}
  });
  bk.addEventListener('change',ev=>{if(ev.target.id==='addType'){addRead();$('#addExtra').innerHTML=addExtra()}});
  bk.addEventListener('keydown',ev=>{
    const t=ev.target;
    if(add.step==='search'&&t.id==='addQ'){
      if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();const n=add.view.length;if(n){add.hl=(add.hl+(ev.key==='ArrowDown'?1:n-1))%n;addPaintRes()}}
      else if(ev.key==='Enter'){ev.preventDefault();if(add.view.length)addPick(add.hl);else if(add.q.trim().length>=2&&!add.busy)addPick('manual')}
    }else if(add.step==='confirm'&&ev.key==='Enter'&&t.tagName==='INPUT'&&t.type!=='checkbox'){ev.preventDefault();addCommit('add')}
    else if(ev.key==='Enter'&&t.matches&&t.matches('[data-x2="open"]')){closeAdd();openTitle(t.dataset.id)}
    else if(ev.key==='Enter'&&t.matches&&t.matches('[data-open]'))closeAdd();
  });
  bk.addEventListener('click',ev=>{
    const c=s=>ev.target.closest(s);let b;
    if(c('[data-open]'))closeAdd();   /* the global handler then opens the title page */
    if(b=c('[data-addpick]')){addPick(b.dataset.addpick);return}
    if(!(b=c('[data-x2]')))return;
    switch(b.dataset.x2){
      case 'close':closeAdd();break;
      case 'grp':add.grp=b.dataset.g;add.hl=0;addPaintRes();break;
      case 'list':closeAdd();goTo('settings');break;
      case 'back':addRead();add.step='search';addPaint();{const i=$('#addQ');if(i)i.focus()}break;
      case 'st':addRead();add.status=b.dataset.s;$('#addBody').querySelectorAll('[data-x2="st"]').forEach(x=>{const on=x.dataset.s===add.status;x.classList.toggle('on',on);x.setAttribute('aria-checked',on)});if(add.status==='Finished'&&!add.when)add.when=TODAY;$('#addExtra').innerHTML=addExtra();break;
      case 'sc':{const el=$('#addScore');if(el){el.value=b.dataset.n;add.score=el.value;bk.querySelectorAll('[data-x2="sc"]').forEach(x=>x.classList.toggle('on',x===b))}break}
      case 'more':addCommit('more');break;
      case 'commit':addCommit('add');break;
      case 'open':closeAdd();openTitle(b.dataset.id);break;
    }
  });
}
async function addPick(i){
  let x;
  if(i==='manual'){x={src:'',id:'',title:add.q.trim().replace(/^Example:\s*/i,''),type:(grpTypes(add.grp)||['Other'])[0],genres:[],cover:'',platform:'',length:'',year:null,manual:true}}
  else x=add.view[+i];
  if(!x)return;
  addSelect(x);
}

/* =====================================================================
   Discover preview: synopsis, facts, why it is here, trailer, screenshots, links
   ===================================================================== */
const det={open:false,c:null,why:'',key:'',src:'',data:null,err:false,seq:0,add:null,opener:null};
function detLoad(){
  const key=det.key,src=det.src,sq=++det.seq;det.err=false;det.data=null;
  if(!/^\d+$/.test(key)){det.err='This title has no id the provider can look up.';return}
  const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),30000);
  API(`discover/detail?src=${src}&id=${encodeURIComponent(key)}`,{signal:ac.signal}).then(d=>{
    if(sq!==det.seq)return;
    if(d&&d.title){detCache[src+key]=d;det.data=d}else det.err=src==='igdb'?'IGDB has no details for this game, or IGDB is not set up on the server.':'AniList has no details for this title.';
    detPaint();
  }).catch(e=>{
    if(sq!==det.seq)return;
    let m=String(e&&e.message||'');let j=null;try{j=JSON.parse(m)}catch(_){}
    const P=src==='igdb'?'IGDB':'AniList';
    det.err=e&&e.name==='AbortError'?'The server took too long to answer.':j&&j.error==='rate'?`AniList is rate limiting the server. Try again in ${j.retry||'a few'} seconds.`:
      j&&j.error==='provider'?(j.why==='not configured'?'IGDB is not set up on the server (IGDB_ID and IGDB_SECRET).':j.status===401||j.status===403?`${P} refused the server's credentials (HTTP ${j.status}). Check the keys in .env and the server log.`:j.status?`${P} answered with an error (HTTP ${j.status}).`:`${P} could not be reached by the server.`):
      'The server could not load the details right now.';
    detPaint();
  }).finally(()=>clearTimeout(tm));
}
const detCache={};
const kindWord=t=>t==='Anime'?'anime':'manga';
function detWhy(c){
  const out=[];
  (c.from||[]).slice(0,4).forEach(f=>out.push(`${f.rel==='PREQUEL'?'Prequel':'Sequel'} to <b>${esc(f.e.title)}</b>, which you finished${hasScore(f.e)?` and rated ${(+f.e.score).toFixed(1)}`:''}.`));
  const b=(c.because||[]).slice().sort((x,y)=>y.score-x.score);
  b.slice(0,5).forEach(e=>out.push(`You rated <b>${esc(e.title)}</b> ${(+e.score).toFixed(1)}.`));
  if(b.length>5)out.push(`And ${b.length-5} more of your titles point here.`);
  if(c.node&&c.node.rating)out.push(`Other AniList users recommend it to fans of those titles (${c.node.rating} votes).`);
  return out;
}
function openDetail(c,why,addFn){
  const n=c.node;if(!n)return;
  const src=n.src==='igdb'?'igdb':'anilist',key=src==='igdb'?String(n.raw||String(n.id).replace(/^g/,'')):String(n.id);
  Object.assign(det,{open:true,c,why:why||detWhy(c),key,src,data:detCache[src+key]||null,err:false,add:addFn||null,opener:document.activeElement});
  $('#detBack').classList.add('open');detPaint();
  det.seq++;$('#detDrawer').scrollTop=0;
  if(!det.data){detLoad();detPaint()}
}
function closeDet(){
  $('#detBack').classList.remove('open');det.open=false;det.seq++;
  const o=det.opener;if(o&&o.focus&&o.isConnected)try{o.focus()}catch(e){}
}
function detPaint(){
  if(!det.open)return;
  const n=det.c.node,d=det.data||{},loading=!det.data&&!det.err;
  $('#detT').textContent=n.title;
  const meta=[n.type,FMT_LABEL[n.format]||'',n.year,n.length,n.status==='NOT_YET_RELEASED'?'not released yet':n.status==='RELEASING'?'releasing':''].filter(Boolean).join(' · ');
  const cov=d.cover||n.cover,syn=d.synopsis||n.synopsis;
  let h='';
  if(safeUrl(d.banner))h+=`<div class="detban"><img src="${esc(d.banner)}" alt="" loading="lazy" referrerpolicy="no-referrer"></div>`;
  h+=`<div class="addhead"><span class="xcov addcov"><div class="cover" style="--h:${hue(n.type)}">${cov?`<img src="${esc(cov)}" alt="" referrerpolicy="no-referrer">`:`<div class="ph">${esc((n.title[0]||'?').toUpperCase())}</div>`}</div></span>
    <div class="addinfo"><div class="xrow">${chip(n.type)}${d.score?`<span class="pill" title="${esc(d.score.label)}">${esc(d.score.label)} ${esc(d.score.value)}${d.score.n?` · ${Number(d.score.n).toLocaleString()}`:''}</span>`:n.score?`<span class="pill">AniList ${n.score}%</span>`:''}</div>
    <p class="hint" style="margin:0">${esc(meta)}</p>${d.native?`<p class="hint" style="margin:4px 0 0">${esc(d.native)}</p>`:''}
    ${(d.genres&&d.genres.length?d.genres:n.genres||[]).length?`<div class="xchips" style="margin-top:8px">${(d.genres&&d.genres.length?d.genres:n.genres).map(g=>`<span class="pill">${esc(g)}</span>`).join('')}</div>`:''}</div></div>`;
  if(det.why&&det.why.length)h+=`<div class="detwhy"><h3>Why it is here</h3><ul>${det.why.map(w=>`<li>${w}</li>`).join('')}</ul></div>`;
  h+=`<h3 class="dets">Synopsis</h3>${syn?`<p class="detsyn${spoilOn()?' spoil':''}"${spoilOn()?spoilAttrs('Synopsis'):''}>${esc(syn)}</p>`:loading?'<div class="addskel"><i></i><i></i></div>':'<p class="hint">No synopsis is available for this title.</p>'}`;
  if(det.err)h+=`<p class="hint warn" role="status">${esc(typeof det.err==='string'?det.err:'More details could not be loaded right now.')} ${src_page(n)?'The links below still work.':''} <button type="button" class="btn sm" data-x2d="retry">Try again</button></p>`;
  if(d.trailer&&safeUrl(d.trailer.url))h+=`<h3 class="dets">Trailer</h3><a class="dettr" href="${esc(d.trailer.url)}" target="_blank" rel="noopener noreferrer">${safeUrl(d.trailer.thumb)?`<img src="${esc(d.trailer.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}<span>Watch the trailer on ${esc(d.trailer.site||'the web')}</span></a>`;
  const shots=(d.screens||[]).filter(safeUrl);
  if(shots.length)h+=`<h3 class="dets">Screenshots</h3><div class="detshots">${shots.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="Screenshot" loading="lazy" referrerpolicy="no-referrer"></a>`).join('')}</div>`;
  if((d.facts||[]).length)h+=`<h3 class="dets">Details</h3><dl class="xkv">${d.facts.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  if((d.tags||[]).length)h+=`<div class="xchips" style="margin-top:8px">${d.tags.map(t=>`<span class="pill">${esc(t)}</span>`).join('')}</div>`;
  const links=(d.links||[]).filter(l=>safeUrl(l.url)),sp=src_page(n);
  if(links.length||sp){
    const L=links.length?links:[{label:SRC_L[n.src]||'Source',url:sp,kind:'info'}];
    h+=`<h3 class="dets">Links</h3><div class="xchips">${L.map(l=>`<a class="btn sm" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${l.kind==='watch'?'Watch on ':''}${esc(l.label)} ↗</a>`).join('')}</div>`;
  }
  $('#detBody').innerHTML=h;
  $('#detFoot').innerHTML=`<button type="button" class="btn ghost" data-x2d="close">Close</button><div class="tools">${det.add?`<button type="button" class="btn ghost" data-x2d="hide">Hide</button><button type="button" class="btn primary" data-x2d="add">+ Planned</button>`:''}</div>`;
}
function src_page(n){return n.src==='anilist'&&/^\d+$/.test(String(n.id))?`https://anilist.co/${kindWord(n.type)}/${n.id}`:''}
{
  const bk=$('#detBack');
  bk.addEventListener('mousedown',ev=>{if(ev.target===bk)bk._md=true});
  bk.addEventListener('click',ev=>{
    if(ev.target===bk&&bk._md){bk._md=false;closeDet();return}bk._md=false;
    const b=ev.target.closest('[data-x2d]');if(!b)return;
    if(b.dataset.x2d==='close')closeDet();
    else if(b.dataset.x2d==='retry'){detLoad();detPaint()}
    else if(b.dataset.x2d==='add'&&det.add){const f=det.add;b.disabled=true;Promise.resolve(f()).then(r=>{if(r===false)b.disabled=false;else b.textContent='Added'})}
    else if(b.dataset.x2d==='hide'){const id=String(det.c.node.id);closeDet();hideAni(id)}
  });
}
function x2Click(ev){
  const c=s=>ev.target.closest(s);let x;
  if(x=c('[data-dinfo]')){const it=disc.items&&disc.items.get(x.dataset.dinfo);if(it)detFromDiscover(it,x.dataset.dinfo);return true}
  const dc=c('.dcard');
  if(dc&&!c('button,a,input,select,textarea')){const b=dc.querySelector('[data-dinfo]');if(b){const it=disc.items&&disc.items.get(b.dataset.dinfo);if(it)detFromDiscover(it,b.dataset.dinfo);return true}}
  if(x=c('[data-x-reldet]')){
    const n=xRelNodes[+x.dataset.xReldet];if(n){
      const e=live(detId),mine=entries.find(y=>normT(y.title)===normT(n.title));
      openDetail({node:n,from:[],because:[]},[`${REL_LABEL[n.relation]||'Related'} to <b>${esc(e?e.title:'this title')}</b>.`],mine?null:()=>{closeDet();openAdd({title:n.title,type:n.type||'Anime',src:n.src||'',srcId:n.src==='anilist'?String(n.id):'',igdb:n.src==='igdb'?String(n.raw||''):'',genres:n.genres||[],franchise:e?e.franchise:''});return false});
    }
    return true;
  }
  return false;
}
function detFromDiscover(it,id){openDetail(it,null,()=>{const btn=document.createElement('button');return addAni(id,btn)})}


/* =====================================================================================================
   Batch 2: saved views, phone gestures, "Coming up" agenda, spoiler-safe mode, tonight picker
   (function declarations stay at the top level of this scope: the file runs in strict mode)
   ===================================================================================================== */

/* ---------- saved smart views (kept in settings.views, so they follow you across devices) ---------- */
const SV_KEYS=['q','type','status','tag','date','rated','age','sort'];
const svList=()=>Array.isArray(settings.views)?settings.views.filter(v=>v&&typeof v.id==='string'&&typeof v.name==='string'&&v.f&&typeof v.f==='object'):[];
const svSnap=()=>{const f={};SV_KEYS.forEach(k=>{const v=F[k];if(v&&!(k==='sort'&&v==='recent'))f[k]=v});return f};
const svDescribe=f=>[f.q&&`“${f.q}”`,f.type,f.status,f.tag&&`list ${f.tag}`,f.date==='none'&&'no date yet',f.rated==='no'&&'unrated',f.age&&`planned ${f.age}+ months`].filter(Boolean).join(' · ');
function savedViewsBar(){
  const l=svList();
  return `<div class="saved-views" role="group" aria-label="Saved views">${l.map(v=>`<span class="svchip"><button type="button" class="btn sm" data-sv-apply="${esc(v.id)}">${esc(v.name)}</button>${demo?'':`<button type="button" class="btn sm ghost" data-sv-del="${esc(v.id)}" aria-label="Delete saved view ${esc(v.name)}">×</button>`}</span>`).join('')}${demo?'':`<button type="button" class="btn sm ghost" data-sv-new>+ Save current filters</button>`}${!l.length&&!demo?'<button type="button" class="btn sm ghost" data-sv-starters>Add starter views</button>':''}</div>`;
}
function svApply(id){
  const v=svList().find(x=>x.id===id);if(!v)return;
  Object.assign(F,{q:'',type:'',status:'',tag:'',date:'',rated:'',age:0,sort:'recent'});
  SV_KEYS.forEach(k=>{if(v.f[k]!=null)F[k]=k==='age'?(+v.f[k]||0):String(v.f[k])});
  if(view!=='library')goTo('library');else render();
}
function svSave(name,f){
  const l=svList();if(l.length>=12){toast('Up to 12 saved views. Delete one first.');return false}
  settings.views=[...l,{id:newId('v'),name:name.slice(0,30),f}];saveSettings();return true;
}
document.addEventListener('click',ev=>{
  const t=ev.target.closest&&ev.target.closest('[data-sv-apply],[data-sv-del],[data-sv-new],[data-sv-starters],[data-sv-save]');if(!t)return;
  if(t.dataset.svApply){svApply(t.dataset.svApply);return}
  if(t.dataset.svDel){const v=svList().find(x=>x.id===t.dataset.svDel);settings.views=svList().filter(x=>x.id!==t.dataset.svDel);saveSettings();render();toast(`Removed “${v?v.name:'view'}”.`);return}
  if('svStarters' in t.dataset){
    [['Finished, unrated',{status:'Finished',rated:'no'}],['Planned for 6+ months',{status:'Planned',age:6,sort:'addedold'}],['Manga in progress',{type:'Manga',status:'In progress'}]].forEach(([n,f])=>svSave(n,f));render();return;
  }
  if('svNew' in t.dataset){
    const f=svSnap();if(!Object.keys(f).length){toast('Set a search or filter first, then save it.');return}
    openDlg('Save this view',`<p class="muted" style="margin:0 0 10px">${esc(svDescribe(f)||'Current sort')}</p><input class="field" id="svName" maxlength="30" placeholder="Name, e.g. Cozy and short" aria-label="View name" style="width:100%"><div class="tools" style="margin-top:12px"><button type="button" class="btn primary" data-sv-save>Save view</button><button type="button" class="btn" data-sv-cancel>Cancel</button></div>`);
    setTimeout(()=>{const i=$('#svName');if(i)i.focus()},50);return;
  }
  if('svSave' in t.dataset){const n=($('#svName')||{value:''}).value.trim();if(!n){toast('Give the view a name.');return}if(svSave(n,svSnap())){closeDlg();render();toast(`Saved “${n}”.`)}}
});
document.addEventListener('click',ev=>{if(ev.target.closest&&ev.target.closest('[data-sv-cancel]'))closeDlg()});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='svName'){ev.preventDefault();const b=$('[data-sv-save]');if(b)b.click()}});
const plannedOver=(e,m)=>e.status==='Planned'&&!!e.added&&(Date.now()-Date.parse(e.added))/864e5>=m*30.44;

/* ---------- phone gestures on library cards: swipe right +1 / Start, swipe left On hold, long-press for a sheet ---------- */
const SW={on:false,id:'',card:null,x:0,y:0,dx:0,mode:'',timer:0,swallow:0,pid:-1,w:160};
function swReset(){
  clearTimeout(SW.timer);
  if(SW.card){SW.card.style.transition='transform .15s';SW.card.style.transform='';SW.card.removeAttribute('data-sw');SW.card.style.removeProperty('--swp');const c=SW.card;setTimeout(()=>{c.style.transition=''},180)}
  SW.on=false;SW.card=null;SW.mode='';SW.pid=-1;
}
const canBumpE=e=>e.status==='In progress'&&/\d+/.test(e.progress||'');
function swLabel(dir,e){
  if(dir>0)return canBumpE(e)?'+1':(e.status==='Planned'||e.status==='On hold')?'Start':'';
  return e.status==='In progress'?'On hold':'';
}
function quickBump(e){
  const prev=e.progress;
  if(bumpProgress(e)){persist(e);const sid=xStep(e);fillLib();toast(`${e.title}: ${e.progress}`,'Undo',()=>{e.progress=prev;persist(e);fillLib();if(sid)sessDel(sid)})}
  else toast('Nothing to increment. Use Finish when you are done.');
}
function quickHold(e){
  const prev=e.status;e.status='On hold';persist(e);fillLib();
  toast(`“${e.title}” is on hold.`,'Undo',()=>{e.status=prev;persist(e);fillLib()});
}
function quickSheet(e){
  const b=(a,l,cls='')=>`<button type="button" class="btn qa ${cls}" data-qa="${a}" data-qid="${esc(e.id)}">${l}</button>`,k=[];
  if(canBumpE(e))k.push(b('bump','+1 progress'));
  if(e.status==='In progress'){k.push(b('session',e.type==='Game'?'Log a 30 min session':`Log a session (1 ${unitTxt(1,unitFor(e.type))})`));k.push(b('finish','Finish…'));k.push(b('hold','Put on hold'))}
  if(e.status==='Planned'||e.status==='On hold'){k.push(b('start','Start'));k.push(b('notnow','Not now'))}
  k.push(b('col','Add to collection…'));
  k.push(b('open','Open details','ghost'));
  openDlg(e.title,`<div class="qa-list">${k.join('')}</div>`);
}
document.addEventListener('click',ev=>{
  const q=ev.target.closest&&ev.target.closest('[data-qa]');if(!q)return;
  const e=live(q.dataset.qid),a=q.dataset.qa;if(!e)return;closeDlg();
  if(a==='bump')quickBump(e);
  else if(a==='hold')quickHold(e);
  else if(a==='start')startIt(e.id);
  else if(a==='finish')finishIt(e.id);
  else if(a==='open')openTitle(e.id);
  else if(a==='col')colPicker([e.id]);
  else if(a==='notnow'){e.postponed=(e.postponed||0)+1;persist(e,true);fillLib();toast('Pushed back. It ranks lower next time.')}
  else if(a==='session'){
    if(e.type==='Game')sessAdd({id:newId('s'),e:e.id,d:TODAY,t:isoNow(),k:'play',n:30,u:'min',note:''});else xStep(e);
    toast('Session logged.');
  }
});
document.addEventListener('pointerdown',ev=>{
  if(ev.pointerType==='mouse'||!ev.isPrimary||selMode||demo||view!=='library'||SW.on)return;
  const c=ev.target.closest&&ev.target.closest('#list .card[data-open]');if(!c||ev.target.closest('button,a,input,select,textarea'))return;
  const e=live(c.dataset.open);if(!e)return;
  Object.assign(SW,{on:true,id:e.id,card:c,x:ev.clientX,y:ev.clientY,dx:0,mode:'',pid:ev.pointerId,w:c.offsetWidth||160});
  clearTimeout(SW.timer);
  SW.timer=setTimeout(()=>{if(SW.on&&!SW.mode){SW.mode='press';SW.swallow=Date.now()+900;const x=live(SW.id);swReset();if(x)quickSheet(x)}},500);
},{passive:true});
document.addEventListener('pointermove',ev=>{
  if(!SW.on||ev.pointerId!==SW.pid)return;
  const dx=ev.clientX-SW.x,dy=ev.clientY-SW.y;
  if(!SW.mode){
    if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.5){SW.mode='swipe';clearTimeout(SW.timer);SW.card.style.transition='none'}
    else if(Math.abs(dy)>10||Math.abs(dx)>10){clearTimeout(SW.timer);if(Math.abs(dy)>=Math.abs(dx))SW.mode='scroll'}
  }
  if(SW.mode!=='swipe')return;
  const e=live(SW.id);if(!e){swReset();return}
  const lab=swLabel(dx>0?1:-1,e),lim=Math.min(110,SW.w*.7);
  SW.dx=dx;
  SW.card.style.transform=`translateX(${Math.max(-lim,Math.min(lim,lab?dx*.8:dx*.2))}px)`;
  SW.card.style.setProperty('--swp',lab?Math.min(1,Math.abs(dx)/Math.max(56,SW.w*.35)).toFixed(2):'0');
  if(lab)SW.card.setAttribute('data-sw',lab);else SW.card.removeAttribute('data-sw');
},{passive:true});
function swEnd(ev,cancel){
  if(!SW.on||ev.pointerId!==SW.pid)return;
  const mode=SW.mode,dx=SW.dx,e=live(SW.id),thr=Math.max(56,SW.w*.35);
  if(mode==='swipe')SW.swallow=Date.now()+500;  /* the finger-up would otherwise count as a tap and open the title */
  swReset();
  if(cancel||mode!=='swipe'||!e||Math.abs(dx)<thr)return;
  const dir=dx>0?1:-1;if(!swLabel(dir,e))return;
  if(dir>0)(canBumpE(e)?quickBump(e):startIt(e.id));else quickHold(e);
}
document.addEventListener('pointerup',ev=>swEnd(ev,false));
document.addEventListener('pointercancel',ev=>swEnd(ev,true));
document.addEventListener('click',ev=>{if(SW.swallow>Date.now()&&!(ev.target.closest&&ev.target.closest('#dlgBack'))){SW.swallow=0;ev.stopPropagation();ev.preventDefault()}},true);  /* never eats a tap inside the sheet */
document.addEventListener('contextmenu',ev=>{if((SW.on||SW.swallow>Date.now())&&ev.target.closest&&ev.target.closest('.card'))ev.preventDefault()});

/* ---------- "Coming up": release dates of followed titles (server: GET /api/upcoming) ---------- */
const up={items:[],loaded:false,err:'',t:0};
async function upLoad(){
  try{const d=await API('upcoming');up.items=Array.isArray(d.items)?d.items:[];up.err=''}catch(e){up.err='Could not load release dates.'}
  up.loaded=true;up.t=Date.now();if(view==='upcoming')fillUpcoming();
}
function upEnter(){if(!up.loaded||Date.now()-up.t>6e4)upLoad()}
function vUpcoming(){return `${demoBanner()}<div id="upBody"><div class="empty">Loading…</div></div>`}
function upCount(days){
  if(days<0)return 'out now';if(days===0)return 'today';if(days===1)return 'tomorrow';
  return days<60?`in ${days} days`:`in ${Math.round(days/30.4)} months`;
}
function upGroups(items,today=TODAY){
  const g=new Map(),add=(key,label,it,sub)=>{if(!g.has(key))g.set(key,{key,label,rows:[]});g.get(key).rows.push({...it,sub})};
  items.forEach(it=>{
    const d=it.d||'';let m;
    if(m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d))add(`${m[1]}-${m[2]}`,`${MONTHS[+m[2]-1]} ${m[1]}`,it,{days:Math.round((utcDay(d)-utcDay(today))/864e5),d});
    else if(m=/^(\d{4})-(\d{2})$/.exec(d))add(`${m[1]}-${m[2]}`,`${MONTHS[+m[2]-1]} ${m[1]}`,it,{note:'day not announced',d:d+'-99'});
    else if(m=/^(\d{4})$/.exec(d))add(`${m[1]}-99`,`Sometime in ${m[1]}`,it,{note:'month not announced',d:d+'-99-99'});
    else add('9999','No date announced yet',it,{note:'',d:'9999'});
  });
  return [...g.values()].sort((a,b)=>a.key<b.key?-1:1).map(x=>({...x,rows:x.rows.sort((a,b)=>a.sub.d<b.sub.d?-1:a.sub.d>b.sub.d?1:a.t.localeCompare(b.t))}));
}
function fillUpcoming(){
  const box=$('#upBody');if(!box)return;
  const feed=`<div class="panel" style="margin-bottom:14px"><h3>Calendar feed</h3><p class="hint">Subscribe your phone's calendar to exact release days. Only days that are announced become events. The phone must be connected to Tailscale to refresh it.</p><div class="tools"><a class="btn" href="webcal://${esc(location.host)}/follow.ics">Subscribe</a><code class="feedurl">${esc(location.origin)}/follow.ics</code></div></div>`;
  if(up.err&&!up.items.length){box.innerHTML=`<div class="empty"><b>${esc(up.err)}</b>Try again in a moment.</div>${feed}`;return}
  const gs=upGroups(up.items);
  box.innerHTML=(gs.length?gs.map(g=>`<div class="panel" style="margin-bottom:14px"><h3>${esc(g.label)} <small>${g.rows.length}</small></h3>${g.rows.map(r=>`<div class="rank" data-open="${esc(r.entry)}" style="cursor:pointer" tabindex="0" role="link"><div><b>${esc(r.t)}</b><span class="muted" style="font-size:12px">follows ${esc(r.from||'a followed title')}${r.sub.d&&r.sub.days!=null?' · '+esc(fmtD(r.sub.d)):''}${r.sub.note?' · '+r.sub.note:''}</span></div><span class="num">${r.sub.days!=null?upCount(r.sub.days):''}</span></div>`).join('')}</div>`).join('')
    :`<div class="empty"><b>Nothing coming up</b>Open a title and tick “Follow for new sequels”. Announced release dates then show up here.</div>`)+feed;
}
{
  const at=NAV.findIndex(n=>n[0]==='discover')+1;
  NAV.splice(at||NAV.length,0,['upcoming','Coming up','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>']);
  Object.assign(VIEWS,{upcoming:vUpcoming});
  Object.assign(INFO,{upcoming:['Coming up','Release dates for the titles you follow.']});
}

/* ---------- spoiler-safe mode: blur hidden text until the title is Finished (tap to show) ---------- */
const spoilOn=()=>!!settings.spoilerSafe;
const spoilAttrs=what=>` role="button" tabindex="0" data-spoil aria-label="${what} hidden. Press to show."`;
function spoilNote(j,e){
  const hide=spoilOn()&&e.status!=='Finished'&&(j.ph==='after'||j.ph==='revisit');
  return hide?`<p class="spoil"${spoilAttrs('Note')}>${esc(j.x)}</p>`:`<p>${esc(j.x)}</p>`;
}
function unspoil(el){el.classList.remove('spoil');['role','tabindex','data-spoil','aria-label'].forEach(a=>el.removeAttribute(a))}
document.addEventListener('click',ev=>{const s=ev.target.closest&&ev.target.closest('[data-spoil]');if(s){ev.stopPropagation();unspoil(s)}},true);
document.addEventListener('keydown',ev=>{if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches&&ev.target.matches('[data-spoil]')){ev.preventDefault();unspoil(ev.target)}});
document.addEventListener('change',ev=>{if(ev.target.id==='spoilOn'){settings.spoilerSafe=ev.target.checked;saveSettings();toast(settings.spoilerSafe?'Spoiler-safe mode is on.':'Spoiler-safe mode is off.')}});


/* =====================================================================================================
   Batch 3: session editing, complete session list, experience timeline
   ===================================================================================================== */
let xSE='',xSAll=false,xTLNew=false;
function sessEditRow(s){
  const us=[...new Set([s.u,...Object.keys(UNIT_L).filter(x=>x!=='step')])];
  return `<div class="xnote"><div class="xrow" style="flex-wrap:wrap;gap:8px">
    <input class="field" id="seN" type="number" min="0" step="any" value="${esc(s.n)}" style="width:90px" aria-label="Amount">
    <select class="field" id="seU" aria-label="Unit">${us.map(x=>`<option value="${x}" ${x===s.u?'selected':''}>${UNIT_L[x]}</option>`).join('')}</select>
    <input class="field" id="seD" type="text" inputmode="numeric" value="${esc(s.d)}" style="width:120px" aria-label="Date (YYYY-MM-DD)">
    <input class="field" id="seT" type="text" value="${esc(s.note||'')}" placeholder="Note (optional)" style="flex:1;min-width:140px" aria-label="Note">
    <button type="button" class="btn sm primary" data-act="x-sedsave" data-id="${esc(s.id)}">Save</button><button type="button" class="btn sm ghost" data-act="x-scancel">Cancel</button></div>
    <p class="hint" style="margin:6px 0 0">Editing a session does not change the title's progress.</p></div>`;
}
function sessEditSave(id){
  const s=sessions.find(x=>x.id===id);if(!s||demo)return;
  const n=parseFloat($('#seN').value),u=$('#seU').value,d=($('#seD').value||'').trim(),note=$('#seT').value.trim();
  if(!(n>0)){toast('Enter an amount greater than zero.');return}
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d);if(!m||!realDay(+m[1],+m[2],+m[3])){toast('Use a real date, YYYY-MM-DD.');return}
  const old={...s},row={...s,n,u,d,note};
  Object.assign(s,row);xSE='';render();
  logPost('sessions',row).then(r=>{if(r&&r.item)Object.assign(s,r.item)}).catch(()=>{Object.assign(s,old);toast('Could not save that change.');if(view==='title')render()});
}

/* One chronological record per title: what you logged (solid) and what the entry's own dates say (hollow). */
function tlEvents(e){
  const out=[],day=t=>isoDate(new Date(t)),VERB={play:'Played',watch:'Watched',read:'Read'};
  const mine=hist.filter(h=>h&&h.id===e.id&&typeof h.t==='string'&&h.to);
  mine.forEach(h=>out.push({d:day(h.t),t:h.t,r:h.from?(h.to==='In progress'?1:4):0,title:h.from?`${h.from} → ${h.to}`:`Added to the library as ${h.to}`}));
  if(e.added&&!mine.some(h=>!h.from))out.push({d:day(e.added),t:e.added,r:0,title:'Added to the library'});
  rates.filter(r=>r.id===e.id&&typeof r.t==='string').forEach(r=>out.push({d:day(r.t),t:r.t,r:5,title:r.from==null?`Rated ${(+r.to).toFixed(1)}`:`Rating ${(+r.from).toFixed(1)} → ${(+r.to).toFixed(1)}`}));
  const perDay=new Map();
  sOf(e.id).forEach(s=>{if(!perDay.has(s.d))perDay.set(s.d,[]);perDay.get(s.d).push(s)});
  perDay.forEach((list,d)=>{
    const tot={};list.forEach(s=>{tot[s.u]=(tot[s.u]||0)+(+s.n||0)});
    const amt=Object.entries(tot).map(([u,n])=>`${fmtN(+n.toFixed(1))} ${unitTxt(n,u)}`).join(' + '),verb=VERB[kindFor(e.type)]||'Logged';
    out.push({d,t:list.map(s=>s.t||'').sort().pop()||d,r:2,title:list.length>1?`${verb} ${amt} (${list.length} sessions)`:`${verb} ${amt}`,html:list.length===1&&list[0].note?`<p>${esc(list[0].note)}</p>`:''});
  });
  jOf(e.id).forEach(j=>{
    const hide=spoilOn()&&e.status!=='Finished'&&(j.ph==='after'||j.ph==='revisit'),tx=j.x.length>220?j.x.slice(0,220)+'…':j.x;
    out.push({d:j.d,t:j.t||j.d,r:3,title:`${PH[j.ph]||'Journal'} note`,html:`<p${hide?` class="spoil"${spoilAttrs('Note')}`:''}>${esc(tx)}</p>`});
  });
  const dayOf=p=>new Date(p.time).toISOString().slice(0,10);
  const a=datePoint(e.started,e.startedApprox),b=isDone(e)&&(e.finished||e.finishedApprox)?datePoint(e.finished,e.finishedApprox):null;
  if(a&&!mine.some(h=>h.to==='In progress'&&day(h.t)===dayOf(a)))out.push({d:dayOf(a),t:'',r:1,est:true,approx:a.estimated?e.startedApprox:'',title:'Started'});
  if(b&&!mine.some(h=>(h.to==='Finished'||h.to==='DNF')&&day(h.t)===dayOf(b)))out.push({d:dayOf(b),t:'',r:6,est:true,approx:b.estimated?e.finishedApprox:'',title:e.status==='DNF'?'Dropped':'Finished'});
  return out.filter(x=>/^\d{4}-\d{2}-\d{2}/.test(x.d)).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:x.r-y.r||(x.t<y.t?-1:x.t>y.t?1:0));
}
function tTimeline(e){
  const ev=tlEvents(e);if(ev.length<2)return '';
  const rows=(xTLNew?[...ev].reverse():ev).map(x=>`<li class="tl${x.est?' tl-est':''}"><span class="tl-d">${x.approx?esc(x.approx):dayFmt(x.d)}</span><span class="tl-dot" aria-hidden="true"></span><div class="tl-b"><b>${esc(x.title)}${x.est?' <span class="muted">(from the entry’s dates)</span>':''}</b>${x.html||''}</div></li>`).join('');
  return `<div class="panel" style="margin-top:14px"><h3>Timeline <small>${ev.length} events</small></h3>
    <div class="tools" style="margin-bottom:8px"><button type="button" class="btn sm ghost" data-act="x-tlsort">${xTLNew?'Show oldest first':'Show newest first'}</button><button type="button" class="btn sm ghost" data-act="x-tlexport">Export history</button></div>
    <ol class="tlist">${rows}</ol>
    <p class="hint">Solid dots are things you logged. Hollow dots come from the entry’s own start and finish dates, which can be approximate. Sessions on the same day are combined.</p></div>`;
}
function tlExport(e){
  if(!e)return;
  save(`${(e.title||'title').replace(/[^\w\-]+/g,'_').slice(0,50)}-history.json`,JSON.stringify({exported:new Date().toISOString(),entry:e,sessions:sOf(e.id),journal:jOf(e.id),ratings:rates.filter(r=>r.id===e.id),statusHistory:hist.filter(h=>h&&h.id===e.id)},null,2));
}


/* =====================================================================================================
   Import from MyAnimeList (.xml / .xml.gz) and Playnite (Library Exporter Advanced CSV)
   Nothing is saved until "Apply" on the preview page. By default only empty fields are filled.
   ===================================================================================================== */
const imp={files:[],rows:[],nodes:{anime:{},manga:{}},lookup:'idle',lookMsg:'',stop:false,opts:{mode:'fill',played:'On hold',notPlayed:false,time:true},filter:'all',plan:[],checked:new Set(),limit:300,notes:[],busy:false};

/* ---- readers ---- */
function csvRows(text){
  const out=[];let row=[],f='',q=false;text=text.replace(/^\uFEFF/,'');
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;
    else if(c===','){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0]!=='')out.push(row);row=[]}
    else f+=c;
  }
  if(f!==''||row.length){row.push(f);if(row.length>1||row[0]!=='')out.push(row)}
  return out;
}
async function impText(file){
  const buf=await file.arrayBuffer(),b=new Uint8Array(buf);
  if(b[0]===0x1f&&b[1]===0x8b){
    if(typeof DecompressionStream==='undefined')throw Error('This browser cannot open .gz files. Unzip the file first.');
    return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  return new TextDecoder('utf-8').decode(buf).replace(/^\uFEFF/,'');
}
const impDate=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m&&v!=='0000-00-00'&&realDay(+m[1],+m[2],+m[3])?v:''};
const MAL_ST={'completed':'Finished','plan to watch':'Planned','plan to read':'Planned','dropped':'DNF','watching':'In progress','reading':'In progress','on-hold':'On hold','on hold':'On hold','1':'In progress','2':'Finished','3':'On hold','4':'DNF','6':'Planned'};
function parseMal(text){
  const doc=new DOMParser().parseFromString(text,'text/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('That XML file could not be read.');
  const root=doc.documentElement;if(!root||root.nodeName!=='myanimelist')throw Error('Not a MyAnimeList export.');
  const g=(el,t)=>{const n=el.getElementsByTagName(t)[0];return n?(n.textContent||'').trim():''},num=v=>{const n=parseFloat(v);return isNaN(n)?0:n};
  const rows=[];
  [...root.children].forEach(el=>{
    const kind=el.nodeName==='anime'?'anime':el.nodeName==='manga'?'manga':null;if(!kind)return;
    const a=kind==='anime';
    const sc=num(g(el,'my_score'));
    rows.push({src:'mal',kind,malId:g(el,a?'series_animedb_id':'manga_mangadb_id'),title:g(el,a?'series_title':'manga_title'),mtype:a?g(el,'series_type'):'',
      total:num(g(el,a?'series_episodes':'manga_chapters')),done:num(g(el,a?'my_watched_episodes':'my_read_chapters')),
      started:impDate(g(el,'my_start_date')),finished:impDate(g(el,'my_finish_date')),score:sc>0?sc:null,
      status:MAL_ST[g(el,'my_status').toLowerCase()]||'',rawStatus:g(el,'my_status'),comments:g(el,'my_comments'),
      tags:g(el,'my_tags').split(',').map(x=>x.trim()).filter(Boolean),times:Math.max(0,Math.floor(num(g(el,a?'my_times_watched':'my_times_read')))),
      rewatching:num(g(el,a?'my_rewatching':'my_rereading'))>0});
  });
  return rows.filter(r=>r.title&&/^\d+$/.test(r.malId));
}
const PN_ST={'completed':'Finished','beaten':'Finished','abandoned':'DNF','plan to play':'Planned','playing':'In progress','on hold':'On hold'};
const PN_GENRE={'Role-playing (RPG)':'RPG'};
function parsePlaynite(text){
  const t=csvRows(text),h=t[0]||[],ix=k=>h.indexOf(k);
  if(ix('Name')<0||ix('Completion Status')<0)throw Error('Not a Playnite export (Name and Completion Status columns are missing).');
  const get=(r,k)=>(ix(k)>=0?(r[ix(k)]||''):'').trim(),by=new Map();let dups=0;
  const RANK={Finished:5,'In progress':4,'On hold':3,DNF:2,Planned:1,'':0,'Not Played':0};
  t.slice(1).forEach(r=>{
    const title=get(r,'Name');if(!title)return;
    const raw=get(r,'Completion Status'),secs=parseInt(get(r,'Time Played'),10)||0,s100=parseFloat(get(r,'User Score'));
    const row={src:'playnite',kind:'game',title,rawStatus:raw,status:PN_ST[raw.toLowerCase()]||(raw==='Played'?'Played':raw==='Not Played'?'Not Played':''),
      secs,score:s100>0?Math.round(s100)/10:null,series:get(r,'Series'),source:get(r,'Sources'),
      genres:get(r,'Genres').split(',').map(x=>x.trim()).filter(Boolean).map(x=>PN_GENRE[x]||x),tags:get(r,'Tags').split(',').map(x=>x.trim()).filter(Boolean),notes:get(r,'Notes')};
    const k=normT(title),old=by.get(k);
    if(!old){by.set(k,row);return}
    dups++;  /* the same game owned on two stores: keep the furthest status, add the playtime */
    if((RANK[row.status]||0)>(RANK[old.status]||0)){old.status=row.status;old.rawStatus=row.rawStatus}
    old.secs+=row.secs;if(row.score!=null&&old.score==null)old.score=row.score;if(!old.series)old.series=row.series;if(!old.source)old.source=row.source;
  });
  return {rows:[...by.values()],dups};
}

/* ---- Letterboxd and Goodreads (CSV exports) ---- */
function csvTable(text){
  const t=csvRows(text),h=(t[0]||[]).map(x=>x.trim().toLowerCase());
  return {rows:t.slice(1),has:k=>h.indexOf(k.toLowerCase())>=0,get:(r,k)=>{const i=h.indexOf(k.toLowerCase());return i>=0?(r[i]||'').trim():''}};
}
const lbScore=v=>{const n=parseFloat(v);return n>0&&n<=5?Math.round(n*20)/10:null};   /* half stars, 0.5 to 5, become 1 to 10 */
function parseLetterboxd(text,fname){
  const T=csvTable(text);
  if(!T.has('name')||!T.has('letterboxd uri'))throw Error('Not a Letterboxd export (the Name and Letterboxd URI columns are missing).');
  const kind=/watchlist/i.test(fname||'')?'watchlist':T.has('watched date')?'diary':T.has('rating')?'ratings':'watched';
  const rows=[];
  T.rows.forEach(r=>{
    const title=T.get(r,'Name');if(!title)return;
    rows.push({title,year:parseInt(T.get(r,'Year'),10)||0,score:lbScore(T.get(r,'Rating')),watched:impDate(T.get(r,'Watched Date')),
      tags:T.get(r,'Tags').split(',').map(x=>x.trim()).filter(Boolean)});
  });
  return {kind,rows};
}
/* One film appears in several of the files (watched, ratings, diary, watchlist): put them together, keyed by name and year. */
function mergeLetterboxd(parts){
  const by=new Map();
  parts.forEach(p=>p.rows.forEach(r=>{
    const k=normT(r.title)+'|'+r.year;let x=by.get(k);
    if(!x){x={src:'letterboxd',kind:'movie',title:r.title,year:r.year,watched:false,listed:false,rated:null,logged:null,loggedOn:'',finished:'',views:0,tags:[]};by.set(k,x)}
    if(p.kind==='watchlist'){x.listed=true;return}
    x.watched=true;
    if(p.kind==='ratings'&&r.score!=null)x.rated=r.score;                       /* the current rating */
    if(p.kind==='diary'){
      x.views++;if(r.watched>x.finished)x.finished=r.watched;
      if(r.score!=null&&r.watched>=x.loggedOn){x.logged=r.score;x.loggedOn=r.watched}   /* the newest rating in the diary, used when there is no ratings file */
      x.tags=[...new Set([...x.tags,...r.tags])];
    }
  }));
  return [...by.values()].map(x=>({src:'letterboxd',kind:'movie',title:x.title,year:x.year,rawStatus:x.watched?'watched':'watchlist',status:x.watched?'Finished':x.listed?'Planned':'',
    score:x.rated!=null?x.rated:x.logged,finished:x.finished,repeats:Math.max(0,x.views-1),tags:x.tags}));
}
const GR_ST={'read':'Finished','currently-reading':'In progress','to-read':'Planned','dnf':'DNF','did-not-finish':'DNF','abandoned':'DNF','dropped':'DNF','on-hold':'On hold','paused':'On hold'};
const grDate=v=>{const m=/^(\d{4})[\/-](\d{2})[\/-](\d{2})$/.exec((v||'').trim());return m&&realDay(+m[1],+m[2],+m[3])?`${m[1]}-${m[2]}-${m[3]}`:''};
const grText=v=>String(v||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#0?39;|&apos;/g,"'").replace(/&amp;/g,'&').trim();
function parseGoodreads(text){
  const T=csvTable(text);
  if(!T.has('title')||!T.has('exclusive shelf'))throw Error('Not a Goodreads export (the Title and Exclusive Shelf columns are missing).');
  const rows=[],plain=['read','to-read','currently-reading'];
  T.rows.forEach(r=>{
    let title=T.get(r,'Title'),series='';if(!title)return;
    const m=/^(.*?)\s*\(([^()]+?),\s*#\s*[\d.]+(?:\s*-\s*[\d.]+)?\)\s*$/.exec(title);   /* "Dune (Dune Chronicles, #1)" is the book Dune in the series Dune Chronicles */
    if(m&&m[1].trim()){title=m[1].trim();series=m[2].trim()}
    const raw=T.get(r,'Exclusive Shelf').toLowerCase(),stars=parseInt(T.get(r,'My Rating'),10)||0,author=T.get(r,'Author'),review=grText(T.get(r,'My Review'));
    rows.push({src:'goodreads',kind:'book',title,series,rawStatus:raw,status:GR_ST[raw]||'',score:stars>0&&stars<=5?stars*2:null,pages:parseInt(T.get(r,'Number of Pages'),10)||0,
      finished:grDate(T.get(r,'Date Read')),tags:T.get(r,'Bookshelves').split(',').map(x=>x.trim()).filter(x=>x&&!plain.includes(x.toLowerCase())),
      notes:[author&&`by ${author}`,review].filter(Boolean).join('\n\n'),times:Math.max(0,(parseInt(T.get(r,'Read Count'),10)||0)-1)});
  });
  return rows;
}
function impFilmWant(r){return {want:{status:r.status,score:r.score,progress:'',finished:r.status==='Finished'?r.finished:'',repeats:r.repeats||0,tags:r.tags},notes:[]}}
function impBookWant(r){
  const done=r.status==='Finished'||r.status==='DNF';
  return {want:{status:r.status,score:r.score,progress:(r.status==='Finished'||r.status==='Planned')&&r.pages>0?`${r.pages} pages`:'',finished:done?r.finished:'',franchise:r.series,repeats:r.times||0,notes:r.notes,tags:r.tags},notes:[]};
}
const hoursTxt=s=>{const h=s/3600;return `${Math.round(h*10)/10}h`};
const PN_OUTLIER_H=500;

/* ---- matching and planning (pure: no DOM, no network) ---- */
const impClass=e=>e.type==='Anime'?'anime':MANGAISH.includes(e.type)?'manga':e.type==='Game'?'game':e.type==='Movie'?'movie':e.type==='Book'?'book':'';
function impIndex(list){
  const byId=new Map(),byT=new Map();
  list.forEach(e=>{
    const c=impClass(e);if(!c)return;
    if(e.src==='anilist'&&e.srcId)byId.set(c+':'+e.srcId,e);
    const k=c+':'+normT(e.title);if(!byT.has(k))byT.set(k,[]);byT.get(k).push(e);
  });
  return {byId,byT,list};
}
function impMalNode(r,nodes){return (nodes[r.kind]||{})[r.malId]||null}
function impMalWant(r,node,o){
  const unit=r.kind==='anime'?'eps':'ch';
  let len=node&&node.length?node.length:(r.total>0?`${r.total} ${unit}`:'');
  let tot=r.total;if(!tot&&node&&node.length){const m=new RegExp('^(\\d+) '+unit+'$').exec(node.length);if(m)tot=+m[1]}
  let prog='';
  if(r.status==='Finished')prog=len||(r.done>0?`${r.done} ${unit}`:'');
  else if(r.status==='Planned')prog=len;
  else prog=r.done>0?(tot>0?`${r.done} / ${tot} ${unit}`:`${r.done} ${unit}`):len;
  const want={status:r.status,score:r.score,progress:prog,finished:r.status==='Finished'||r.status==='DNF'?r.finished:'',started:r.started,repeats:r.times||0,notes:r.comments||'',tags:r.tags};
  const notes=[];
  if(r.kind==='anime'&&r.status==='Finished'&&r.total>0&&r.done>0&&r.done<r.total)notes.push(`MAL says completed but only ${r.done} of ${r.total} watched`);
  if(r.status==='Planned'&&r.total>0&&r.done>=r.total)notes.push(`MAL lists it as planned but ${r.done} of ${r.total} watched`);
  if(r.kind==='manga'&&r.status==='Finished'&&r.total>0&&r.done>0&&r.done<r.total)notes.push(`MAL says completed but only ${r.done} of ${r.total} chapters read`);
  return {want,notes};
}
function impPnWant(r,o){
  let st=r.status;
  if(st==='Played')st=o.played;else if(st==='Not Played')st=o.notPlayed?'Planned':'';
  const notes=[];let prog='';
  if(o.time&&r.secs>=300){
    if(r.secs/3600>PN_OUTLIER_H)notes.push(`playtime ${hoursTxt(r.secs)} looks wrong, not imported`);else prog=hoursTxt(r.secs);
  }
  const genres=r.genres.filter(x=>x!=='Indie').length?r.genres.filter(x=>x!=='Indie'):r.genres;
  return {st,want:{status:st,score:r.score,progress:prog,franchise:r.series,platform:r.source||'PC',genres:genres.slice(0,4),notes:'',tags:r.tags},notes};
}
const FIELD_LABEL={status:'status',score:'score',progress:'progress',finished:'finished',started:'started',repeats:'rewatches',notes:'notes',tags:'tags',franchise:'franchise',platform:'platform',genres:'genres'};
const emptyV=v=>v===''||v==null||(Array.isArray(v)&&!v.length)||v===0;
const sameV=(a,b)=>Array.isArray(a)||Array.isArray(b)?JSON.stringify(a||[])===JSON.stringify(b||[]):(typeof a==='number'||typeof b==='number'?+a===+b:String(a??'')===String(b??''));
function impDiff(old,want,mode){
  const changes=[],kept=[];
  const statusMoves=want.status&&want.status!==old.status&&(mode==='over'||old.status==='Planned');
  for(const k of ['status','score','progress','started','finished','repeats','franchise','platform','genres','notes','tags']){
    const w=want[k];if(emptyV(w)&&!(k==='score'&&false))continue;
    const cur=old[k];if(sameV(cur,w))continue;
    let apply;
    if(mode==='over')apply=true;
    else if(k==='status')apply=old.status==='Planned';
    else if(k==='progress')apply=emptyV(cur)||(statusMoves&&old.status==='Planned');
    else if(k==='tags'){apply=true}   /* tags are merged below, never replaced */
    else apply=emptyV(cur);
    (apply?changes:kept).push({k,from:cur,to:w});
  }
  return {changes,kept};
}
function impApplyDiff(e,changes){
  changes.forEach(c=>{
    if(c.k==='tags')e.tags=normTags([...(e.tags||[]),...c.to]);
    else if(c.k==='score')e.score=Math.min(10,Math.max(0,+c.to));
    else e[c.k]=c.to;
  });
}
function impBuild(rows,nodes,list,o){
  const ix=impIndex(list),plan=[],used=new Set();
  rows.forEach((r,i)=>{
    const item={i,row:r,kind:r.kind,title:r.title,type:'',target:null,maybe:null,action:'new',changes:[],kept:[],notes:[],want:null,node:null};
    let want;
    if(r.src==='mal'){
      const node=impMalNode(r,nodes);item.node=node;
      if(!r.status){item.action='skip';item.notes.push(`unknown MAL status “${r.rawStatus}”`);plan.push(item);return}
      const w=impMalWant(r,node,o);want=w.want;item.notes.push(...w.notes);
      item.type=node?node.type:(r.kind==='anime'?'Anime':'Manga');item.title=node?node.title:r.title;
      let hit=node?ix.byId.get(r.kind+':'+node.id):null,how=hit?'AniList id':'';
      if(!hit){
        const names=[r.title,...(node?[node.title,node.romaji,node.english,...(node.synonyms||[])]:[])].filter(Boolean).map(normT).filter(Boolean);
        const c=[...new Set(names.flatMap(n=>ix.byT.get(r.kind+':'+n)||[]))];
        if(c.length===1){hit=c[0];how='same title'}else if(c.length>1){item.action='skip';item.notes.push(`matches ${c.length} titles in your library, skipped`);plan.push(item);return}
      }
      if(hit){if(used.has(hit.id)){item.action='skip';item.notes.push(`same library title as an earlier row (${hit.title})`);plan.push(item);return}item.target=hit;item.how=how}
    }else if(r.src==='letterboxd'||r.src==='goodreads'){
      const film=r.src==='letterboxd',w=film?impFilmWant(r):impBookWant(r);want=w.want;item.notes.push(...w.notes);item.type=film?'Movie':'Book';
      if(!r.status){item.action='skip';item.notes.push(`unknown shelf “${r.rawStatus}”`);plan.push(item);return}
      const nk=normT(r.title),exact=nk?(ix.byT.get((film?'movie:':'book:')+nk)||[]):[];
      if(exact.length===1){
        if(used.has(exact[0].id)){item.action='skip';item.notes.push(`same library title as an earlier row (${exact[0].title})`);plan.push(item);return}
        item.target=exact[0];item.how='same title';
      }else if(exact.length>1){item.action='skip';item.notes.push(`matches ${exact.length} titles in your library, skipped`);plan.push(item);return}
      else{
        const near=nk.length>=6?list.filter(e=>e.type===item.type&&(()=>{const t=normT(e.title);return t.length>=6&&(t.includes(nk)||nk.includes(t))})()):[];
        if(near.length===1)item.maybe=near[0];
      }
    }else{
      const w=impPnWant(r,o);want=w.want;item.notes.push(...w.notes);item.type='Game';
      if(!w.st){item.action='skip';item.notes.push(r.status==='Not Played'?'not played (owned only)':`unknown status “${r.rawStatus}”`);plan.push(item);return}
      const nk=normT(r.title),exact=nk?(ix.byT.get('game:'+nk)||[]):[];
      if(exact.length===1){item.target=exact[0];item.how='same title'}
      else if(exact.length>1){item.action='skip';item.notes.push(`matches ${exact.length} titles in your library, skipped`);plan.push(item);return}
      else{
        const k=normT(r.title);
        const near=k.length>=6?list.filter(e=>e.type==='Game'&&(()=>{const t=normT(e.title);return t.length>=6&&(t.includes(k)||k.includes(t))})()):[];
        if(near.length===1)item.maybe=near[0];
      }
    }
    item.want=want;
    if(item.target){
      used.add(item.target.id);
      const d=impDiff(item.target,want,o.mode);item.changes=d.changes;item.kept=d.kept;
      item.action=d.changes.length?'update':(d.kept.length?'kept':'same');
    }else if(item.maybe){
      const d=impDiff(item.maybe,want,o.mode);item.changes=d.changes;item.kept=d.kept;item.action='maybe';
    }else item.action='new';
    plan.push(item);
  });
  return plan;
}
const impDefaultChecked=p=>p.action==='new'||p.action==='update';
function impEntryFrom(p){
  const r=p.row,w=p.want;
  if(r.src==='mal'){
    const n=p.node;
    return norm({title:p.title,type:p.type,status:w.status,score:w.score==null?'':w.score,progress:w.progress,started:w.started,finished:w.finished,repeats:w.repeats,notes:w.notes,tags:w.tags,
      genres:n?n.genres:[],src:n?'anilist':'',srcId:n?n.id:'',cover:''});
  }
  if(r.src==='letterboxd'||r.src==='goodreads')return norm({title:p.title,type:p.type,status:w.status,score:w.score==null?'':w.score,progress:w.progress||'',finished:w.finished||'',repeats:w.repeats||0,franchise:w.franchise||'',notes:w.notes||'',tags:w.tags||[]});
  return norm({title:p.title,type:'Game',status:w.status,score:w.score==null?'':w.score,progress:w.progress,franchise:w.franchise,platform:w.platform,genres:w.genres,tags:w.tags});
}

/* ---- AniList lookup by MAL id (exact matches, covers, English titles, manhwa vs manga) ---- */
async function impLookup(){
  const mal=imp.rows.filter(r=>r.src==='mal');if(!mal.length){imp.lookup='done';return}
  imp.lookup='busy';imp.stop=false;imp.nodes={anime:{},manga:{}};let miss=0,failed=false;
  for(const kind of ['anime','manga']){
    const ids=[...new Set(mal.filter(r=>r.kind===kind).map(r=>+r.malId))];
    for(let i=0;i<ids.length;i+=50){
      if(imp.stop){failed=true;break}
      imp.lookMsg=`Matching ${kind} with AniList: ${Math.min(i+50,ids.length)} of ${ids.length}…`;if(view==='import')fillImp();
      try{const r=await alCall('anilist/bymal',{ids:ids.slice(i,i+50),kind},m=>{imp.lookMsg=m;if(view==='import')fillImp()});Object.assign(imp.nodes[kind],r.results||{})}
      catch(err){failed=true;imp.lookMsg=(typeof alErr==='function'?alErr(err):'AniList could not be reached.');break}
    }
    miss+=ids.filter(id=>!imp.nodes[kind][String(id)]).length;
    if(failed)break;
  }
  imp.lookup=failed?'failed':'done';imp.lookMsg=failed?imp.lookMsg:(miss?`${miss} title${miss===1?'':'s'} AniList does not know by MAL id. They are matched by title.`:'');
}

/* ---- intake: sniff each file, then one preview for all of them ---- */
async function impSniff(f){
  const head=await impText(f).then(t=>t.slice(0,4000)).catch(()=>'');
  if(/<myanimelist/i.test(head))return 'mal';
  if(/\.csv$/i.test(f.name)&&/Completion Status/.test(head)&&/Time Played/.test(head))return 'playnite';
  if(/\.csv$/i.test(f.name)&&/letterboxd uri/i.test(head)&&/(^|,)"?name"?(,|$)/im.test(head.split('\n')[0]))return 'letterboxd';
  if(/\.csv$/i.test(f.name)&&/exclusive shelf/i.test(head)&&/book id/i.test(head))return 'goodreads';
  if(/\.zip$/i.test(f.name))return 'zip';
  return '';
}
async function importFiles(files){
  const mine=[],other=[];
  for(const f of files){let k='';try{k=await impSniff(f)}catch(e){}(k?mine:other).push([f,k])}
  if(other.length&&!$('#impMsg'))toast('Spreadsheets and JSON backups are imported from the Backup page.');
  else for(const [f] of other)await importFile(f);   /* spreadsheets, JSON backups: the existing importer */
  if(!mine.length)return;
  if(mine.some(([,k])=>k==='zip')){toast('Unzip that export first, then choose the CSV files inside it (Letterboxd: watched, ratings, diary and watchlist together).');return}
  if(demo){toast('Add your first title before importing, so the example data is not mixed in.');return}
  imp.files=[];imp.rows=[];imp.notes=[];imp.checked=new Set();imp.filter='all';imp.limit=300;imp.lookup='idle';imp.lookMsg='';
  const lb=[];
  for(const [f,k] of mine){
    try{
      const text=await impText(f);
      if(k==='letterboxd'){const p=parseLetterboxd(text,f.name);lb.push(p);imp.files.push(`${f.name}: ${p.rows.length} film${p.rows.length===1?'':'s'} (${p.kind})`)}
      else if(k==='goodreads'){const r=parseGoodreads(text);imp.rows.push(...r);imp.files.push(`${f.name}: ${r.length} book${r.length===1?'':'s'}`)}
      else if(k==='mal'){const r=parseMal(text);imp.rows.push(...r);imp.files.push(`${f.name}: ${r.length} ${r.length&&r[0].kind==='manga'?'manga':'anime'}`)}
      else{const p=parsePlaynite(text);imp.rows.push(...p.rows);imp.files.push(`${f.name}: ${p.rows.length} games${p.dups?` (${p.dups} duplicate${p.dups===1?'':'s'} merged)`:''}`)}
    }catch(err){imp.notes.push(`${f.name}: ${err.message||'could not be read'}`)}
  }
  if(lb.length){
    imp.rows.push(...mergeLetterboxd(lb));
    if(!lb.some(x=>x.kind==='ratings'||x.kind==='diary'))imp.notes.push('Letterboxd: without ratings.csv or diary.csv there are no scores or watch dates. Choose them together with the others to bring them in.');
  }
  if(!imp.rows.length){toast(imp.notes[0]||'Nothing to import in those files.');return}
  imp.plan=[];goTo('import');impLookup().then(()=>{impReplan();if(view==='import')fillImp()});
}
function impReplan(){
  imp.plan=impBuild(imp.rows,imp.nodes,entries,imp.opts);
  imp.checked=new Set(imp.plan.filter(impDefaultChecked).map(p=>p.i));
}

/* ---- the preview page ---- */
const IMP_GROUPS=[['all','All'],['new','New'],['update','Will update'],['maybe','Possible duplicates'],['kept','Kept yours'],['same','Already same'],['skip','Skipped']];
const impCount=a=>imp.plan.filter(p=>a==='all'||p.action===a).length;
function vImport(){
  return `${demoBanner()}<div id="impBody"></div>`;
}
function impBar(){
  const b=$('[data-imp-apply]');if(!b)return;
  const sel=imp.plan.filter(p=>imp.checked.has(p.i)),n=sel.filter(p=>p.action==='new').length;
  b.textContent=`Apply ${sel.length} change${sel.length===1?'':'s'} (${n} new, ${sel.length-n} updates)`;
  b.disabled=imp.lookup==='busy'||!sel.length;
}
function fillImp(){
  const box=$('#impBody');if(!box)return;
  const o=imp.opts;
  if(!imp.rows.length){
    box.innerHTML=`<div class="panel"><h3>Import</h3><p class="muted" style="margin:0 0 10px">Choose or drop a MyAnimeList export (.xml or .xml.gz, anime and manga together), a Playnite CSV from Library Exporter Advanced, Letterboxd CSVs (watched, ratings, diary and watchlist: unzip the export, then choose the files together), a Goodreads library CSV, or one of the file types the Backup page already accepts. You see a preview first and nothing is saved until you apply it.</p><div class="tools"><label class="btn primary" for="imp" style="cursor:pointer">Choose files</label><input id="imp" type="file" accept=".xlsx,.xls,.csv,.json,.xml,.gz" multiple hidden></div></div>`;return;
  }
  const hasPn=imp.rows.some(r=>r.src==='playnite'),hasMal=imp.rows.some(r=>r.src==='mal');
  const busy=imp.lookup==='busy',nNP=imp.rows.filter(r=>r.src==='playnite'&&r.status==='Not Played').length,nPl=imp.rows.filter(r=>r.src==='playnite'&&r.status==='Played').length;
  const sel=imp.plan.filter(p=>imp.checked.has(p.i)),nNew=sel.filter(p=>p.action==='new').length,nUpd=sel.length-nNew;
  const rows=imp.plan.filter(p=>imp.filter==='all'||p.action===imp.filter);
  const badge=a=>({new:'New',update:'Update',maybe:'Possible duplicate',kept:'Kept yours',same:'Same',skip:'Skipped'})[a];
  const diffTxt=p=>[...p.changes.map(c=>`${FIELD_LABEL[c.k]}: ${Array.isArray(c.to)?c.to.join(', '):c.to}`),...(p.kept.length?[`kept yours: ${p.kept.map(c=>FIELD_LABEL[c.k]).join(', ')}`]:[])].join(' · ');
  const cell=p=>{
    const w=p.want||{},tgt=p.target||p.maybe;
    const note=[...(p.action==='maybe'&&tgt?[`looks like “${tgt.title}” in your library`]:[]),...(p.action==='new'||!tgt?[]:[`matched by ${p.how}`]),...p.notes].filter(Boolean).join(' · ');
    return `<tr class="imp-${p.action}"><td><input type="checkbox" data-imp-row="${p.i}" ${imp.checked.has(p.i)?'checked':''} ${p.action==='skip'||p.action==='same'||p.action==='kept'?'disabled':''} aria-label="Include ${esc(p.title)}"></td>
      <td><b>${esc(p.title)}</b>${p.row.src==='mal'&&p.title!==p.row.title?`<div class="muted" style="font-size:12px">MAL: ${esc(p.row.title)}</div>`:''}</td>
      <td>${esc(p.type||'')}</td><td><span class="imp-b">${badge(p.action)}</span></td>
      <td>${esc(w.status||'')}</td><td class="num">${w.score!=null&&w.score!==''?(+w.score).toFixed(1):''}</td><td>${esc(w.progress||'')}</td>
      <td class="muted" style="font-size:12px">${esc(p.action==='new'?note:[diffTxt(p),note].filter(Boolean).join(' · '))}</td></tr>`;
  };
  box.innerHTML=`
  <div class="panel" style="margin-bottom:14px"><h3>Source <small>${imp.files.length} file${imp.files.length===1?'':'s'}</small></h3>
    <ul class="xlist">${imp.files.map(f=>`<li>${esc(f)}</li>`).join('')}${imp.notes.map(f=>`<li class="warn">${esc(f)}</li>`).join('')}</ul>
    ${hasMal?`<p class="hint" id="impLook" style="margin-top:8px">${busy?esc(imp.lookMsg):imp.lookup==='failed'?`<b>AniList lookup did not finish.</b> ${esc(imp.lookMsg)} Titles without a match are compared by name only, and could be added as duplicates. <button type="button" class="btn sm" data-imp-retry>Try again</button>`:esc(imp.lookMsg)||'Matched with AniList by MAL id.'}${busy?' <button type="button" class="btn sm" data-imp-stop>Stop</button>':''}</p>`:''}
  </div>
  <div class="panel" style="margin-bottom:14px"><h3>Rules</h3>
    <div class="tools"><label class="bulk-opt"><input type="radio" name="impMode" value="fill" ${o.mode==='fill'?'checked':''}> Fill empty fields only (keeps your status, score and progress)</label>
    <label class="bulk-opt"><input type="radio" name="impMode" value="over" ${o.mode==='over'?'checked':''}> Overwrite with the imported values</label></div>
    ${hasPn?`<div class="tools" style="margin-top:10px"><label class="hint" for="impPlayed">Playnite “Played” (${nPl}) becomes</label><select class="field" id="impPlayed"><option ${o.played==='On hold'?'selected':''}>On hold</option><option ${o.played==='In progress'?'selected':''}>In progress</option><option ${o.played==='DNF'?'selected':''}>DNF</option></select>
    <label class="bulk-opt"><input type="checkbox" id="impNP" ${o.notPlayed?'checked':''}> Add “Not Played” games as Planned (${nNP}, mostly just owned)</label>
    <label class="bulk-opt"><input type="checkbox" id="impTime" ${o.time?'checked':''}> Import playtime (5 min or more)</label></div>`:''}
  </div>
  <div class="tools" style="margin-bottom:10px">${IMP_GROUPS.map(([k,l])=>impCount(k)||k==='all'?`<button type="button" class="btn sm ${imp.filter===k?'primary':''}" data-imp-filter="${k}">${l} ${impCount(k)}</button>`:'').join('')}</div>
  <div class="imp-wrap"><table class="imp-table"><thead><tr><th><input type="checkbox" data-imp-all aria-label="Select all shown" ${rows.length&&rows.every(p=>imp.checked.has(p.i)||p.action==='skip'||p.action==='same'||p.action==='kept')?'checked':''}></th><th>Title</th><th>Type</th><th>Result</th><th>Status</th><th>Score</th><th>Progress</th><th>Details</th></tr></thead>
    <tbody>${rows.slice(0,imp.limit).map(cell).join('')||`<tr><td colspan="8" class="muted">${busy?'Waiting for AniList…':'Nothing in this group.'}</td></tr>`}</tbody></table></div>
  ${rows.length>imp.limit?`<p class="hint">Showing ${imp.limit} of ${rows.length}. <button type="button" class="btn sm" data-imp-more>Show more</button></p>`:''}
  <div class="imp-bar"><button type="button" class="btn primary" data-imp-apply ${busy||!sel.length?'disabled':''}>Apply ${sel.length} change${sel.length===1?'':'s'} (${nNew} new, ${nUpd} updates)</button><button type="button" class="btn" data-imp-cancel>Cancel</button></div>`;
}
async function impCovers(list){
  const todo=list.filter(x=>x.url);let ok=0;
  for(let i=0;i<todo.length;i+=4){
    const chunk=todo.slice(i,i+4),done=[];
    await Promise.all(chunk.map(async x=>{try{const c=await API('cover',{method:'POST',body:JSON.stringify({url:x.url})});const e=live(x.id);if(e&&!e.cover){e.cover=c.path;done.push(e);ok++}}catch(err){}}));
    if(done.length)persistMany(done,[],true);
  }
  if(ok){if(view==='library')fillLib();toast(`Covers saved for ${ok} imported title${ok===1?'':'s'}.`)}
}
function impApply(){
  if(imp.busy)return;
  const picked=imp.plan.filter(p=>imp.checked.has(p.i)&&(p.action==='new'||p.action==='update'||p.action==='maybe'));
  if(!picked.length)return;
  const added=[],upd=[],snaps=[],covers=[];
  picked.forEach(p=>{
    const t=p.target||p.maybe;
    if(t){snaps.push(cloneEntry(t));impApplyDiff(t,p.changes);upd.push(t)}
    else{const e=impEntryFrom(p);added.push(e);if(p.node&&p.node.cover)covers.push({id:e.id,url:p.node.cover})}
  });
  entries.unshift(...added);
  persistMany([...upd,...added]);
  imp.rows=[];imp.plan=[];imp.files=[];imp.checked=new Set();
  goTo('library');render();
  toast(`Imported: ${added.length} added, ${upd.length} updated.`,'Undo',()=>{
    const back=[];snaps.forEach(b=>{const e=live(b.id);if(e){const u=e.updated;Object.assign(e,b);e.updated=u;back.push(e)}});
    const ids=new Set(added.map(e=>e.id));entries=entries.filter(e=>!ids.has(e.id));
    persistMany(back,[...ids]);render();
  });
  if(covers.length)impCovers(covers);
}
document.addEventListener('click',ev=>{
  const t=ev.target.closest&&ev.target.closest('[data-imp-filter],[data-imp-apply],[data-imp-cancel],[data-imp-more],[data-imp-retry],[data-imp-stop]');if(!t)return;
  if(t.dataset.impFilter){imp.filter=t.dataset.impFilter;imp.limit=300;fillImp()}
  else if('impApply' in t.dataset)impApply();
  else if('impCancel' in t.dataset){imp.rows=[];imp.plan=[];imp.files=[];goTo('backup')}
  else if('impMore' in t.dataset){imp.limit+=300;fillImp()}
  else if('impRetry' in t.dataset){impLookup().then(()=>{impReplan();if(view==='import')fillImp()});fillImp()}
  else if('impStop' in t.dataset)imp.stop=true;
});
document.addEventListener('change',ev=>{
  const t=ev.target;if(!t||view!=='import')return;
  if(t.dataset&&t.dataset.impRow!==undefined){const i=+t.dataset.impRow;if(t.checked)imp.checked.add(i);else imp.checked.delete(i);impBar();return}
  if(t.dataset&&'impAll' in t.dataset){const rows=imp.plan.filter(p=>(imp.filter==='all'||p.action===imp.filter)&&(p.action==='new'||p.action==='update'||p.action==='maybe'));rows.forEach(p=>t.checked?imp.checked.add(p.i):imp.checked.delete(p.i));document.querySelectorAll('[data-imp-row]:not([disabled])').forEach(c=>{c.checked=imp.checked.has(+c.dataset.impRow)});impBar();return}
  const o=imp.opts;let re=false;
  if(t.name==='impMode'){o.mode=t.value;re=true}
  else if(t.id==='impPlayed'){o.played=t.value;re=true}
  else if(t.id==='impNP'){o.notPlayed=t.checked;re=true}
  else if(t.id==='impTime'){o.time=t.checked;re=true}
  if(re){impReplan();fillImp()}
});
/* drop a file anywhere on the page (the browser would otherwise open it and leave the app) */
(()=>{
  let n=0;const isFiles=ev=>ev.dataTransfer&&[...(ev.dataTransfer.types||[])].includes('Files');
  document.addEventListener('dragenter',ev=>{if(!isFiles(ev))return;n++;document.documentElement.classList.add('dropping')});
  document.addEventListener('dragleave',ev=>{if(!isFiles(ev))return;n=Math.max(0,n-1);if(!n)document.documentElement.classList.remove('dropping')});
  document.addEventListener('dragover',ev=>{if(isFiles(ev))ev.preventDefault()});
  document.addEventListener('drop',ev=>{if(!isFiles(ev))return;ev.preventDefault();n=0;document.documentElement.classList.remove('dropping');const f=[...ev.dataTransfer.files];if(f.length)importFiles(f)});
})();
{
  Object.assign(VIEWS,{import:vImport});
  Object.assign(INFO,{import:['Import','Review what will change before anything is saved.']});
}


/* =====================================================================================================
   Collections: your own shelves of titles (a title can be on any number of them)
   Stored on the server in collections.json. Sorted by rating or date until you drag a title; then it is your order.
   ===================================================================================================== */
const cols={items:[],loaded:false,err:''};let colId='',colPickIds=[],colDrag=null,colArr=false,colFrom='',colPage=0;
const colMode=()=>{try{return localStorage.getItem('mv.colview')==='grid'?'grid':'3d'}catch(e){return '3d'}};
const colOf=id=>String(id).startsWith('~t:')?(typeGroups().find(g=>g.id===id)||null):cols.items.find(c=>c.id===id);
const colsFor=eid=>cols.items.filter(c=>c.members.includes(eid));
const colN=n=>`${n} title${n===1?'':'s'}`;
const colDate=e=>{const p=(isDone(e)?datePoint(e.finished,e.finishedApprox):null)||datePoint(e.started,e.startedApprox);return p?p.time:null};
function colSorted(c){
  const list=c.members.map(live).filter(Boolean);
  if(c.manual)return list;
  const t=(a,b)=>a.title.localeCompare(b.title),num=(x,y,hi)=>x==null&&y==null?0:x==null?1:y==null?-1:(hi?y-x:x-y);
  if(c.sort==='title')return list.sort(t);
  if(c.sort==='date')return list.sort((a,b)=>num(colDate(a),colDate(b),true)||t(a,b));
  return list.sort((a,b)=>num(hasScore(a)?+a.score:null,hasScore(b)?+b.score:null,true)||t(a,b));
}
function colTitle(){const c=colOf(colId);return c?c.name:'Collection'}
function colSub(){const c=colOf(colId);if(!c)return cols.loaded?'This collection does not exist.':'Loading…';return colN(colSorted(c).length)+(c.desc?' · '+c.desc:'')}

/* ---- storage ---- */
async function colsLoad(){
  try{const d=await API('collections');cols.items=Array.isArray(d.items)?d.items:[];cols.err=''}
  catch(e){cols.err=e&&e.status===404?'The server does not know collections yet. Rebuild it with the new server.py.':'Could not load collections.'}
  cols.loaded=true;colRepaint();
}
function colRepaint(){if(isHall()||view==='collection'||view==='title'||(view==='library'&&$('.colstrip')))render()}
const colQ=new Map();
function colSave(id){
  const p=(colQ.get(id)||Promise.resolve()).then(async()=>{
    const c=colOf(id);if(!c||c.virtual)return;   /* built at send time: the newest order and revision, even if several edits queued up */
    try{
      const r=await API('collections/'+encodeURIComponent(id),{method:'PUT',body:JSON.stringify({name:c.name,desc:c.desc,sort:c.sort,manual:c.manual,members:c.members,rev:c.rev||0})});
      if(r&&r.item){const k=colOf(id);if(k)k.rev=r.item.rev}
    }catch(err){
      if(err&&err.status===409){toast('This collection was changed on another device. The latest version is loaded, so repeat your change.');await colsLoad()}
      else if(!err||!err.status){  /* unreachable: keep this version on the device */
        try{localStorage.setItem(OUT+'c:'+id,JSON.stringify({base:c.rev||0,body:{name:c.name,desc:c.desc,sort:c.sort,manual:c.manual,members:c.members,rev:c.rev||0}}));toast('Saved on this device. It is sent when the server is back.')}
        catch(e){toast('Could not save the collection. Check the connection.');colRepaint()}
      }
      else{toast('Could not save the collection.');colRepaint()}
    }
  });
  colQ.set(id,p);return p;
}
function colNew(name){
  name=String(name||'').replace(/\s+/g,' ').trim().slice(0,60);if(!name)return null;
  if(demo){toast('Collections need your real library. Add a title first.');return null}
  if(cols.items.length>=200){toast('That is the maximum number of collections.');return null}
  const c={id:newId('c'),name,desc:'',sort:'rating',manual:false,members:[],rev:0};cols.items.push(c);colSave(c.id);return c;
}
function colAddTo(cid,ids){const c=colOf(cid);if(!c)return 0;let n=0;ids.forEach(i=>{if(!c.members.includes(i)){c.members.push(i);n++}});if(n)colSave(cid);return n}
function colRemoveFrom(cid,ids){const c=colOf(cid);if(!c)return;const s=new Set(ids),k=c.members.filter(m=>!s.has(m));if(k.length!==c.members.length){c.members=k;colSave(cid)}}
/* Moving anything switches the collection to your own order. Dropping a title where it already is changes nothing. */
function colMoveBefore(cid,id,beforeId){
  const c=colOf(cid);if(!c||c.virtual||id===beforeId)return;
  const cur=colSorted(c).map(e=>e.id);if(!cur.includes(id))return;
  const rest=cur.filter(x=>x!==id),t=beforeId?rest.indexOf(beforeId):-1,next=t<0?[...rest,id]:[...rest.slice(0,t),id,...rest.slice(t)];
  if(next.join()===cur.join())return;
  c.members=next;c.manual=true;colSave(cid);
}
function colShift(cid,id,d){const c=colOf(cid);if(!c||c.virtual)return;const ids=colSorted(c).map(e=>e.id),i=ids.indexOf(id),j=i+d;if(i<0||j<0||j>=ids.length)return;colMoveBefore(cid,id,d<0?ids[j]:(ids[j+1]||null))}
async function colDelete(cid){
  const c=colOf(cid);if(!c)return;const copy={...c,members:[...c.members],rev:0};
  cols.items=cols.items.filter(x=>x.id!==cid);closeDlg();if(view==='collection')goTo('library');else render();
  try{await API('collections/'+encodeURIComponent(cid),{method:'DELETE'})}
  catch(e){cols.items.push(c);toast('Could not delete the collection.');render();return}
  toast(`Deleted “${copy.name}”.`,'Undo',()=>{cols.items.push(copy);colSave(copy.id);render()});
}

/* ---- the shelf: one row = one little cabinet in CSS 3D ---- */
function bookHtml(e,o){
  const j=hash(e.id)%7-3,sc=hasScore(e)?(+e.score).toFixed(1):'';
  const img=e.cover?`<img src="${esc(e.cover)}" alt="" loading="lazy" decoding="async" draggable="false">`:`<span class="book-ph" style="--h:${hue(e.type)}">${esc(e.title)}</span>`;
  const sides='<span class="book-edge" aria-hidden="true"></span><span class="book-spine" aria-hidden="true"></span>';
  if(o.mini)return `<div class="book" style="--j:${j}"><span class="book-face">${img}<span class="book-gloss"></span></span>${sides}</div>`;
  const id=esc(e.id);
  if(o.virtual)return `<div class="book" data-bid="${id}" style="--j:${j}"><a class="book-face" href="#t/${encodeURIComponent(e.id)}" draggable="false" data-colbook="${id}" aria-label="${esc(e.title)}${sc?`, score ${sc}`:''}">${img}<span class="book-gloss" aria-hidden="true"></span></a>${sides}<span class="book-t" aria-hidden="true">${esc(e.title)}${sc?` · ${sc}`:''}</span></div>`;
  return `<div class="book" data-bid="${id}" style="--j:${j}" draggable="true"><a class="book-face" href="#t/${encodeURIComponent(e.id)}" draggable="false" data-colbook="${id}" aria-label="${esc(e.title)}${sc?`, score ${sc}`:''}">${img}<span class="book-gloss" aria-hidden="true"></span></a>${sides}
    <span class="book-t" aria-hidden="true">${esc(e.title)}${sc?` · ${sc}`:''}</span>
    <span class="book-ctl"><button type="button" data-col-left="${id}" aria-label="Move ${esc(e.title)} earlier">◀</button><button type="button" data-col-right="${id}" aria-label="Move ${esc(e.title)} later">▶</button><button type="button" data-col-del="${id}" aria-label="Remove ${esc(e.title)} from this collection">✕</button></span></div>`;
}
const shelfHtml=(items,o={})=>`<section class="shelf${o.mini?' mini':''}"><div class="shelf-stage"><i class="sh-back"></i><i class="sh-l"></i><i class="sh-r"></i><i class="sh-top"></i><i class="sh-floor"></i><div class="sh-books">${items.map(e=>bookHtml(e,o)).join('')}</div></div></section>`;

/* ---- pages ---- */
/* ---- the library room (collections index): a hall in CSS 3D; each collection is a glowing bay, click to fly in ---- */
const ROOM={W:1600,H:900,P:1500};
/* ground floor = the library by type, upper floor = your collections; a real cornice and gallery slab sit between them */
const ROOM_TIER={g:{y:205,w:280,h:630},u:{y:-410,w:280,h:440}};
const ROOM_SLOTS=[
  {k:'g-c',x:0,z:-996,ry:0,t:'g'},{k:'g-l',x:-400,z:-996,ry:0,t:'g'},{k:'g-r',x:400,z:-996,ry:0,t:'g'},{k:'g-ll',x:-800,z:-996,ry:0,t:'g'},{k:'g-rr',x:800,z:-996,ry:0,t:'g'},
  {k:'g-sl1',x:-996,z:-520,ry:90,t:'g',w:260},{k:'g-sr1',x:996,z:-520,ry:-90,t:'g',w:260},{k:'g-sl2',x:-996,z:-860,ry:90,t:'g',w:260},{k:'g-sr2',x:996,z:-860,ry:-90,t:'g',w:260},
  {k:'u-c',x:0,z:-996,ry:0,t:'u'},{k:'u-l',x:-400,z:-996,ry:0,t:'u'},{k:'u-r',x:400,z:-996,ry:0,t:'u'},{k:'u-ll',x:-800,z:-996,ry:0,t:'u'},{k:'u-rr',x:800,z:-996,ry:0,t:'u'},
  {k:'u-sl1',x:-996,z:-520,ry:90,t:'u',w:260},{k:'u-sr1',x:996,z:-520,ry:-90,t:'u',w:260},{k:'u-sl2',x:-996,z:-860,ry:90,t:'u',w:260},{k:'u-sr2',x:996,z:-860,ry:-90,t:'u',w:260}
];
const ROOM_GROUND=ROOM_SLOTS.filter(s=>s.t==='g').map(s=>s.k),ROOM_UPPER=ROOM_SLOTS.filter(s=>s.t==='u').map(s=>s.k);
const ROOM_LADDER=new Set(['g-ll','g-rr','u-l','u-r','u-ll','g-l','g-r','g-sl2','g-sr1','u-sr1','u-sl1']);
const ROOM_FAR='translate3d(0px,0px,0px) rotateY(0deg) translate3d(0px,0px,0px)';
function slotCam(s){const T=ROOM_TIER[s.t],dz=Math.round(ROOM.P-ROOM.P*T.h/780);return `translate3d(0px,0px,${dz}px) rotateY(${-s.ry}deg) translate3d(${-s.x}px,${-T.y}px,${-s.z}px)`}
const roomReduced=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches);
/* Classic is the default (the Hall costs more to draw); the Hall is for desktop screens */
const libMode=()=>{try{return localStorage.getItem('mv.libview')==='hall'&&window.innerWidth>=820?'hall':'classic'}catch(e){return 'classic'}};
const isHall=()=>view==='library'&&libMode()==='hall';
function libSwitch(){
  if(window.innerWidth<820)return '';const m=libMode();
  return `<div class="libswitch" role="group" aria-label="Library view"><button type="button" class="btn sm ${m==='classic'?'primary':''}" data-lib-view="classic" aria-pressed="${m==='classic'}">Classic</button><button type="button" class="btn sm ${m==='hall'?'primary':''}" data-lib-view="hall" aria-pressed="${m==='hall'}">Hall (3D)</button></div>`;
}
/* the library by type, biggest first; more than nine types: the smallest are merged into "More types" */
function typeGroups(){
  const by=new Map();entries.forEach(e=>{const t=e.type||'Other';if(!by.has(t))by.set(t,[]);by.get(t).push(e)});
  let g=[...by.entries()].map(([t,l])=>({t,l})).sort((a,b)=>b.l.length-a.l.length||a.t.localeCompare(b.t));
  if(g.length>ROOM_GROUND.length){const rest=g.slice(ROOM_GROUND.length-1);g=g.slice(0,ROOM_GROUND.length-1);g.push({t:'*rest',l:rest.flatMap(x=>x.l),label:'More types'})}
  return g.map(x=>({id:'~t:'+x.t,name:x.label||x.t,desc:'',sort:'rating',manual:false,members:x.l.map(e=>e.id),virtual:true}));
}
function roomAssign(){
  const out=[];
  typeGroups().forEach((g,i)=>{if(ROOM_GROUND[i])out.push({k:ROOM_GROUND[i],c:g,kind:'type'})});
  cols.items.slice(0,ROOM_UPPER.length).forEach((c,i)=>out.push({k:ROOM_UPPER[i],c,kind:'col'}));
  return out;
}
function roomBay(s,it){
  const T=ROOM_TIER[s.t],w=s.w||T.w,h=T.h,lad=!it&&ROOM_LADDER.has(s.k)?'<i class="ladder"></i>':'';
  const st=`width:${w}px;height:${h}px;margin:${-h/2}px 0 0 ${-w/2}px;transform:translate3d(${s.x}px,${T.y}px,${s.z}px) rotateY(${s.ry}deg)`;
  if(!it)return `<div class="bay soft ${s.t}" style="${st}"><div class="bay-in soft"></div>${lad}</div>`;
  const c=it.c,list=colSorted(c),n=list.length,pics=list.filter(e=>e.cover).slice(0,s.t==='u'?4:6).map(e=>`<img src="${esc(e.cover)}" alt="" loading="lazy" decoding="async" draggable="false">`).join('');
  return `<a class="bay soft live ${it.kind==='type'?'sect':'coll'} ${s.t}" href="#c/${encodeURIComponent(c.id)}" data-bay="${s.k}" data-cid="${esc(c.id)}" aria-label="${esc(c.name)}, ${colN(n)}${it.kind==='type'?', your library by type':', collection'}" style="${st}"><div class="bay-in soft"></div>${lad}<div class="bay-covers">${pics}</div><div class="bay-label"><b>${esc(c.name)}</b><span>${colN(n)}</span></div></a>`;
}
/* a chandelier is a flat silhouette of stacked polygons on segmented chains; distance haze softens the far ones */
const roomChand=(x,y,z,k,hz)=>`<div class="chand" style="transform:translate3d(${x}px,${y}px,${z}px) scale(${k});--hz:${hz}"><div class="chand-in"><i class="ch-chain"></i><i class="ch-a"></i><i class="ch-b"></i><i class="ch-c"></i><i class="ch-fl"></i></div></div>`;
function roomHtml(){
  const as=roomAssign(),by={};as.forEach(a=>{by[a.k]=a});
  const bays=ROOM_SLOTS.map(s=>roomBay(s,by[s.k])).join('');
  const pil=(t,x,z,ry,w)=>{const T=ROOM_TIER[t],top=T.y-T.h/2-18,hh=T.h+18;return `<i class="pl pil ${t}" style="width:${w}px;height:${hh}px;left:${-w/2}px;top:${top}px;transform:translate3d(${x}px,0,${z}px) rotateY(${ry}deg)"></i>`};
  let pils='';
  [-1000,-600,-200,200,600,1000].forEach(x=>{pils+=pil('g',x,-992,0,120)+pil('u',x,-992,0,120)});
  [-350,-690,-1000].forEach(z=>{const w=z===-1000?120:90;pils+=pil('g',-992,z,90,w)+pil('u',-992,z,90,w)+pil('g',992,z,-90,w)+pil('u',992,z,-90,w)});
  const win=[-800,-400,0,400,800].map(x=>`<i class="pl rm-win3d soft" style="left:-110px;top:-748px;transform:translate3d(${x}px,0,-990px)"></i>`).join('');
  const noE=!entries.length;
  return `<div class="room" id="room"><div class="room-stage"><div class="room-scale"><div class="room-par"><div class="room-cam"><div class="room-world">
    <i class="pl rm-back"></i><i class="pl rm-left"></i><i class="pl rm-right"></i><i class="pl rm-floor"></i><i class="pl rm-ceil"></i>
    ${win}${pils}
    <i class="pl rm-soffit"></i><i class="pl rm-soffit sl"></i><i class="pl rm-soffit sr"></i>
    <i class="pl rm-cornice"></i><i class="pl rm-cornice sl"></i><i class="pl rm-cornice sr"></i>
    <i class="pl rm-band top"></i><i class="pl rm-gal"></i><i class="pl rm-gal sl"></i><i class="pl rm-gal sr"></i>
    ${bays}
    ${roomChand(-200,-620,-520,.72,.9)}${roomChand(200,-620,-520,.72,.9)}${roomChand(-600,-590,-560,.66,.8)}${roomChand(600,-590,-560,.66,.8)}${roomChand(-880,-520,-820,.5,.55)}${roomChand(880,-520,-820,.5,.55)}
    <i class="pl rm-rail rc"></i><i class="pl rm-rail rl"></i><i class="pl rm-rail rr"></i>
  </div></div></div></div><i class="room-win"></i><i class="room-beams"><i class="rb rb1"></i><i class="rb rb2"></i><i class="rb rb3"></i></i><i class="room-vig"></i><i class="room-lip"></i>
  ${noE?'<div class="room-hint"><b>The library is empty</b>Add your first title and it will be shelved here by type.</div>':!cols.items.length&&cols.loaded?'<div class="room-hint up"><b>No collections yet</b>Create one above and a shelf on this floor will light up.</div>':''}</div></div>`;
}
/* ---- the Library page: Classic (default) or Hall ---- */
function vHall(){
  const over=cols.items.length>ROOM_UPPER.length?`<p class="hint">The upper floor has room for ${ROOM_UPPER.length} collections. The other ${cols.items.length-ROOM_UPPER.length} are in the Classic view.</p>`:'';
  return `${demoBanner()}${libSwitch()}<div class="colhead"><div class="tools" style="flex:1;min-width:260px"><input class="field" id="colNewName" maxlength="60" placeholder="New collection, for example Comfort rewatches" aria-label="New collection name" style="flex:1;min-width:200px"><button type="button" class="btn primary" data-col-create>Create</button></div>
    <span class="muted hallnote">Ground floor: your library by type, best rated first. Upper floor: your collections.</span></div>
    ${cols.err?`<div class="empty"><b>${esc(cols.err)}</b></div>`:roomHtml()}${over}`;
}
function colStrip(){
  if(!cols.loaded&&!cols.items.length)return '';
  const tile=c=>{const l=colSorted(c);return `<a class="colchip" href="#c/${encodeURIComponent(c.id)}"><span class="colchip-c">${l.filter(e=>e.cover).slice(0,3).map(e=>`<img src="${esc(e.cover)}" alt="" loading="lazy" decoding="async">`).join('')}</span><span class="colchip-t"><b>${esc(c.name)}</b><span class="muted">${colN(l.length)}</span></span></a>`};
  return `<div class="colstrip" aria-label="Collections"><div class="colstrip-h"><b>Collections</b><button type="button" class="btn sm ghost" data-col-newdlg>+ New collection</button></div><div class="colstrip-r">${cols.items.map(tile).join('')||'<span class="muted">None yet. Group titles into your own shelves.</span>'}</div></div>`;
}
function colNewDialog(){
  if(demo){toast('Collections need your real library. Add a title first.');return}
  openDlg('New collection','<input class="field" id="colDlgName" maxlength="60" placeholder="Name, for example Comfort rewatches" aria-label="Collection name" style="width:100%"><div class="tools" style="margin-top:12px"><button type="button" class="btn primary" data-col-dlgcreate>Create</button></div>');
  setTimeout(()=>{const i=$('#colDlgName');if(i)i.focus()},50);
}
function fillRoom(){
  const room=$('#room');if(!room)return;
  const stage=room.querySelector('.room-stage'),scale=room.querySelector('.room-scale'),cam=room.querySelector('.room-cam');
  const fit=()=>{scale.style.transform=`scale(${(stage.clientWidth/ROOM.W).toFixed(4)})`};fit();
  if(window.ResizeObserver){new ResizeObserver(fit).observe(stage)}
  if(colFrom){   /* coming back from a shelf: start next to it and pull back to the whole library */
    const id=colFrom;colFrom='';const a=roomAssign().find(x=>x.c.id===id),s=a&&ROOM_SLOTS.find(x=>x.k===a.k);
    if(s&&!roomReduced()){
      cam.style.transition='none';cam.style.transform=slotCam(s);room.classList.add('returning');
      cam.getBoundingClientRect();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{cam.style.transition='';cam.style.transform=ROOM_FAR;setTimeout(()=>room.classList.remove('returning'),1100)}));
    }
  }
}
function roomFly(a){
  const room=$('#room');if(!room||room.classList.contains('flying'))return;
  const s=ROOM_SLOTS.find(x=>x.k===a.dataset.bay);if(!s)return;
  colFrom=a.dataset.cid;room.classList.add('flying');
  room.querySelector('.room-cam').style.transform=slotCam(s);
  setTimeout(()=>{if(!isHall())return;room.classList.add('arrive');setTimeout(()=>{if(isHall())goTo('c/'+encodeURIComponent(a.dataset.cid))},240)},1000);
}
document.addEventListener('click',ev=>{
  const a=ev.target.closest&&ev.target.closest('#room .bay.live');
  if(a&&isHall()&&!roomReduced()&&!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey&&ev.button===0){ev.preventDefault();roomFly(a);return}
  const t=ev.target.closest&&ev.target.closest('[data-lib-view],[data-col-newdlg],[data-col-dlgcreate]');if(!t)return;
  if(t.dataset.libView){try{localStorage.setItem('mv.libview',t.dataset.libView)}catch(e){}selMode=false;sel.clear();render();return}
  if('colNewdlg' in t.dataset){colNewDialog();return}
  if('colDlgcreate' in t.dataset){const i=$('#colDlgName'),c=colNew(i&&i.value);if(c){closeDlg();goTo('c/'+encodeURIComponent(c.id))}}
});
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='colDlgName'){ev.preventDefault();const b=$('[data-col-dlgcreate]');if(b)b.click()}});
let roomPar=0;
document.addEventListener('pointermove',e=>{
  if(!isHall()||e.pointerType!=='mouse'||roomReduced())return;
  const st=e.target.closest&&e.target.closest('#room .room-stage');if(!st||roomPar)return;
  roomPar=requestAnimationFrame(()=>{roomPar=0;const r=st.getBoundingClientRect(),p=st.querySelector('.room-par');if(!p||st.parentNode.classList.contains('flying'))return;
    p.style.transform=`rotateY(${((e.clientX-r.left)/r.width*2-1)*-1.6}deg) rotateX(${((e.clientY-r.top)/r.height*2-1)*1.1}deg)`});
},{passive:true});
function vCollection(){
  const c=colOf(colId);
  if(!c)return `${demoBanner()}<div class="tools" style="margin-bottom:12px"><a class="btn ghost" href="#library">← Library</a></div><div class="empty"><b>${cols.err?esc(cols.err):cols.loaded?'This collection does not exist':'Loading…'}</b></div>`;
  const mode=colMode(),v=!!c.virtual,N=colSorted(c).length,per=mode==='3d'?30:60,pages=Math.max(1,Math.ceil(N/per)),pg=Math.min(colPage,pages-1);
  return `${demoBanner()}<div class="tools" style="margin-bottom:12px"><a class="btn ghost" href="#library">← Library</a></div>
  <div class="colbar"><div class="fgrp">
      ${v?'<span class="muted">Your library by type, best rated first.</span>':`<select class="field" id="colSort" aria-label="Sort order" ${c.manual?'disabled':''}>${[['rating','Highest rated'],['date','Newest finished'],['title','Title A–Z']].map(([v,l])=>`<option value="${v}" ${c.sort===v?'selected':''}>Sort: ${l}</option>`).join('')}</select>
      ${c.manual?'<span class="imp-b">Your order</span><button type="button" class="btn sm" data-col-auto>Back to automatic</button>':'<span class="muted">Drag a title to set your own order.</span>'}`}</div>
    <div class="agrp">${v?'':`<button type="button" class="btn sm arrange-btn ${colArr?'primary':''}" data-col-arrange aria-pressed="${colArr}">Arrange</button><button type="button" class="btn sm" data-col-addtitles>Add titles</button><button type="button" class="btn sm" data-col-edit>Details</button>`}
      <button type="button" class="btn sm ${mode==='3d'?'primary':''}" data-col-mode="3d" aria-pressed="${mode==='3d'}">Shelf</button><button type="button" class="btn sm ${mode==='grid'?'primary':''}" data-col-mode="grid" aria-pressed="${mode==='grid'}">Grid</button></div></div>
  ${pages>1?`<div class="colpager"><button type="button" class="btn sm" data-col-page="-1" ${pg<=0?'disabled':''}>‹ Previous</button><span>Titles ${pg*per+1}–${Math.min(N,(pg+1)*per)} of ${N}</span><button type="button" class="btn sm" data-col-page="1" ${pg>=pages-1?'disabled':''}>Next ›</button></div>`:''}
  <div id="colStage" class="lib3d ${mode==='3d'?'is3d':'isgrid'}${colArr?' arranging':''}"></div>
  <p class="hint">${v?'This shelf is made from your library, so it cannot be rearranged. Open a title to change it.':'Drag a title to move it. With the keyboard, focus a title and press Shift with the left or right arrow. Titles can be on several collections.'}</p>`;
}
function colPerRow(el){
  const w=el.clientWidth||900,sm=w<620,bw=w<560?88:w<980?108:128,gap=sm?14:20,room=w-(sm?12+40:28+68);   /* shelf margins and padding, as in the CSS */
  el.style.setProperty('--bw',bw+'px');return Math.max(2,Math.floor((room+gap)/(bw+gap)));
}
function fillCollection(){
  const el=$('#colStage'),c=colOf(colId);if(!el||!c)return;
  const all=colSorted(c),pp=colMode()==='3d'?30:60,pg=Math.min(colPage,Math.max(0,Math.ceil(all.length/pp)-1)),list=all.slice(pg*pp,(pg+1)*pp),bo={virtual:!!c.virtual};
  if(!list.length){el.innerHTML=(colMode()==='3d'?shelfHtml([],{}):'')+'<div class="empty" style="margin-top:14px"><b>Nothing on this shelf yet</b>Use Add titles, or add them from a title\'s page.</div>';return}
  if(colMode()==='grid'){el.innerHTML=`<div class="gridbooks">${list.map(e=>bookHtml(e,bo)).join('')}</div>`;return}
  const per=colPerRow(el),rows=[];for(let i=0;i<list.length;i+=per)rows.push(list.slice(i,i+per));
  el.innerHTML=rows.map(r=>shelfHtml(r,bo)).join('');
}
function tCols(e){
  const mine=colsFor(e.id);if(!cols.loaded&&!mine.length)return '';
  return `<div class="panel" style="margin-top:14px"><h3>Collections <small>${mine.length}</small></h3><div class="tools">${mine.map(c=>`<a class="btn sm" href="#c/${encodeURIComponent(c.id)}">${esc(c.name)}</a>`).join('')||'<span class="muted">Not on any collection yet.</span>'}<button type="button" class="btn sm" data-col-pick="${esc(e.id)}">${mine.length?'Change…':'Add to a collection…'}</button></div></div>`;
}
function titleBack(){const c=xBack&&xBack.view==='collection'?colOf(colId):null;return c?`<a class="btn ghost" href="#c/${encodeURIComponent(c.id)}">← ${esc(c.name)}</a>`:'<a class="btn ghost" href="#library">← Library</a>'}

/* ---- dialogs ---- */
function colPicker(ids){
  if(demo){toast('Collections need your real library. Add a title first.');return}
  if(!ids.length)return;colPickIds=ids;
  const rows=cols.items.map(c=>{const n=ids.filter(i=>c.members.includes(i)).length;return `<label class="colpick"><input type="checkbox" data-col-tog="${esc(c.id)}" ${n===ids.length?'checked':''} data-ind="${n>0&&n<ids.length?1:0}"><span>${esc(c.name)}</span><span class="muted">${c.members.filter(m=>live(m)).length}</span></label>`}).join('');
  openDlg(ids.length===1?'Collections':`Add ${ids.length} titles to collections`,`<div class="colpicklist">${rows||'<p class="muted" style="margin:0">No collections yet. Create the first one below.</p>'}</div>
    <div class="tools" style="margin-top:12px"><input class="field" id="colQuick" maxlength="60" placeholder="New collection name" aria-label="New collection name" style="flex:1;min-width:160px"><button type="button" class="btn" data-col-quick>Create and add</button></div>`);
  document.querySelectorAll('#dlgBody [data-ind="1"]').forEach(i=>{i.indeterminate=true});
}
function colAddRes(){
  const c=colOf(colId),box=$('#colAddRes');if(!c||!box)return;
  const q=normT(($('#colAddQ')||{value:''}).value),have=new Set(c.members);
  const hits=entries.filter(e=>!have.has(e.id)&&(!q||normT(e.title).includes(q))).sort((a,b)=>String(b.updated).localeCompare(String(a.updated))).slice(0,40);
  box.innerHTML=hits.map(e=>`<div class="colres"><span class="colres-c">${e.cover?`<img src="${esc(e.cover)}" alt="" loading="lazy">`:''}</span><span><b>${esc(e.title)}</b><br><span class="muted" style="font-size:12px">${esc(e.type)} · ${esc(e.status)}${hasScore(e)?' · '+(+e.score).toFixed(1):''}</span></span><button type="button" class="btn sm" data-col-addone="${esc(e.id)}">Add</button></div>`).join('')||'<p class="muted" style="margin:0">No matching titles.</p>';
}
function colEdit(){
  const c=colOf(colId);if(!c)return;
  openDlg('Collection details',`<label class="hint" for="colEName">Name</label><input class="field" id="colEName" maxlength="60" value="${esc(c.name)}" style="width:100%">
    <label class="hint" for="colEDesc" style="display:block;margin-top:10px">Description (optional)</label><textarea class="field" id="colEDesc" maxlength="500" rows="3" style="width:100%">${esc(c.desc)}</textarea>
    <div class="tools" style="margin-top:14px"><button type="button" class="btn primary" data-col-esave>Save</button><button type="button" class="btn" data-col-edel>Delete collection</button></div><p class="hint" id="colEHint" style="margin-top:8px"></p>`);
}

/* ---- events ---- */
document.addEventListener('click',ev=>{
  const t=ev.target.closest&&ev.target.closest('[data-col-create],[data-col-arrange],[data-col-page],[data-col-mode],[data-col-auto],[data-col-addtitles],[data-col-edit],[data-col-pick],[data-col-left],[data-col-right],[data-col-del],[data-col-quick],[data-col-addone],[data-col-esave],[data-col-edel],[data-colbook],#selCol');if(!t)return;
  const d=t.dataset;
  if(d.colbook!==undefined){ev.preventDefault();openTitle(d.colbook);return}
  if('colCreate' in d){const i=$('#colNewName'),c=colNew(i&&i.value);if(c){i.value='';goTo('c/'+encodeURIComponent(c.id))}return}
  if('colArrange' in d){colArr=!colArr;render();return}
  if(d.colPage){colPage=Math.max(0,colPage+(+d.colPage));render();window.scrollTo({top:0});return}
  if(d.colMode){try{localStorage.setItem('mv.colview',d.colMode)}catch(e){}colPage=0;render();return}
  if('colAuto' in d){const c=colOf(colId);if(c){c.manual=false;colSave(c.id);render()}return}
  if('colAddtitles' in d){openDlg('Add titles',`<input class="field" id="colAddQ" placeholder="Search your library" aria-label="Search your library" style="width:100%" autocomplete="off"><div id="colAddRes" class="colreslist" style="margin-top:10px"></div>`);colAddRes();setTimeout(()=>{const i=$('#colAddQ');if(i)i.focus()},50);return}
  if('colEdit' in d){colEdit();return}
  if(d.colPick){colPicker([d.colPick]);return}
  if(t.id==='selCol'){if(sel.size)colPicker([...sel]);return}
  if(d.colLeft){colShift(colId,d.colLeft,-1);render();return}
  if(d.colRight){colShift(colId,d.colRight,1);render();return}
  if(d.colDel){const e=live(d.colDel);colRemoveFrom(colId,[d.colDel]);render();toast(`Removed “${e?e.title:'title'}” from this collection.`,'Undo',()=>{colAddTo(colId,[d.colDel]);render()});return}
  if('colQuick' in d){const i=$('#colQuick'),c=colNew(i&&i.value);if(c){colAddTo(c.id,colPickIds);colPicker(colPickIds);colRepaint()}return}
  if(d.colAddone){const n=colAddTo(colId,[d.colAddone]);if(n){t.textContent='Added ✓';t.disabled=true;colRepaint()}return}
  if('colEsave' in d){const c=colOf(colId),n=($('#colEName').value||'').replace(/\s+/g,' ').trim();if(!c)return;if(!n){$('#colEHint').textContent='A collection needs a name.';return}c.name=n.slice(0,60);c.desc=($('#colEDesc').value||'').trim().slice(0,500);colSave(c.id);closeDlg();render();return}
  if('colEdel' in d){if(t.dataset.armed){colDelete(colId)}else{t.dataset.armed='1';t.textContent='Click again to delete';$('#colEHint').textContent='The titles stay in your library.'}return}
});
document.addEventListener('change',ev=>{
  const t=ev.target;if(!t)return;
  if(t.dataset&&t.dataset.colTog){t.indeterminate=false;if(t.checked)colAddTo(t.dataset.colTog,colPickIds);else colRemoveFrom(t.dataset.colTog,colPickIds);colRepaint();return}
  if(t.id==='colSort'&&view==='collection'){const c=colOf(colId);if(c){c.sort=t.value;colSave(c.id);render()}}
});
document.addEventListener('input',ev=>{if(ev.target.id==='colAddQ')colAddRes()});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Enter'&&ev.target.id==='colNewName'){ev.preventDefault();const b=$('[data-col-create]');if(b)b.click();return}
  if(ev.key==='Enter'&&ev.target.id==='colQuick'){ev.preventDefault();const b=$('[data-col-quick]');if(b)b.click();return}
  if(view!=='collection'||!ev.shiftKey||(ev.key!=='ArrowLeft'&&ev.key!=='ArrowRight'))return;
  const b=ev.target.closest&&ev.target.closest('#colStage .book[data-bid]');if(!b)return;
  ev.preventDefault();const id=b.dataset.bid;colShift(colId,id,ev.key==='ArrowLeft'?-1:1);render();
  const f=document.querySelector(`#colStage .book[data-bid="${id}"] .book-face`);if(f)f.focus();
});
/* drag and drop: drop on a title to put the dragged one before it (or after it, on its right half); drop on a shelf's empty part to put it at the end of that row */
const colMarks=()=>document.querySelectorAll('#colStage .drop-before,#colStage .drop-after,#colStage .dragging').forEach(x=>x.classList.remove('drop-before','drop-after','dragging'));
document.addEventListener('dragstart',ev=>{
  const b=view==='collection'&&ev.target.closest&&ev.target.closest('#colStage .book[data-bid]');if(!b)return;
  colDrag=b.dataset.bid;ev.dataTransfer.effectAllowed='move';try{ev.dataTransfer.setData('text/plain',colDrag)}catch(e){}
  requestAnimationFrame(()=>b.classList.add('dragging'));
});
document.addEventListener('dragover',ev=>{
  if(!colDrag)return;const st=ev.target.closest&&ev.target.closest('#colStage');if(!st)return;
  ev.preventDefault();ev.dataTransfer.dropEffect='move';
  document.querySelectorAll('#colStage .drop-before,#colStage .drop-after').forEach(x=>x.classList.remove('drop-before','drop-after'));
  const b=ev.target.closest('.book[data-bid]');
  if(b&&b.dataset.bid!==colDrag){const r=b.getBoundingClientRect();b.classList.add(ev.clientX<r.left+r.width/2?'drop-before':'drop-after')}
});
document.addEventListener('drop',ev=>{
  if(!colDrag)return;const st=ev.target.closest&&ev.target.closest('#colStage');if(!st)return;
  ev.preventDefault();
  const id=colDrag,ids=[...st.querySelectorAll('.book[data-bid]')].map(x=>x.dataset.bid).filter(x=>x!==id),b=ev.target.closest('.book[data-bid]');
  let before;
  if(b&&b.dataset.bid!==id){const r=b.getBoundingClientRect(),i=ids.indexOf(b.dataset.bid);before=ev.clientX>=r.left+r.width/2?(ids[i+1]??null):ids[i]}
  else if(!b){const row=ev.target.closest('.shelf');if(row){const rid=[...row.querySelectorAll('.book[data-bid]')].map(x=>x.dataset.bid).filter(x=>x!==id),last=rid[rid.length-1];before=last?(ids[ids.indexOf(last)+1]??null):undefined}}
  colDrag=null;colMarks();
  if(before!==undefined){colMoveBefore(colId,id,before);render()}
});
document.addEventListener('dragend',()=>{colDrag=null;colMarks()});
/* the room follows the mouse a little (desktop only, and not with reduced motion) */
(()=>{
  let raf=0,ev0=null;const ok=()=>window.matchMedia&&matchMedia('(hover:hover) and (pointer:fine)').matches&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
  document.addEventListener('pointermove',e=>{
    if(view!=='collection'||e.pointerType!=='mouse'||!ok())return;
    const st=e.target.closest&&e.target.closest('#colStage.is3d');if(!st)return;
    ev0=e;if(raf)return;
    raf=requestAnimationFrame(()=>{raf=0;const r=st.getBoundingClientRect();st.style.setProperty('--cx',(((ev0.clientX-r.left)/r.width)*2-1).toFixed(3));st.style.setProperty('--cy',Math.max(-1,Math.min(1,((ev0.clientY-r.top)/Math.max(r.height,400))*2-1)).toFixed(3))});
  },{passive:true});
  let rt=0;addEventListener('resize',()=>{if(view!=='collection')return;clearTimeout(rt);rt=setTimeout(fillCollection,160)});
})();
{
  Object.assign(VIEWS,{collection:vCollection});
  Object.assign(INFO,{collection:['Collection',()=>colSub()]});
  const eb=$('#selEdit');if(eb&&!$('#selCol')){const b=document.createElement('button');b.type='button';b.className=eb.className;b.id='selCol';b.textContent='Add to collection';b.disabled=true;eb.parentNode.insertBefore(b,eb)}
}
colsLoad();


/* =====================================================================================================
   Batch 6: storage report on the Backup page, and focus going back to where it was when a dialog closes
   ===================================================================================================== */
const mbTxt=b=>b>=1048576?`${(b/1048576).toFixed(1)} MB`:`${Math.max(1,Math.round(b/1024))} KB`;
function paintStorage(i){
  const box=$('#storageBox');if(!box||!i||!i.covers||!i.logs)return;
  const c=i.covers,L=i.logs,dead=['sessions','journal'].reduce((n,k)=>n+Math.max(0,L[k].lines-L[k].live),0),nf=x=>(+x).toLocaleString();
  box.innerHTML=`<p style="margin:0 0 6px"><b>Covers</b>: ${nf(c.files)} files, ${mbTxt(c.bytes)}. ${c.unused?`${nf(c.unused)} (${mbTxt(c.unused_bytes)}) are not used by any title.`:'All are in use.'}${c.limit_mb?` Limit ${c.limit_mb} MB.`:''}</p>
    <p style="margin:0 0 8px"><b>History</b>: ${nf(L.history.lines)} status changes, ${nf(L.sessions.live)} sessions, ${nf(L.journal.live)} journal notes, ${nf(L.ratings.lines)} rating changes.${dead>0?` ${nf(dead)} superseded lines in the session and journal files can be tidied.`:''}${i.log_limit&&Object.values(L).some(x=>x.lines>.8*i.log_limit)?' One log is close to its read limit.':''}</p>
    <div class="tools"><button type="button" class="btn sm" data-st="covers" ${c.unused?'':'disabled'}>Remove unused covers</button><button type="button" class="btn sm" data-st="logs" ${dead>=1?'':'disabled'}>Tidy session and journal files</button></div><p class="hint" id="stMsg" style="margin:6px 0 0"></p>`;
}
async function fillStorage(){
  const box=$('#storageBox');if(!box)return;
  if(demo){box.textContent='';return}
  try{paintStorage(await API('storage'))}catch(e){box.textContent='Storage details are not available. The server may need updating.'}
}
document.addEventListener('click',async ev=>{
  const b=ev.target.closest&&ev.target.closest('[data-st]');if(!b)return;
  b.disabled=true;const msg=$('#stMsg');if(msg)msg.textContent='Working…';
  try{
    const r=await API('storage/clean',{method:'POST',body:JSON.stringify({what:b.dataset.st})});paintStorage(r.info);
    const m=$('#stMsg');if(m)m.textContent=b.dataset.st==='covers'?(r.removed?`Removed ${r.removed} unused cover${r.removed===1?'':'s'} (${mbTxt(r.freed)}).`:'Nothing to remove yet: unused covers newer than a day are kept.'):(r.removed?`Tidied ${r.removed.toLocaleString()} superseded lines. A copy of the old files is in data/backups.`:'Nothing to tidy.');
  }catch(e){b.disabled=false;const m=$('#stMsg');if(m)m.textContent='Could not do that. Check the connection.'}
});
{const _off=offsiteStatus;offsiteStatus=function(){fillStorage();return _off.apply(this,arguments)}}
/* Every dialog (.back) hands focus back to whatever opened it. The Add sheet already did; this covers the rest. */
(()=>{
  const stack=[];
  document.querySelectorAll('.back').forEach(el=>{
    let was=el.classList.contains('open');
    new MutationObserver(()=>{
      const now=el.classList.contains('open');
      if(now&&!was)stack.push({el,from:document.activeElement});
      else if(!now&&was){
        const i=stack.map(x=>x.el).lastIndexOf(el);
        if(i>=0){const f=stack.splice(i,1)[0].from;
          setTimeout(()=>{const ae=document.activeElement;if(f&&f.isConnected&&f!==document.body&&!document.querySelector('.back.open')&&(!ae||ae===document.body||el.contains(ae)))f.focus({preventScroll:true})},0)}
      }
      was=now;
    }).observe(el,{attributes:true,attributeFilter:['class']});
  });
})();

/* ---------- extras: next in series, draw three, life river, year poster, guess the cover, time capsule ---------- */
const exS={draw:null,g:null,year:0,tab:'series'};
const exMix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const exTabs=[['series','Next in series'],['draw','Draw three'],['river','Life river'],['poster','Year poster'],['guess','Guess the cover'],['capsule','Time capsule']];
const exBtn=(a,l,v='',c='')=>`<button type="button" class="btn ${c}" data-ex="${a}" data-v="${esc(v)}">${l}</button>`;
const exEmpty=t=>`<p class="hint">${t}</p>`;
const exYears=()=>[...new Set(entries.filter(e=>e.status!=='Planned').map(yearOf).filter(Boolean))].sort((a,b)=>b-a);
const exPick=ys=>`<select class="field" id="exYear" aria-label="Year">${ys.map(y=>`<option ${y===exS.year?'selected':''}>${y}</option>`).join('')}</select>`;
function exSeries(){
  const g={};entries.forEach(e=>{if(e.franchise){const k=normT(e.franchise);(g[k]=g[k]||[]).push(e)}});
  const rows=Object.values(g).filter(l=>l.length>1).map(l=>{
    l.sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
    const n=l.filter(e=>e.status==='Finished').length,next=l.find(e=>e.status==='In progress')||l.find(e=>e.status==='Planned'||e.status==='On hold');
    return {l,n,next}}).filter(x=>x.next).sort((a,b)=>b.n/b.l.length-a.n/a.l.length);
  return rows.length?`<ul class="xlist">${rows.map(x=>`<li><div class="xt"><b>${esc(x.l[0].franchise)}</b><span class="muted">${x.n} of ${x.l.length} finished · next: ${xlink(x.next)}</span></div><progress max="${x.l.length}" value="${x.n}"></progress></li>`).join('')}</ul>`:exEmpty('No franchise with something left to play, watch or read.');
}
function exDraw(){
  const l=(exS.draw||[]).map(live).filter(Boolean);
  return `${exBtn('draw','Deal three','','primary')}<div class="ex-cards">${l.map(e=>`<button type="button" class="ex-card" data-ex="open" data-v="${esc(e.id)}">${cover(e)}<span>${esc(e.title)}</span></button>`).join('')}</div>${entries.some(e=>e.status==='Planned')?'':exEmpty('Nothing is marked Planned.')}`;
}
function exSpan(e){
  const a=ts(e.started),ai=approxInterval(e.startedApprox),f=ts(e.finished),fi=approxInterval(e.finishedApprox);
  let s=a??(ai&&ai.start),z=isDone(e)?(f??(fi&&fi.end)):(e.status==='In progress'?Date.now():null);
  if(s==null)s=z;if(z==null)z=s;
  return s==null?null:{e,s,z:Math.max(s,z),rough:a==null||(isDone(e)&&f==null)};
}
function exRiver(){
  const ys=exYears();if(!ys.length)return exEmpty('No dated titles yet.');
  const y0=Date.UTC(exS.year,0,1),y1=Date.UTC(exS.year+1,0,1),pc=t=>(Math.min(y1,Math.max(y0,t))-y0)/(y1-y0)*100;
  const l=entries.filter(e=>e.status!=='Planned').map(exSpan).filter(x=>x&&x.s<y1&&x.z>=y0).sort((a,b)=>a.s-b.s);
  return `${exPick(ys)}<p class="hint">Dashed bars use approximate or missing dates.</p><div class="ex-river"><div class="ex-row"><span></span><div class="ex-months">${'JFMAMJJASOND'.split('').map(m=>`<i>${m}</i>`).join('')}</div></div>${l.map(x=>`<div class="ex-row">${xlink(x.e)}<div class="ex-track"><i class="${x.rough?'rough':''}" style="left:${pc(x.s)}%;width:${Math.max(.6,pc(x.z+864e5)-pc(x.s))}%;background:hsl(${hue(x.e.type)} 45% 48%)"></i></div></div>`).join('')}</div>`;
}
const exDone=()=>entries.filter(e=>e.status==='Finished'&&yearOf(e)===exS.year);
function exPoster(){
  const ys=exYears();if(!ys.length)return exEmpty('No dated titles yet.');
  setTimeout(exPaint,0);
  return `<div class="tools">${exPick(ys)}${exBtn('save','Save image','','primary')}</div><canvas id="exCanvas" class="ex-poster"></canvas>`;
}
function exPaint(){
  const c=$('#exCanvas');if(!c)return;const l=exDone(),cols=Math.max(3,Math.ceil(Math.sqrt(l.length*1.3))),w=1200/cols,h=w*1.5;
  c.width=1200;c.height=Math.ceil(l.length/cols)*h+110;const x=c.getContext('2d');
  const cs=getComputedStyle(document.body),v=n=>cs.getPropertyValue(n).trim();x.fillStyle=v('--bg');x.fillRect(0,0,c.width,c.height);x.fillStyle=v('--fg');x.font='600 48px '+(v('--f-display')||'serif');x.fillText(`${exS.year} · ${l.length} finished`,30,70);
  l.forEach((e,i)=>{const px=i%cols*w,py=110+Math.floor(i/cols)*h;
    const text=()=>{x.fillStyle=`hsl(${hue(e.type)} 35% 30%)`;x.fillRect(px+3,py+3,w-6,h-6);x.fillStyle='#fff';x.font=`${Math.max(11,w/11)}px sans-serif`;x.fillText(e.title,px+10,py+h/2,w-20)};
    text();
    /* only same-origin covers: a remote image would taint the canvas and block saving */
    if(e.cover&&new URL(e.cover,location.href).origin===location.origin){const im=new Image();im.onload=()=>x.drawImage(im,px+3,py+3,w-6,h-6);im.src=e.cover}
  });
}
function exNewGuess(){
  const l=entries.filter(e=>e.cover&&e.status!=='Planned');if(l.length<6){exS.g=null;return}
  const six=exMix(l).slice(0,6);exS.g={id:six[0].id,opts:exMix(six).map(e=>e.id),wrong:[],won:false};
}
function exGuess(){
  const g=exS.g,e=g&&live(g.id);
  if(!e)return `${exBtn('new','Start','','primary')}${exEmpty('Needs at least six titles with covers that are not Planned.')}`;
  const over=g.won||g.wrong.length>=5,blur=over?0:[22,16,11,7,4][g.wrong.length];
  return `<div class="ex-guess"><div style="filter:blur(${blur}px)">${cover(e,true,true)}</div></div><div class="tools">${g.opts.map(live).filter(Boolean).map(o=>`<button type="button" class="btn" data-ex="guess" data-v="${esc(o.id)}" ${over||g.wrong.includes(o.id)?'disabled':''}>${esc(o.title)}</button>`).join('')}</div>${over?`<p>${g.won?'Correct':'Out of guesses'}: ${xlink(e)}</p>${exBtn('new','Next cover','','primary')}`:''}`;
}
function exCapsule(){
  if(!exS.caps){API('capsules').then(c=>{exS.caps=c;render()},()=>toast('Could not load the capsules.','Retry',render));return exEmpty('Loading…')}
  const caps=exS.caps,all=entries.map(e=>({e,c:caps[e.id]})).filter(x=>x.c),open=entries.filter(e=>!caps[e.id]&&(e.status==='In progress'||e.status==='Planned')).sort((a,b)=>a.title.localeCompare(b.title));
  return `<div class="f"><label for="exCapT">Title</label><select class="field" id="exCapT">${open.map(e=>`<option value="${esc(e.id)}">${esc(e.title)}</option>`).join('')}</select></div><div class="f"><label for="exCapX">Your prediction</label><textarea class="field" id="exCapX" rows="3" maxlength="1000"></textarea></div>${exBtn('seal','Seal it','','primary')}
  <ul class="xlist">${all.map(({e,c})=>`<li><div class="xt">${xlink(e)}<span class="muted">Sealed ${esc(c.d)}${isDone(e)?'':' · opens when you finish or drop it'}</span>${isDone(e)?`<div class="xquote">${esc(c.x)}</div>`:''}</div></li>`).join('')}</ul>`;
}
function vExtras(){
  const ys=exYears();if(!ys.includes(exS.year))exS.year=ys[0]||0;
  const f={series:exSeries,draw:exDraw,river:exRiver,poster:exPoster,guess:exGuess,capsule:exCapsule}[exS.tab];
  return `<div class="libswitch ex-tabs" role="group" aria-label="Extras">${exTabs.map(([k,l])=>exBtn('tab',l,k,k===exS.tab?'sm primary':'sm')).join('')}</div><div class="panel"><h3>${exTabs.find(t=>t[0]===exS.tab)[1]}</h3>${f()}</div>`;
}
document.addEventListener('change',ev=>{if(ev.target.id==='exYear'){exS.year=+ev.target.value;render()}});
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-ex]');if(!b)return;const a=b.dataset.ex,v=b.dataset.v;
  if(a==='open')return openTitle(v);
  if(a==='save'){const c=$('#exCanvas');return c.toBlob(o=>{const l=document.createElement('a');l.href=URL.createObjectURL(o);l.download=`mediavault-${exS.year}.png`;l.click();setTimeout(()=>URL.revokeObjectURL(l.href),1000)})}
  if(a==='tab'){exS.tab=v;exS.caps=null}
  if(a==='draw')exS.draw=exMix(entries.filter(e=>e.status==='Planned')).slice(0,3).map(e=>e.id);
  if(a==='new')exNewGuess();
  if(a==='guess'&&exS.g){if(v===exS.g.id)exS.g.won=true;else exS.g.wrong.push(v)}
  if(a==='seal'){
    const id=$('#exCapT').value,x=$('#exCapX').value.trim();
    if(demo)return toast('Add your own titles first.');
    if(!id||!x)return toast('Pick a title and write something.');
    API('capsules',{method:'POST',body:JSON.stringify({id,x,d:TODAY})}).then(()=>{exS.caps[id]={x,d:TODAY};toast('Sealed.');render()},()=>toast('Not sealed: the server could not be reached.'));
    return;  /* no redraw until the server has it, so the text is not lost */
  }
  render();
});

/* ---------- "Where was I?": a short recap written by the local model from this title's own logs ---------- */
function tRecap(e){
  if(!aiChat||demo)return '';
  return `<div class="panel" style="margin-bottom:14px"><h3>Where was I?</h3><div id="recapOut" aria-live="polite"><p class="hint">A short reminder written by your local model from this title's progress, sessions, journal and notes.</p><button type="button" class="btn" data-recap="${esc(e.id)}">Remind me</button></div></div>`;
}
async function recapRun(id,fresh){
  const out=$('#recapOut');if(!out)return;
  out.innerHTML='<p class="hint" role="status">Writing it now. The first request after a quiet spell can take a minute while the model loads.</p>';
  let html;
  try{
    const r=await API('ai/recap?id='+encodeURIComponent(id)+(fresh?'&fresh=1':''));
    html=r.text?`<p>${esc(r.text)}</p><p class="hint">Written by ${esc(r.model||'your model')} on this server from your own logs, so it can be wrong. <button type="button" class="btn sm ghost" data-recap="${esc(id)}" data-fresh="1">Write it again</button></p>`
      :'<p class="hint">Nothing is logged for this title yet. Add a session or a journal note and there will be something to recap.</p>';
  }catch(er){
    html=`<p class="hint">The model did not answer: ${esc(er.message||'error')} <button type="button" class="btn sm ghost" data-recap="${esc(id)}">Try again</button></p>`;
  }
  const box=$('#recapOut');if(box&&detId===id)box.innerHTML=html;
}

/* ---------- "Why it fits" (Tonight picker) and "Ask" (plain-language filters), both written by the local model ---------- */
async function whyRun(id,tm,h){
  const out=$('#nxWhy');if(!out)return;
  out.innerHTML='<p class="hint" role="status">Working out why. The first request after a quiet spell can take a minute.</p>';
  let html;
  try{
    const r=await API('ai/why?id='+encodeURIComponent(id)+'&time='+encodeURIComponent(tm||0)+'&hours='+encodeURIComponent(h||0));
    html=`<p>${esc(r.text)}</p><p class="hint">Written by ${esc(r.model||'your model')} from your library. The pick itself is random, so this is a reason it could suit you, not a recommendation.</p>`;
  }catch(er){html=`<p class="hint">The model did not answer: ${esc(er.message||'error')}</p>`}
  const box=$('#nxWhy');if(box&&nxCur===id)box.innerHTML=html;
}
function askDialog(){
  if(demo){toast('Ask needs your real library. Add a title first.');return}
  openDlg('Ask your library','<p class="hint" style="margin-top:0">Say what you want to see, for example “planned anime I added over a year ago” or “my best finished games”. The model turns it into the filters on this page. Nothing in your library changes.</p><input class="field" id="askTx" maxlength="200" placeholder="What do you want to see?" aria-label="What do you want to see" style="width:100%"><div class="tools" style="margin-top:12px"><button type="button" class="btn primary" data-ask-go>Show</button></div><p class="hint" id="askMsg" role="status" aria-live="polite"></p>');
  setTimeout(()=>{const i=$('#askTx');if(i)i.focus()},50);
}
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.id==='askTx'){ev.preventDefault();askRun()}});
async function askRun(){
  const q=(($('#askTx')||{}).value||'').trim();if(!q)return;
  const msg=$('#askMsg'),btn=$('[data-ask-go]');if(btn)btn.disabled=true;
  if(msg)msg.textContent='Working it out. The first request after a quiet spell can take a minute.';
  try{
    const r=await API('ai/filter?q='+encodeURIComponent(q)),f=r.filters||{};
    if(!(f.type||f.status||f.tag||f.rated||f.age||f.q||(f.sort&&f.sort!=='recent'))){
      if(msg)msg.textContent='I could not turn that into filters.'+(r.unsupported?' Not something the filters can do: '+r.unsupported+'.':' Try naming a type, a status or a list.');
      if(btn)btn.disabled=false;return;
    }
    const prev={...F};
    Object.assign(F,{q:f.q||'',type:f.type||'',status:f.status||'',tag:f.tag||'',date:'',rated:f.rated||'',age:+f.age||0,sort:f.sort||'recent',ai:!!(aiOn&&f.q)});
    const parts=[f.type,f.status,f.tag,f.rated?'unrated':'',f.age?`planned ${f.age}+ months`:'',f.q?`“${f.q}”${F.ai?' by meaning':''}`:'',f.sort?`sorted: ${f.sort}`:''].filter(Boolean);
    closeDlg();
    if(view!=='library')goTo('library');else render();
    if(F.ai)aiRun();
    toast('Showing: '+parts.join(' · ')+(r.unsupported?`. Could not apply: ${r.unsupported}`:''),'Undo',()=>{Object.assign(F,prev);render()});
  }catch(er){
    if(msg)msg.textContent='The model did not answer: '+(er.message||'error');
    if(btn)btn.disabled=false;
  }
}

/* ---------- chat with the library: a floating avatar and a small panel, answered by the local model (read-only) ---------- */
let chatOpen=false,chatBusy=false,chatAbort=null,chatMsgs=[],chatMood='neutral',aiName='Archivist',aiAvatar={};
function skinNow(){return document.documentElement.dataset.skin||'nier'}   /* the skin decides which avatar pictures and which personality the assistant uses */
function aiStatusLoad(){
  API('ai/status?skin='+encodeURIComponent(skinNow())).then(s=>{
    aiOn=!!(s.enabled&&s.indexed>0);aiChat=!!(s.enabled&&s.chat);aiName=s.name||aiName;aiAvatar=s.avatar||{};
    chatMount();chatRefresh();
    if((aiOn||aiChat)&&view==='library'&&!$('[data-ai]')&&!$('[data-ask]')&&document.activeElement!==$('#q'))render();
    if(aiChat&&view==='title'&&!$('#recapOut'))render();
  }).catch(()=>{});
}
try{new MutationObserver(()=>{if(aiChat)aiStatusLoad()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-skin']})}catch(e){}
function chatRefresh(){
  const f=$('#chatFab');if(!f)return;
  f.setAttribute('aria-label','Chat with '+aiName);
  const p=$('#chatPanel');if(p)p.setAttribute('aria-label','Chat with '+aiName);
  const n=$('#chatName');if(n)n.textContent=aiName;
  chatSetMood(chatMood);chatRender();
}
function avatarHtml(mood){
  const src=aiAvatar[mood]||aiAvatar.neutral;   /* the person's own pictures in data/avatar/, else the drawn one below */
  if(src)return `<img class="av-img" src="${esc(src)}" alt="">`;
  const eyes={
    neutral:'<g class="av-eyes"><ellipse class="av-e" cx="25" cy="38" rx="2.2" ry="2.8"/><ellipse class="av-e" cx="39" cy="38" rx="2.2" ry="2.8"/></g>',
    thinking:'<g class="av-eyes"><circle class="av-e" cx="27" cy="36" r="2.4"/><circle class="av-e" cx="41" cy="36" r="2.4"/></g>',
    happy:'<path class="av-line" d="M20 39q4-6 8 0M36 39q4-6 8 0"/>',
    sorry:'<ellipse class="av-e" cx="25" cy="39" rx="2.2" ry="2.8"/><ellipse class="av-e" cx="39" cy="39" rx="2.2" ry="2.8"/><path class="av-line" d="M20 35l8-3M44 35l-8-3"/>'
  }[mood]||'';
  const mouth={neutral:'M28 47q4 3 8 0',thinking:'M28 48h8',happy:'M26 45q6 8 12 0',sorry:'M27 50q5-4 10 0'}[mood]||'M28 47q4 3 8 0';
  const extra=mood==='happy'?'<ellipse class="av-blush" cx="21" cy="44" rx="3.5" ry="2"/><ellipse class="av-blush" cx="43" cy="44" rx="3.5" ry="2"/>'
    :mood==='thinking'?'<circle class="av-dot" cx="52" cy="14" r="1.6"/><circle class="av-dot" cx="56" cy="9" r="2.1"/><circle class="av-dot" cx="60" cy="3.5" r="2.6"/>':'';
  return `<svg class="av-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><ellipse class="av-face" cx="32" cy="37" rx="18" ry="19"/><path class="av-hair" d="M12 36C10 17 21 6 33 6c12 0 21 11 19 30-4-8-9-13-20-13S16 28 12 36z"/>${eyes}<path class="av-line" d="${mouth}"/>${extra}</svg>`;
}
function chatMount(){
  if(!aiChat||demo||$('#chatFab'))return;
  const n=esc(aiName);
  document.body.insertAdjacentHTML('beforeend',`<button type="button" id="chatFab" class="chat-fab" aria-label="Chat with ${n}" aria-expanded="false" aria-controls="chatPanel">${avatarHtml('neutral')}</button>
<section id="chatPanel" class="chat-panel" role="dialog" aria-label="Chat with ${n}" hidden>
  <header class="chat-head"><div id="chatAv" class="chat-av">${avatarHtml('neutral')}</div><div class="chat-title"><b id="chatName">${n}</b><span>Local model on this server. Read-only.</span></div><button type="button" class="btn sm ghost" data-chat-new>New chat</button><button type="button" class="btn sm ghost" data-chat-close aria-label="Close chat">&times;</button></header>
  <div id="chatLog" class="chat-log" role="log" aria-live="polite"></div>
  <div class="chat-in"><textarea id="chatTx" class="field" rows="2" maxlength="800" placeholder="Ask about your library, or just chat" aria-label="Message"></textarea><button type="button" class="btn primary" data-chat-send>Send</button></div>
</section>`);
  chatRender();chatLoad();
}
function chatToggle(open){
  chatOpen=open===undefined?!chatOpen:open;
  const p=$('#chatPanel'),f=$('#chatFab');if(!p||!f)return;
  p.hidden=!chatOpen;f.setAttribute('aria-expanded',String(chatOpen));
  if(chatOpen){chatRender();chatLoad();setTimeout(()=>{const t=$('#chatTx');if(t)t.focus()},30)}else f.focus();
}
function chatSetMood(m){chatMood=m;const a=$('#chatAv'),f=$('#chatFab');if(a)a.innerHTML=avatarHtml(m);if(f)f.innerHTML=avatarHtml(m)}
function chatRender(){
  const log=$('#chatLog');if(!log)return;
  const html=t=>esc(t).replace(/\n/g,'<br>');
  const hello=`<div class="chat-msg bot">Hi, I'm ${esc(aiName)}. Ask me about your library, or just chat. I can see the titles that match what you say, but I can't change anything.</div>`;
  const rows=chatMsgs.map(m=>{
    if(m.role==='user')return `<div class="chat-msg me">${html(m.text)}</div>`;
    const src=(m.sources||[]).length?`<div class="chat-src">${m.sources.map(s=>`<button type="button" class="btn sm" data-open="${esc(s.id)}" title="${esc(s.type)} · ${esc(s.status)}">${esc(s.title)}</button>`).join('')}</div>`:'';
    return `<div class="chat-msg bot${m.err?' err':''}"${m.live?' id="chatLive"':''}>${html(m.text)}${m.stopped?' <span class="hint">(stopped)</span>':''}${src}</div>`;
  }).join('');
  const wait=chatBusy&&!chatMsgs.some(m=>m.live)?'<div class="chat-msg bot" role="status">Thinking. The first message after a quiet spell can take a minute while the model loads.</div>':'';
  log.innerHTML=hello+rows+wait;log.scrollTop=log.scrollHeight;
}
function chatLoad(){  /* the conversation lives on the server, so the phone and the desktop continue the same one */
  API('chat/history').then(r=>{if(!chatBusy){chatMsgs=r.messages||[];chatRender()}}).catch(()=>{});
}
function chatSave(){API('chat/history',{method:'POST',body:JSON.stringify({messages:chatMsgs})}).catch(()=>{})}
function chatSendLabel(){const b=$('[data-chat-send]');if(b)b.textContent=chatBusy?'Stop':'Send'}
function chatStop(){if(chatAbort)chatAbort.abort()}
async function chatSend(){
  const tx=$('#chatTx');if(!tx||chatBusy)return;
  const text=tx.value.trim();if(!text)return;
  tx.value='';chatMsgs.push({role:'user',text});chatBusy=true;chatSetMood('thinking');chatRender();chatSendLabel();
  const live={role:'assistant',text:'',sources:[],live:true};
  let done=null,failed=null;
  chatAbort=new AbortController();
  const line=l=>{  /* one line of the answer: {"start"}, {"delta"}, {"done"} or {"error"} */
    if(!l.trim())return;
    const o=JSON.parse(l);
    if(o.delta){
      if(!chatMsgs.includes(live)){chatMsgs.push(live);chatSetMood('neutral');chatRender()}
      live.text+=o.delta;
      const el=$('#chatLive'),log=$('#chatLog');
      if(el&&log){const stick=log.scrollHeight-log.scrollTop-log.clientHeight<60;el.innerHTML=esc(live.text).replace(/\n/g,'<br>');if(stick)log.scrollTop=log.scrollHeight}
    }else if(o.done)done=o;else if(o.error)failed=o.error;
  };
  try{
    const res=await fetch('/api/ai/chat',{method:'POST',signal:chatAbort.signal,headers:{'X-MV':'1','Content-Type':'application/json'},
      body:JSON.stringify({stream:true,skin:skinNow(),messages:chatMsgs.filter(m=>!m.err).map(m=>({role:m.role,content:m.text}))})});
    if(!res.ok){const t=await res.text();throw new Error(t.slice(0,200)||res.statusText)}
    const ct=res.headers.get('Content-Type')||'';
    if(!ct.includes('ndjson')){const r=await res.json();if(!r.text)throw new Error('chat is switched off on the server');line(JSON.stringify({delta:r.text}));done=r}  /* an older server answers in one piece */
    else if(res.body&&res.body.getReader){
      const rd=res.body.getReader(),dec=new TextDecoder();let buf='';
      for(;;){
        const {value,done:fin}=await rd.read();if(fin)break;
        buf+=dec.decode(value,{stream:true});
        let i;while((i=buf.indexOf('\n'))>=0){line(buf.slice(0,i));buf=buf.slice(i+1)}
      }
      line(buf);
    }else (await res.text()).split('\n').forEach(line);
    if(failed)throw new Error(failed);
    if(!live.text)throw new Error('the model returned nothing');
    live.sources=(done&&done.sources)||[];
    chatSetMood(/!\s*$|\b(glad|great|love|nice|enjoy)\b/i.test(live.text)?'happy':'neutral');
  }catch(er){
    if(er.name==='AbortError'){
      if(chatMsgs.includes(live))live.stopped=true;
      chatSetMood('neutral');
    }else{
      if(chatMsgs.includes(live)&&live.text)live.stopped=true;  /* what arrived stays, marked as cut short */
      chatMsgs.push({role:'assistant',text:'The model did not answer: '+(er.message||'error'),err:true});
      chatSetMood('sorry');
    }
  }
  live.live=false;chatAbort=null;chatBusy=false;
  if(chatMsgs.length>40)chatMsgs=chatMsgs.slice(-40);
  chatSendLabel();chatRender();chatSave();
}
document.addEventListener('keydown',ev=>{
  if(ev.target.id==='chatTx'&&ev.key==='Enter'&&!ev.shiftKey&&!ev.isComposing){ev.preventDefault();if(!chatBusy)chatSend()}
  else if(ev.key==='Escape'&&chatOpen&&ev.target.closest&&ev.target.closest('#chatPanel'))chatToggle(false);
});

/* ---------- franchise hub: every franchise with its progress, score, time and what is next ---------- */
let fhSort='size',fhQ='',fhOnly=false;const fhOpen=new Set();
const FH_SORTS=[['size','Biggest'],['left','Most still to do'],['done','Most finished'],['score','Highest score'],['recent','Recently active'],['name','A to Z']];
function fhBuild(list,sess,sort,q,onlyLeft){
  const mins=sessMinutes(sess),last=new Map();
  sess.forEach(s=>{if((s.d||'')>(last.get(s.e)||''))last.set(s.e,s.d)});
  const g=new Map();
  list.forEach(e=>{const n=String(e.franchise||'').trim(),k=foldT(n);if(!k)return;let x=g.get(k);if(!x){x={key:k,name:n,list:[]};g.set(k,x)}x.list.push(e)});
  let out=[...g.values()].map(x=>{
    const l=x.list.slice().sort((a,b)=>((yearOf(a)||9999)-(yearOf(b)||9999))||String(a.title).localeCompare(String(b.title)));
    const by=s=>l.filter(e=>e.status===s).length;
    const sc=l.filter(e=>e.status==='Finished'&&hasScore(e)).map(e=>+e.score).filter(v=>isFinite(v));
    const types={};l.forEach(e=>{types[e.type]=(types[e.type]||0)+1});
    const act=l.reduce((a,e)=>{const d=[String(e.updated||'').slice(0,10),last.get(e.id)||''].sort().pop();return d>a?d:a},'');
    return {key:x.key,name:x.name,list:l,n:l.length,fin:by('Finished'),prog:by('In progress'),hold:by('On hold'),dnf:by('DNF'),plan:by('Planned'),
      avg:sc.length?sc.reduce((a,b)=>a+b,0)/sc.length:null,hours:l.reduce((a,e)=>a+(mins.get(e.id)||0),0)/60,types,active:act,
      next:l.find(e=>e.status==='In progress')||l.find(e=>e.status==='Planned'||e.status==='On hold')||null};
  });
  const left=x=>x.prog+x.hold+x.plan;
  if(onlyLeft)out=out.filter(x=>left(x)>0);
  const fq=foldT(q);if(fq)out=out.filter(x=>x.key.includes(fq)||x.list.some(e=>foldT(e.title).includes(fq)));
  const cmp={size:(a,b)=>b.n-a.n,left:(a,b)=>left(b)-left(a),done:(a,b)=>b.fin-a.fin,score:(a,b)=>(b.avg??-1)-(a.avg??-1),
    recent:(a,b)=>a.active<b.active?1:a.active>b.active?-1:0,name:(a,b)=>a.name.localeCompare(b.name)}[sort]||((a,b)=>b.n-a.n);
  return out.sort((a,b)=>cmp(a,b)||a.name.localeCompare(b.name));
}
function fhCard(x){
  const open=fhOpen.has(x.key),seg=(n,c)=>n?`<i style="width:${n/x.n*100}%;background:var(${c})"></i>`:'';
  const thumbs=x.list.filter(e=>e.cover).slice(0,4).map(e=>`<img class="fh-th" src="${esc(e.cover)}" alt="" loading="lazy" decoding="async" data-cv>`).join('')||`<span class="fh-th"></span>`;
  const types=Object.entries(x.types).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="chip" style="--h:${hue(k)}">${esc(k)}${v>1?' ×'+v:''}</span>`).join('');
  const facts=`${x.n} title${x.n===1?'':'s'} · ${x.fin} finished${x.avg!=null?` · average ${x.avg.toFixed(1)}/10`:''}${x.hours>=1?` · ${Math.round(x.hours*10)/10} h logged`:''}`;
  const next=x.next?`Next up: ${xlink(x.next)} ${pill(x.next.status)}`:(x.fin===x.n?'Everything here is finished.':'Nothing here to start.');
  const rows=open?`<ul class="xlist fh-list">${x.list.map(e=>`<li><div class="xt">${xlink(e)}<span class="muted">${esc(e.type)}${yearOf(e)?' · '+yearOf(e):''}${e.progress&&e.status!=='Finished'?' · '+esc(e.progress):''}</span></div>${hasScore(e)?`<span class="num">${(+e.score).toFixed(1)}</span>`:''}${pill(e.status)}</li>`).join('')}</ul>`:'';
  return `<section class="panel fh-card" aria-label="${esc(x.name)}"><div class="fh-top"><div class="fh-thumbs">${thumbs}</div><div><h3>${esc(x.name)}</h3><p class="hint">${facts}</p></div></div>
    <div class="fh-bar" role="img" aria-label="${x.fin} of ${x.n} finished${x.prog?', '+x.prog+' in progress':''}">${seg(x.fin,'--good')}${seg(x.prog,'--info')}${seg(x.hold,'--warn')}${seg(x.dnf,'--bad')}</div>
    <div class="tools">${types}</div><p class="hint">${next}</p>
    <div class="tools"><button type="button" class="btn sm" data-fh="${esc(x.key)}" aria-expanded="${open}">${open?'Hide titles':'Show titles'}</button><button type="button" class="btn sm" data-mp="f:${esc(x.key)}">Map</button></div>${rows}</section>`;
}
function vFranchises(){
  return `${demoBanner()}<div class="tools" style="margin-bottom:12px"><input class="field" id="fhQ" type="search" placeholder="Find a franchise or a title" value="${esc(fhQ)}" aria-label="Find a franchise or a title" style="flex:1;min-width:160px">
    <select class="field" id="fhSort" aria-label="Sort franchises">${FH_SORTS.map(([k,l])=>`<option value="${k}"${k===fhSort?' selected':''}>${l}</option>`).join('')}</select>
    <label class="hint" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="fhOnly"${fhOnly?' checked':''}> Only with titles left</label></div><div id="fhBody"></div>`;
}
function fillFranchises(){
  const box=$('#fhBody');if(!box)return;
  const all=fhBuild(entries,sessions,fhSort,'',false),list=fhBuild(entries,sessions,fhSort,fhQ,fhOnly);
  const inFr=entries.filter(e=>String(e.franchise||'').trim()).length,rest=entries.length-inFr;
  const head=`<p class="hint">${all.length} franchise${all.length===1?'':'s'}. ${inFr} of ${entries.length} titles belong to one.${rest>0&&!demo?` <button type="button" class="btn sm ghost" data-act="fr-suggest">Suggest franchises for the rest</button>`:''}</p>`;
  box.innerHTML=head+(list.length?`<div class="fh-grid">${list.map(fhCard).join('')}</div>`
    :`<div class="empty"><b>${all.length?'No franchise matches':'No franchises yet'}</b>${all.length?'Try a different search, or switch off the filter.':'Give titles a franchise name on their page, or use “Suggest franchises”.'}</div>`);
}
document.addEventListener('input',ev=>{if(ev.target.id==='fhQ'){fhQ=ev.target.value;fillFranchises()}});
document.addEventListener('change',ev=>{if(ev.target.id==='fhSort'){fhSort=ev.target.value;fillFranchises()}else if(ev.target.id==='fhOnly'){fhOnly=ev.target.checked;fillFranchises()}});
{
  const at=NAV.findIndex(n=>n[0]==='library')+1;
  NAV.splice(at||NAV.length,0,['franchises','Franchises','<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17.5l9 5 9-5"/>']);
  Object.assign(VIEWS,{franchises:vFranchises});
  Object.assign(INFO,{franchises:['Franchises','Every franchise with its progress, score and what to start next.']});
}

/* ---------- relationship map: the links between titles in your library, for one franchise or around one title ---------- */
let mpKey='',mpLabels=true,mpZoom=1;
const MP_DIRECT={SEQUEL:1,ADAPTATION:1,SPIN_OFF:1};                              /* the arrow runs from the earlier work to the later one */
const MP_FLIP={PREQUEL:'SEQUEL',SOURCE:'ADAPTATION',PARENT:'SPIN_OFF'};          /* stored from the later work's side: turned round here */
function mpBuild(list,key){
  const by=new Map(list.map(e=>[e.id,e])),links=[],seen=new Set(),adj=new Map();
  list.forEach(e=>(e.links||[]).forEach(l=>{
    const [t,id]=String(l).split('|');if(!t||!id||id===e.id||!by.has(id))return;
    let a=e.id,b=id,type=t;if(MP_FLIP[t]){a=id;b=e.id;type=MP_FLIP[t]}
    const k=MP_DIRECT[type]?[a,b,type].join('|'):[a<b?a:b,a<b?b:a,type].join('|');   /* the same link stored from both ends counts once */
    if(seen.has(k))return;seen.add(k);links.push({a,b,type});
  }));
  const nb=(x,y)=>{if(!adj.has(x))adj.set(x,new Set());adj.get(x).add(y)};
  links.forEach(l=>{nb(l.a,l.b);nb(l.b,l.a)});
  const order=(a,b)=>((yearOf(a)||9999)-(yearOf(b)||9999))||String(a.title).localeCompare(String(b.title));
  let members=[],name='',hops=1;
  if(key.startsWith('f:')){members=list.filter(e=>foldT(e.franchise||'')===key.slice(2)).sort(order);name=members[0]?String(members[0].franchise).trim():''}
  else if(key.startsWith('e:')&&by.has(key.slice(2))){
    const e=by.get(key.slice(2));name=e.title;
    if(String(e.franchise||'').trim()){members=list.filter(x=>foldT(x.franchise||'')===foldT(e.franchise)).sort(order);name=String(e.franchise).trim()}
    else{members=[e];hops=2}
  }
  const capped=members.length>80;members=members.slice(0,80);
  const inSet=new Set(members.map(e=>e.id)),outer=new Set();let frontier=[...inSet];
  for(let h=0;h<hops;h++){const nxt=[];frontier.forEach(id=>(adj.get(id)||[]).forEach(n=>{if(!inSet.has(n)&&inSet.size<100){inSet.add(n);outer.add(n);nxt.push(n)}}));frontier=nxt}
  const nodes=[...inSet].map(id=>by.get(id)).map(e=>({id:e.id,title:e.title,type:e.type,status:e.status,score:hasScore(e)?+e.score:null,out:outer.has(e.id)}));
  const edges=links.filter(l=>inSet.has(l.a)&&inSet.has(l.b));
  const par=new Map(nodes.map(n=>[n.id,n.id])),root=x=>{while(par.get(x)!==x){par.set(x,par.get(par.get(x)));x=par.get(x)}return x};
  edges.forEach(l=>par.set(root(l.a),root(l.b)));
  const hubEdges=[],done=new Set();
  if(nodes.length>1)nodes.forEach(n=>{const r=root(n.id);if(!done.has(r)){done.add(r);hubEdges.push({a:'hub',b:n.id,type:'HUB'})}});   /* one dashed line per cluster keeps the franchise together */
  const showHub=hubEdges.length>1;   /* a single connected cluster needs no hub */
  return {name,capped,nodes:showHub?[{id:'hub',hub:true,title:name,type:'',status:''}].concat(nodes):nodes,edges:edges.concat(showHub?hubEdges:[]),real:edges.length};
}
function mpLayout(nodes,edges){
  const n=nodes.length,S=Math.max(520,Math.sqrt(n)*150),W=S*1.4,H=S,pos=new Map(),ids=nodes.map(x=>x.id);
  nodes.forEach((nd,i)=>{const a=i/Math.max(1,n)*Math.PI*2+0.5,r=nd.hub||n<2?0:Math.min(W,H)*0.33;pos.set(nd.id,{x:W/2+Math.cos(a)*r,y:H/2+Math.sin(a)*r})});
  if(n<2)return {pos,W,H};
  const k=Math.sqrt(W*H/n)*0.8;let t=W/8;
  for(let it=0;it<300;it++){
    const d=new Map(ids.map(id=>[id,{x:0,y:0}]));
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      const p=pos.get(ids[i]),q=pos.get(ids[j]);let dx=p.x-q.x,dy=p.y-q.y,dist=Math.hypot(dx,dy);
      if(dist<0.01){dx=(i%2?1:-1)*0.1;dy=0.1;dist=Math.hypot(dx,dy)}
      const f=k*k/dist,ux=dx/dist,uy=dy/dist,a=d.get(ids[i]),b=d.get(ids[j]);a.x+=ux*f;a.y+=uy*f;b.x-=ux*f;b.y-=uy*f;
    }
    edges.forEach(e=>{
      const p=pos.get(e.a),q=pos.get(e.b);if(!p||!q)return;
      const dx=p.x-q.x,dy=p.y-q.y,dist=Math.max(0.01,Math.hypot(dx,dy)),f=dist*dist/k*(e.type==='HUB'?0.35:1),ux=dx/dist,uy=dy/dist,a=d.get(e.a),b=d.get(e.b);
      a.x-=ux*f;a.y-=uy*f;b.x+=ux*f;b.y+=uy*f;
    });
    ids.forEach(id=>{
      const p=pos.get(id),v=d.get(id);v.x+=(W/2-p.x)*0.02;v.y+=(H/2-p.y)*0.02;
      const m=Math.hypot(v.x,v.y)||1,s=Math.min(m,t)/m;
      p.x=Math.min(W-30,Math.max(30,p.x+v.x*s));p.y=Math.min(H-30,Math.max(30,p.y+v.y*s));
    });
    t=Math.max(0.5,t*0.985);
  }
  return {pos,W,H};
}
function sessMinutes(sess){const m=new Map();   /* minutes logged per title, counting only sessions in minutes or hours */
  sess.forEach(s=>{const n=+s.n;if(n>0&&(s.u==='min'||s.u==='h'))m.set(s.e,(m.get(s.e)||0)+(s.u==='h'?n*60:n))});return m}
function mpSvg(m,lay,labels,mins){
  const rad=nd=>nd.hub?11:9+Math.min(8,Math.round(Math.sqrt((mins.get(nd.id)||0)/60)*1.2)),P=id=>lay.pos.get(id),by=new Map(m.nodes.map(n=>[n.id,n]));
  const xs=[...lay.pos.values()].map(p=>p.x),ys=[...lay.pos.values()].map(p=>p.y),pad=70;
  const x0=Math.min(...xs)-pad,y0=Math.min(...ys)-pad,w=Math.max(...xs)-Math.min(...xs)+pad*2,h=Math.max(...ys)-Math.min(...ys)+pad*2;
  const showEdgeLabels=labels&&m.real<=24,trunc=s=>{s=String(s);return s.length>24?s.slice(0,23)+'…':s};
  const lines=m.edges.map(l=>{
    const p=P(l.a),q=P(l.b);if(!p||!q)return '';
    const dx=q.x-p.x,dy=q.y-p.y,len=Math.max(1,Math.hypot(dx,dy)),ux=dx/len,uy=dy/len,dir=MP_DIRECT[l.type];
    const ra=rad(by.get(l.a)),rb=rad(by.get(l.b)),x1=p.x+ux*(dir?ra+1:0),y1=p.y+uy*(dir?ra+1:0),x2=q.x-ux*(dir?rb+3:0),y2=q.y-uy*(dir?rb+3:0);
    const cls=l.type==='HUB'?'mp-edge hub':'mp-edge',lab=showEdgeLabels&&l.type!=='HUB'?`<text class="mp-elab" x="${((p.x+q.x)/2).toFixed(1)}" y="${((p.y+q.y)/2-4).toFixed(1)}" text-anchor="middle">${esc(REL_LABEL[l.type]||l.type)}</text>`:'';
    return `<line class="${cls}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"${dir?' marker-end="url(#mpArr)"':''}/>${lab}`;
  }).join('');
  const nodes=m.nodes.map(nd=>{
    const p=P(nd.id),r=rad(nd),at=`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`;
    if(nd.hub)return `<g class="mp-hubn" transform="${at}"><rect class="mp-hub" x="-8" y="-8" width="16" height="16" transform="rotate(45)"/><text class="mp-t" y="26">${esc(trunc(nd.title))}</text></g>`;
    const tip=`${nd.title} · ${nd.type} · ${nd.status}${nd.score!=null?' · '+nd.score.toFixed(1)+'/10':''}${nd.out?' · outside this franchise':''}`;
    return `<g class="mp-node${nd.out?' out':''}" transform="${at}" data-open="${esc(nd.id)}" tabindex="0" role="link" aria-label="${esc(tip)}"><title>${esc(tip)}</title><circle class="mp-c" data-s="${esc(nd.status)}" r="${r}"/>${labels?`<text class="mp-t" y="${r+13}" text-anchor="middle">${esc(trunc(nd.title))}</text>`:''}</g>`;
  }).join('');
  return `<svg class="mp-svg" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" role="group" aria-label="Map of ${esc(m.name)}" style="width:${mpZoom*100}%"><defs><marker id="mpArr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="mp-arrow" d="M0 0L10 5L0 10z"/></marker></defs>${lines}${nodes}</svg>`;
}
function mpOptions(){
  const around=mpKey.startsWith('e:')&&live(mpKey.slice(2))?[[mpKey,'Around “'+live(mpKey.slice(2)).title+'”']]:[];
  return around.concat(fhBuild(entries,[],'size','',false).filter(x=>x.n>=2||x.list.some(e=>(e.links||[]).length)).map(x=>['f:'+x.key,`${x.name} (${x.n})`]));
}
function vMap(){
  const opts=mpOptions();if(!mpKey||!opts.some(o=>o[0]===mpKey))mpKey=(opts[0]||[''])[0];
  return `${demoBanner()}<div class="tools" style="margin-bottom:12px"><button type="button" class="btn sm ghost" data-mp-back>← Franchises</button>
    <select class="field" id="mpSel" aria-label="Which franchise" style="flex:1;min-width:180px">${opts.map(([k,l])=>`<option value="${esc(k)}"${k===mpKey?' selected':''}>${esc(l)}</option>`).join('')}</select>
    <label class="hint" style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="mpLab"${mpLabels?' checked':''}> Titles</label>
    <button type="button" class="btn sm" data-mpz="-1" aria-label="Smaller">−</button><button type="button" class="btn sm" data-mpz="1" aria-label="Larger">+</button></div><div id="mpBody"></div>`;
}
function fillMap(){
  const box=$('#mpBody');if(!box)return;
  if(!mpKey){box.innerHTML='<div class="empty"><b>Nothing to map yet</b>Give titles a franchise, or link them on a title page under Related works.</div>';return}
  const m=mpBuild(entries,mpKey);
  if(!m.nodes.length){box.innerHTML='<div class="empty"><b>Nothing to map</b>That franchise or title is no longer in your library.</div>';return}
  const lay=mpLayout(m.nodes,m.edges),mins=sessMinutes(sessions),real=m.nodes.filter(n=>!n.hub).length;
  const links=m.edges.filter(l=>l.type!=='HUB'),byId=new Map(m.nodes.map(n=>[n.id,n]));
  const key=['Finished','In progress','On hold','DNF','Planned'].map(s=>`<span class="mp-key"><i class="mp-c" data-s="${s}"></i>${s}</span>`).join('');
  box.innerHTML=`<p class="hint">${real} title${real===1?'':'s'}, ${links.length} link${links.length===1?'':'s'} between them.${m.edges.some(l=>l.type==='HUB')?' A dashed line ties each cluster to the franchise.':''}${m.capped?' Showing the first 80 titles.':''} Circle size grows with time logged; dashed circles belong to another franchise. Click a title to open it.</p>
    <div class="mp-key-row">${key}</div>
    ${links.length?'':'<p class="hint">No links between these titles yet. Add them on a title page under Related works and they appear here.</p>'}
    <div class="mp-wrap">${mpSvg(m,lay,mpLabels,mins)}</div>
    <details style="margin-top:12px"><summary>The same map as a list</summary><ul class="xlist">${links.map(l=>`<li><div class="xt">${xlink(byId.get(l.a))}<span class="muted">${esc(REL_LABEL[l.type]||l.type)}</span> ${xlink(byId.get(l.b))}</div></li>`).join('')||'<li class="muted">No links yet.</li>'}</ul></details>`;
}
document.addEventListener('change',ev=>{if(ev.target.id==='mpSel'){mpKey=ev.target.value;fillMap()}else if(ev.target.id==='mpLab'){mpLabels=ev.target.checked;fillMap()}});
document.addEventListener('keydown',ev=>{if((ev.key==='Enter'||ev.key===' ')&&ev.target.classList&&ev.target.classList.contains('mp-node')){ev.preventDefault();ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
{
  Object.assign(VIEWS,{map:vMap});
  Object.assign(INFO,{map:['Map','The links between the titles of a franchise.']});
}

/* ---------- tonight picker: time budget + your own tags ---------- */
const EPISODIC=['Anime','TV','Manga','Manhwa','Manhua','Light novel','Web novel'];
function fitsTonight(e,hrs){
  if(EPISODIC.includes(e.type))return true;  /* you can stop after any episode or chapter */
  const x=hoursOf(e,true)||(e.type==='Movie'?HOURS_DEFAULT.Movie:0);return x>0&&x<=hrs;
}

boot();
})();


/* Custom dropdown list and calendar: the browser's own popups cannot be themed, so these replace them on desktop. */
(()=>{
const realDay=(y,m,d)=>{const t=new Date(Date.UTC(2000,m-1,d));t.setUTCFullYear(y);return m>=1&&m<=12&&d>=1&&t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d};  /* same test as the page's own, this block is a separate script */
const pad=n=>String(n).padStart(2,'0'),fine=matchMedia('(hover:hover) and (pointer:fine)');
let pop=null,owner=null,kind='',hv=-1,cy=0,cm=0;
function close(){if(pop){pop.remove();pop=null;owner=null;kind='';hv=-1}}
function place(r,w,h){
  w=Math.min(w,innerWidth-16);pop.style.width=w+'px';const below=innerHeight-r.bottom-8,above=r.top-8,down=below>=Math.min(h,260)||below>=above,room=down?below:above;
  pop.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';pop.style.maxHeight=Math.max(120,room)+'px';
  if(down)pop.style.top=(r.bottom+4)+'px';else pop.style.bottom=(innerHeight-r.top+4)+'px';
}
const fire=el=>{el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))};
function openSel(sel){
  close();owner=sel;kind='sel';pop=document.createElement('div');pop.className='mvpop mvsel';pop.setAttribute('role','listbox');
  [...sel.options].forEach((o,i)=>{if(o.hidden)return;const d=document.createElement('div');d.className='mvo'+(o.selected?' on':'');d.dataset.i=i;d.setAttribute('role','option');d.textContent=o.textContent;pop.appendChild(d)});
  document.body.appendChild(pop);const r=sel.getBoundingClientRect();place(r,Math.max(r.width,150),pop.scrollHeight+8);hv=sel.selectedIndex;paintHv();
}
function paintHv(){if(kind!=='sel')return;pop.querySelectorAll('.mvo').forEach(n=>n.classList.toggle('hv',+n.dataset.i===hv));const el=pop.querySelector('.hv');if(el)el.scrollIntoView({block:'nearest'})}
function pickSel(i){const s=owner;close();if(!s)return;if(s.selectedIndex!==i){s.selectedIndex=i;fire(s)}if(s.isConnected)s.focus()}
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'],iso=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
function openCal(inp){
  close();owner=inp;kind='cal';
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(inp.value),d=m&&realDay(+m[1],+m[2],+m[3])?new Date(+m[1],+m[2]-1,+m[3]):new Date();cy=d.getFullYear();cm=d.getMonth();
  pop=document.createElement('div');pop.className='mvpop mvcal';pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Choose a date (arrow up and down move a week, Alt with left and right a day, Page up and down a month)');document.body.appendChild(pop);paintCal();place(inp.getBoundingClientRect(),272,330);
}
function paintCal(){
  const sel=owner.value,n=new Date(),today=iso(n.getFullYear(),n.getMonth(),n.getDate()),lead=(new Date(cy,cm,1).getDay()+6)%7;let g='';
  ['Mo','Tu','We','Th','Fr','Sa','Su'].forEach(x=>g+=`<i>${x}</i>`);
  for(let k=0;k<42;k++){const x=new Date(cy,cm,1-lead+k),v=iso(x.getFullYear(),x.getMonth(),x.getDate());
    g+=`<button type="button" tabindex="-1" aria-label="${x.getDate()} ${MON[x.getMonth()]} ${x.getFullYear()}" data-d="${v}" class="${x.getMonth()!==cm?'out ':''}${v===today?'today ':''}${v===sel?'sel':''}">${x.getDate()}</button>`}
  pop.innerHTML=`<div class="mvch"><button type="button" data-n="-12" aria-label="Previous year">«</button><button type="button" data-n="-1" aria-label="Previous month">‹</button><b>${MON[cm]} ${cy}</b><button type="button" data-n="1" aria-label="Next month">›</button><button type="button" data-n="12" aria-label="Next year">»</button></div><div class="mvg">${g}</div><div class="mvf"><button type="button" data-t="1">Today</button><button type="button" data-clr="1">Clear</button></div>`;
}
function setDate(v){const i=owner;close();if(!i)return;i.value=v;fire(i);i.focus()}
document.addEventListener('mousedown',ev=>{
  const t=ev.target;
  if(pop&&pop.contains(t)){
    ev.preventDefault();
    if(kind==='sel'){const o=t.closest('.mvo');if(o)pickSel(+o.dataset.i)}
    else{const b=t.closest('button');if(!b)return;
      if(b.dataset.n){const d=new Date(cy,cm+ +b.dataset.n,1);cy=d.getFullYear();cm=d.getMonth();paintCal()}
      else if(b.dataset.d)setDate(b.dataset.d);
      else if(b.dataset.t){const x=new Date();setDate(iso(x.getFullYear(),x.getMonth(),x.getDate()))}
      else if(b.dataset.clr)setDate('')}
    return;
  }
  const s=t.closest&&t.closest('select');
  if(s&&fine.matches&&!s.disabled&&!s.multiple&&s.size<=1){ev.preventDefault();s.focus();owner===s&&pop?close():openSel(s);return}
  const di=t.closest&&t.closest('input[data-date]');
  if(di){if(!(owner===di&&pop))openCal(di);return}
  close();
},true);
document.addEventListener('focusin',ev=>{const di=ev.target.closest&&ev.target.closest('input[data-date]');if(di&&owner!==di)openCal(di);else if(!di&&pop&&!pop.contains(ev.target)&&ev.target!==owner)close()});
document.addEventListener('mouseover',ev=>{if(kind!=='sel')return;const o=ev.target.closest&&ev.target.closest('.mvo');if(o){hv=+o.dataset.i;paintHv()}});
document.addEventListener('keydown',ev=>{
  const t=ev.target;
  if(pop){
    if(ev.key==='Escape'||(ev.key==='Tab'&&kind==='sel')){ev.stopImmediatePropagation();if(ev.key==='Escape')ev.preventDefault();const o=owner;close();if(o&&o.focus&&o.isConnected)o.focus();return}
    if(kind==='sel'){
      const opts=[...owner.options];
      if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();ev.stopImmediatePropagation();let i=hv;do{i+=ev.key==='ArrowDown'?1:-1}while(opts[i]&&opts[i].hidden);if(opts[i]){hv=i;paintHv()}return}
      if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopImmediatePropagation();pickSel(hv);return}
    }
    if(kind==='cal'&&ev.key==='Enter'){ev.preventDefault();ev.stopImmediatePropagation();close();return}
    if(kind==='cal'){
      const k=ev.key,step={ArrowDown:[0,0,7],ArrowUp:[0,0,-7],PageDown:[0,1,0],PageUp:[0,-1,0]}[k]||(ev.altKey&&k==='ArrowRight'?[0,0,1]:ev.altKey&&k==='ArrowLeft'?[0,0,-1]:null);
      if(step){
        ev.preventDefault();ev.stopImmediatePropagation();
        const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(owner.value),b=m&&realDay(+m[1],+m[2],+m[3])?new Date(+m[1],+m[2]-1,+m[3]):new Date();
        const mo=step[1]*(ev.shiftKey?12:1),want=b.getDate(),n=new Date(b.getFullYear(),b.getMonth()+mo,1);
        n.setDate(Math.min(want,new Date(n.getFullYear(),n.getMonth()+1,0).getDate())+step[2]);  /* a month step from the 31st lands on the month's last day, not the next month */
        const inp=owner;inp.value=iso(n.getFullYear(),n.getMonth(),n.getDate());fire(inp);cy=n.getFullYear();cm=n.getMonth();paintCal();return;
      }
    }
  }else if(t.matches&&t.matches('select')&&fine.matches&&(ev.key==='Enter'||ev.key===' '||(ev.altKey&&ev.key==='ArrowDown'))){
    ev.preventDefault();ev.stopImmediatePropagation();openSel(t);
  }
},true);
document.addEventListener('input',ev=>{
  const i=ev.target;if(!i.matches||!i.matches('input[data-date]'))return;
  if(/^\d{8}$/.test(i.value))i.value=i.value.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
  if(pop&&kind==='cal'&&owner===i){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(i.value);if(m&&realDay(+m[1],+m[2],+m[3])){cy=+m[1];cm=+m[2]-1;paintCal()}}
});
addEventListener('resize',close);
addEventListener('scroll',ev=>{if(pop&&!pop.contains(ev.target))close()},true);
})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');