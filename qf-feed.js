(function(){
'use strict';
/* qf-feed.js: slim LIVE ticker of real credited completions at the top of the page.
   Real recorded data only: the bar hides itself when there is nothing verified to show.
   Also owns the header USD/Points switcher and activity-ledger amount formatting. */
var SB='https://rofcjlvxzctevqjzgvyt.supabase.co',KEY='sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
function rpc(n,b){return fetch(SB+'/rest/v1/rpc/'+n,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function mode(){var C=window.QFEnhancements&&window.QFEnhancements.Currency;if(C)return C.mode;try{return localStorage.getItem('qf_currency')==='usd'?'usd':'points';}catch(e){return'points';}}
function money(pts){var n=Math.round(Number(pts)||0);return mode()==='usd'?'$'+(n/1000).toFixed(2):n.toLocaleString()+' pts';}
function ago(t){var s=Math.max(1,(Date.now()-new Date(t).getTime())/1000);if(s<90)return'just now';if(s<3600)return Math.round(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';return Math.floor(s/86400)+' d ago';}
var bar=null,track=null,lastCount=0;
function build(){
  bar=document.createElement('div');bar.className='qftick';bar.hidden=true;
  bar.innerHTML='<span class="qftick-label"><span class="qftick-dot"></span>LIVE</span><div class="qftick-viewport"><div class="qftick-track"></div></div>';
  track=bar.querySelector('.qftick-track');
  var nav=document.querySelector('header.nav');
  if(nav&&nav.parentNode)nav.parentNode.insertBefore(bar,nav.nextSibling);
  else document.body.insertBefore(bar,document.body.firstChild);
}
function item(x){
  var pts=x.pts!=null?Number(x.pts):Math.round(Number(x.usd||0)*1000);
  return '<span class="qftick-item"><b>'+esc(x.who)+'</b> earned <span class="qftick-amt" data-pts="'+pts+'">'+money(pts)+'</span>'+(x.source?' · '+esc(x.source):'')+'<small>'+ago(x.at)+'</small></span>';
}
function render(items){
  if(!bar)return;
  if(!items||!items.length){bar.hidden=true;document.documentElement.classList.remove('qf-has-tick');lastCount=0;return;}
  var html=items.map(item).join('');
  track.innerHTML=html+html;
  track.style.setProperty('--qftick-dur',Math.max(30,items.length*4)+'s');
  bar.hidden=false;document.documentElement.classList.add('qf-has-tick');lastCount=items.length;
}
function load(){
  rpc('public_earnings_feed',{p_limit:20}).then(function(feed){
    if(feed===null)return; /* keep the current bar on a failed refresh */
    render(Array.isArray(feed)?feed:[]);
  });
}
/* header currency switcher ($ / points) */
function toggle(){
  var w=document.createElement('div');w.className='cur-switch qf-cur';w.setAttribute('role','group');w.setAttribute('aria-label','Show amounts in dollars or points');
  w.innerHTML='<button type="button" data-cur="usd" aria-pressed="false">$ USD</button><button type="button" data-cur="points" aria-pressed="false">Points</button>';
  w.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var m=b.getAttribute('data-cur');var C=window.QFEnhancements&&window.QFEnhancements.Currency;if(C&&C.setMode)C.setMode(m);else{try{localStorage.setItem('qf_currency',m);}catch(x){}}sync();repaint();});
  var nav=document.querySelector('header.nav');
  if(nav){var u=document.getElementById('user-nav'),g=document.getElementById('guest-nav');nav.insertBefore(w,g||u);}
}
function sync(){document.querySelectorAll('.cur-switch button').forEach(function(b){var on=b.getAttribute('data-cur')===mode();b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');});}
function repaint(){document.querySelectorAll('.qftick-item .qftick-amt').forEach(function(el){el.textContent=money(el.getAttribute('data-pts'));});}
function init(){
  var C=window.QFEnhancements&&window.QFEnhancements.Currency;
  if(C&&!C.__qf){var o=C.setMode.bind(C);C.setMode=function(m,s){var p=o(m,s);sync();repaint();return p;};C.__qf=1;}
  build();toggle();sync();
  load();setInterval(load,30000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)load();});
  /* ledger: show amounts in the chosen unit, label by type */
  var led=document.getElementById('dledger');
  if(led){var fix=function(){led.querySelectorAll('.lrow:not([data-q])').forEach(function(r){r.setAttribute('data-q','1');var b=r.querySelector('b');if(!b)return;var m=/([+-]?)\s*([\d,]+)\s*pts/.exec(b.textContent);var t=(r.querySelector('.lm')||{textContent:''}).textContent.toLowerCase();var k=/revers/.test(t)?'rev':/achiev/.test(t)?'ach':/withdraw|payout/.test(t)?'wd':/survey/.test(t)?'sv':'of';r.classList.add('k-'+k);if(m){var n=parseInt(m[2].replace(/,/g,''),10)*(m[1]==='-'?-1:1);b.className='lamt'+(n<0?' neg':'');b.setAttribute('data-pts',n);b.setAttribute('data-signed','1');b.textContent=(n>0?'+':n<0?'-':'')+money(Math.abs(n)).replace(/^\-/,'');}});};
    new MutationObserver(fix).observe(led,{childList:true});fix();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
