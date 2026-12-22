(()=>{const sel=document.getElementById('skinSel'),root=document.documentElement,ok=['nier','sig','fata'];
/* phone status bar / PWA title bar colour follows the skin (NieR keeps its light and dark pair) */
const BAR={sig:'#0c0d10',fata:'#15100e'},metas=[...document.querySelectorAll('meta[name="theme-color"]')],orig=metas.map(m=>m.content);
function bar(s){metas.forEach((m,i)=>{m.content=BAR[s]||orig[i]})}
let s='nier';try{s=localStorage.getItem('mv.skin')||'nier'}catch(e){}
if(!ok.includes(s))s='nier';sel.value=s;bar(s);
sel.addEventListener('change',()=>{if(sel.value==='nier')delete root.dataset.skin;else root.dataset.skin=sel.value;bar(sel.value);try{localStorage.setItem('mv.skin',sel.value)}catch(e){}});})();
