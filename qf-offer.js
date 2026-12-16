(function(){
'use strict';
var SB='https://rofcjlvxzctevqjzgvyt.supabase.co',KEY='sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
/* Default configuration for the BrandBee card. The card must never depend on
   the brandbee-offer function answering: that function can be down or slow,
   and when it was, US visitors saw nothing at all. The function still wins
   when it answers, so its numbers can be changed server-side. */
var DEFAULT_CONFIG={ok:true,points:4200,task:'Earn gift cards: install the BrandBee app and play 3 games for 5 minutes each.'};
var data=null,cards=[],mounted=false,renderTimer=null;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function mode(){var C=window.QFEnhancements&&window.QFEnhancements.Currency;if(C)return C.mode;try{return localStorage.getItem('qf_currency')==='usd'?'usd':'points';}catch(e){return'points';}}
function money(p){var n=Math.round(Number(p)||0);return mode()==='usd'?'$'+(n/1000).toFixed(2):n.toLocaleString()+' pts';}
function signed(){return !!(window.QF&&window.QF.isSignedIn&&window.QF.isSignedIn());}
function uid(){try{var s=JSON.parse(localStorage.getItem('qf_s')||'null');var u=JSON.parse(atob(s.a.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub;return /^[0-9a-f-]{36}$/i.test(u||'')?u:null;}catch(e){return null;}}
function build(cls){
  var d=document.createElement('div');d.className='qoffer '+cls;
  d.innerHTML='<div class="qo-h"><b>BrandBee</b><span class="qo-tag">US Android only</span></div><p class="qo-t"></p><div class="qo-r"><span>You earn</span><strong class="qo-a"></strong></div><button type="button" class="qo-b"></button><p class="qo-n" hidden></p>';
  d.querySelector('.qo-t').textContent=data.task;
  d.querySelector('.qo-b').addEventListener('click',function(){go(d);});
  return d;
}
function render(){cards.forEach(function(d){
  d.querySelector('.qo-a').textContent=money(data.points);
  d.querySelector('.qo-b').textContent=signed()?'Start offer':'Sign in to start';});}
function note(d,t){var n=d.querySelector('.qo-n');n.hidden=false;n.textContent=t;}
async function go(d){
  if(!signed()){var a=document.getElementById('account');if(a)a.scrollIntoView({behavior:'smooth'});return;}
  try{var p=await window.QF.rpc('my_profile_summary');
    if(!p||!['normal','review'].includes(p.status||'normal')){note(d,'This action is unavailable. Contact support for account review.');return;}}catch(e){note(d,'Please try again.');return;}
  var u=uid();if(!u){note(d,'Please sign in again.');return;}
  var cid=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)).replace(/-/g,'');
  var url='https://skylup.trckswrm.com/click?offer_id=46083&pub_id=624&unique1='+encodeURIComponent(u)+'&pub_click_id='+cid;
  note(d,'Opening in a new tab. Android in the US only.');
  window.open(url,'_blank','noopener');
}
function mount(){
  if(mounted)return;
  var hero=document.querySelector('#guest-view .hero');
  if(hero&&hero.parentNode){var h=build('qo-hero');hero.parentNode.insertBefore(h,hero.nextSibling);cards.push(h);}
  var dash=document.getElementById('dash');
  if(dash){var d=build('qo-dash');dash.insertBefore(d,dash.firstChild);cards.push(d);}
  if(!cards.length)return;
  mounted=true;
  render();
  var C=window.QFEnhancements&&window.QFEnhancements.Currency;
  if(C&&!C.__qo){var o=C.setMode.bind(C);C.setMode=function(m,s){var r=o(m,s);render();return r;};C.__qo=1;}
  if(!renderTimer)renderTimer=setInterval(render,2000);
}
/* The page builds #guest-view .hero and #dash after this script runs, so wait
   for a host instead of giving up after one try. */
function mountWhenReady(){
  var tries=0;
  (function tick(){
    if(mounted)return;
    mount();
    if(!mounted&&++tries<60)setTimeout(tick,500);
  })();
}
function loadConfig(){
  return new Promise(function(resolve){
    var done=false;
    function finish(cfg){if(done)return;done=true;resolve(cfg);}
    setTimeout(function(){finish(DEFAULT_CONFIG);},4000);
    try{
      fetch(SB+'/functions/v1/brandbee-offer',{headers:{apikey:KEY}})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(j){finish(j&&j.ok&&j.points?j:DEFAULT_CONFIG);})
        .catch(function(){finish(DEFAULT_CONFIG);});
    }catch(e){finish(DEFAULT_CONFIG);}
  });
}
function init(){
  /* This offer is US-only: never show it to visitors outside the US.
     Country comes from the Cloudflare edge (/cdn-cgi/trace); if it cannot
     be verified, the card stays hidden rather than shown to the wrong country. */
  fetch('/cdn-cgi/trace',{cache:'no-store',credentials:'omit'}).then(function(r){return r.ok?r.text():'';}).then(function(t){
    var m=/^loc=([A-Z]{2})$/m.exec(t||'');
    if(!m||m[1]!=='US')return;
    loadConfig().then(function(cfg){data=cfg;setTimeout(mountWhenReady,600);});
  }).catch(function(){});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
