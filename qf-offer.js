(function(){
'use strict';
var SB='https://rofcjlvxzctevqjzgvyt.supabase.co',KEY='sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
var data=null,cards=[];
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
  var df=document.querySelector('.qfeed.qf-dash-feed');
  if(df&&df.parentNode){var c=build('qo-dash');df.parentNode.insertBefore(c,df.nextSibling);cards.push(c);}
  var hf=document.querySelector('.qfeed.qf-hero-feed');
  if(hf&&hf.parentNode){var h=build('qo-hero');hf.parentNode.insertBefore(h,hf.nextSibling);cards.push(h);}
  render();
  var C=window.QFEnhancements&&window.QFEnhancements.Currency;
  if(C&&!C.__qo){var o=C.setMode.bind(C);C.setMode=function(m,s){var r=o(m,s);render();return r;};C.__qo=1;}
  setInterval(render,2000);
}
function init(){
  fetch(SB+'/functions/v1/brandbee-offer',{headers:{apikey:KEY}}).then(function(r){return r.ok?r.json():null;}).then(function(j){
    if(!j||!j.ok||!j.points)return;data=j;setTimeout(mount,600);}).catch(function(){});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
