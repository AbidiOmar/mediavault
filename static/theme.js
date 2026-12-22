try{var s=localStorage.getItem("mv.skin");if(["sig","fata"].indexOf(s)>-1)document.documentElement.dataset.skin=s}catch(e){}
/* data-mode = light|dark as actually rendered (Signalis and Morgana are always dark), so the themes can key their identity off it */
(function(){var r=document.documentElement,m=window.matchMedia&&matchMedia("(prefers-color-scheme:dark)");
function f(){var k=r.dataset.skin,t=r.dataset.theme;r.dataset.mode=(k==="sig"||k==="fata")?"dark":(t==="dark"||t==="light"?t:(m&&m.matches?"dark":"light"))}
try{var t=localStorage.getItem("mv.theme");if(t==="dark"||t==="light")r.dataset.theme=t}catch(e){}
f();try{new MutationObserver(f).observe(r,{attributes:true,attributeFilter:["data-theme","data-skin"]})}catch(e){}
if(m&&m.addEventListener)m.addEventListener("change",f)}());
/* web fonts load in the background (media="print" does not block drawing) and are switched on when they arrive */
document.addEventListener("load",function(e){var t=e.target;if(t&&t.hasAttribute&&t.hasAttribute("data-font"))t.media="all"},true);
