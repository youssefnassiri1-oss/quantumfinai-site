(function(){
'use strict';
var SB='https://rofcjlvxzctevqjzgvyt.supabase.co',KEY='sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
function rpc(n,b){return fetch(SB+'/rest/v1/rpc/'+n,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.ok?r.json():[];}).catch(function(){return[];});}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function usd(v){return '$'+Number(v).toFixed(2);}
function ago(t){var s=Math.max(1,(Date.now()-new Date(t).getTime())/1000);if(s<3600)return Math.ceil(s/60)+'m ago';if(s<86400)return Math.floor(s/3600)+'h ago';return Math.floor(s/86400)+'d ago';}
var css=document.createElement('style');
css.textContent='#qf-live{position:fixed;left:0;right:0;bottom:0;z-index:900;height:40px;display:flex;align-items:center;gap:10px;padding:0 10px;background:rgba(11,16,32,.94);border-top:1px solid rgba(139,92,246,.4);backdrop-filter:blur(8px);font:600 13px Inter,system-ui,sans-serif;color:#e8ecff}'+
'#qf-live .dot{width:8px;height:8px;border-radius:50%;background:#22d3ee;box-shadow:0 0 8px #22d3ee;flex:none;animation:qfp 1.6s infinite}@keyframes qfp{50%{opacity:.35}}'+
'#qf-live .lbl{flex:none;color:#22d3ee;letter-spacing:.04em;text-transform:uppercase;font-size:11px}'+
'#qf-live .win{flex:1;overflow:hidden;white-space:nowrap;min-width:0}#qf-live .trk{display:inline-block;padding-left:100%;animation:qfm var(--d,30s) linear infinite}'+
'#qf-live .it{display:inline-block;margin-right:28px;color:#c9d3ff}#qf-live .it b{color:#fff}#qf-live .it i{font-style:normal;color:#22d3ee;font-weight:800}#qf-live .it u{text-decoration:none;opacity:.6}'+
'@keyframes qfm{to{transform:translateX(-100%)}}#qf-live .empty{opacity:.7;font-weight:500}'+
'#qf-live button{flex:none;border:0;border-radius:999px;padding:7px 12px;color:#fff;font:700 12px Inter,system-ui,sans-serif;background:linear-gradient(90deg,#4f8cff,#8b5cf6);cursor:pointer}'+
'#qf-lb{position:fixed;left:0;right:0;bottom:40px;z-index:901;display:none;justify-content:center;padding:0 10px}#qf-lb.on{display:flex}'+
'#qf-lb .box{width:100%;max-width:420px;background:#151d38;border:1px solid rgba(139,92,246,.45);border-radius:16px 16px 0 0;padding:14px 16px;color:#e8ecff;font:500 14px Inter,system-ui,sans-serif;box-shadow:0 -10px 40px rgba(0,0,0,.5)}'+
'#qf-lb h3{margin:0 0 8px;font-size:15px}#qf-lb .row{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(255,255,255,.07)}#qf-lb .rk{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:12px;background:linear-gradient(135deg,#4f8cff,#8b5cf6)}#qf-lb .nm{flex:1;font-weight:700}#qf-lb .am{color:#22d3ee;font-weight:800}#qf-lb .note{font-size:12px;opacity:.65;margin:8px 0 0}'+
'body{padding-bottom:40px}';
document.head.appendChild(css);
var bar=document.createElement('div');bar.id='qf-live';
bar.innerHTML='<span class="dot"></span><span class="lbl">Live</span><div class="win"><div class="trk" id="qf-trk"><span class="it empty">Loading member earnings...</span></div></div><button type="button" id="qf-lbb">Leaders</button>';
var lb=document.createElement('div');lb.id='qf-lb';lb.innerHTML='<div class="box"><h3>Top earners</h3><div id="qf-lbl"></div><p class="note">Names are masked. Amounts come from credited earnings only.</p></div>';
document.body.appendChild(bar);document.body.appendChild(lb);
document.getElementById('qf-lbb').onclick=function(){lb.classList.toggle('on');};
function load(){
  rpc('public_earnings_feed',{p_limit:20}).then(function(a){
    var t=document.getElementById('qf-trk');
    if(!a.length){t.style.animation='none';t.style.paddingLeft='0';t.innerHTML='<span class="it empty">Member earnings appear here as soon as they are credited.</span>';return;}
    var h=a.map(function(x){return '<span class="it"><b>'+esc(x.who)+'</b> earned <i>'+usd(x.usd)+'</i> <u>'+esc(x.source)+' &middot; '+ago(x.at)+'</u></span>';}).join('');
    t.style.animation='';t.style.paddingLeft='';t.innerHTML=h;t.style.setProperty('--d',Math.max(24,a.length*6)+'s');
  });
  rpc('public_leaderboard',{p_limit:10}).then(function(a){
    var el=document.getElementById('qf-lbl');
    el.innerHTML=a.length?a.map(function(x){return '<div class="row"><span class="rk">'+x.rank+'</span><span class="nm">'+esc(x.who)+'</span><span class="am">'+usd(x.usd)+'</span></div>';}).join(''):'<p class="note">No credited earnings yet.</p>';
  });
}
load();setInterval(load,20000);
})();
