(function(){
'use strict';
var SB='https://rofcjlvxzctevqjzgvyt.supabase.co',KEY='sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
function rpc(n,b){return fetch(SB+'/rest/v1/rpc/'+n,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function mode(){var C=window.QFEnhancements&&window.QFEnhancements.Currency;if(C)return C.mode;try{return localStorage.getItem('qf_currency')==='usd'?'usd':'points';}catch(e){return'points';}}
function money(pts){var n=Math.round(Number(pts)||0);return mode()==='usd'?'$'+(n/1000).toFixed(2):n.toLocaleString()+' pts';}
function ago(t){var s=Math.max(1,(Date.now()-new Date(t).getTime())/1000);if(s<90)return'just now';if(s<3600)return Math.round(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';return Math.floor(s/86400)+' d ago';}
var COL=['#4f8cff','#8b5cf6','#22d3ee','#6d7dff','#a78bfa'];
function hue(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return COL[h%COL.length];}
var ICON={Survey:'\u2630',Achievement:'\u2605'};
var state={feed:[],top:[],view:'recent',seen:{},loaded:false};
var cards=[];
function key(x){return x.who+'|'+x.at+'|'+x.usd;}
function build(extra){
  var s=document.createElement('div');s.className='qfeed '+(extra||'');
  s.innerHTML='<div class="qf-h"><span class="qf-pulse"></span><b>Live activity</b><div class="qf-tabs" role="tablist"><button type="button" class="on" data-v="recent">Recent</button><button type="button" data-v="top">Top earners</button></div></div><div class="qf-list" aria-live="polite"></div><div class="qf-f">Real credited earnings only. Names are masked. 1,000 pts = $1.00.</div>';
  s.querySelector('.qf-tabs').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;state.view=b.getAttribute('data-v');render();});
  cards.push(s);return s;
}
function rowRecent(x,fresh){
  var ini=esc(String(x.who).charAt(0).toUpperCase());
  return '<div class="qf-row'+(fresh?' qf-new':'')+'"><span class="qf-av" style="--c:'+hue(x.who)+'">'+ini+'</span><div class="qf-t"><b>'+esc(x.who)+'</b> earned<small>'+esc(x.source)+' \u00b7 '+ago(x.at)+'</small></div><span class="qf-amt" data-pts="'+(x.pts!=null?Number(x.pts):Math.round(x.usd*1000))+'">'+money(x.pts!=null?Number(x.pts):x.usd*1000)+'</span></div>';
}
function rowTop(x){
  var ini=esc(String(x.who).charAt(0).toUpperCase());
  return '<div class="qf-row"><span class="qf-rk r'+x.rank+'">'+x.rank+'</span><span class="qf-av" style="--c:'+hue(x.who)+'">'+ini+'</span><div class="qf-t"><b>'+esc(x.who)+'</b><small>Total credited</small></div><span class="qf-amt" data-pts="'+(x.pts!=null?Number(x.pts):Math.round(x.usd*1000))+'">'+money(x.pts!=null?Number(x.pts):x.usd*1000)+'</span></div>';
}
function render(){
  cards.forEach(function(c){
    c.querySelectorAll('.qf-tabs button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-v')===state.view);});
    var l=c.querySelector('.qf-list'),lim=c.classList.contains('qf-compact')?4:6,h='';
    if(!state.loaded){h='<p class="qf-empty">Loading activity...</p>';}
    else if(state.view==='recent'){
      h=state.feed.length?state.feed.slice(0,lim).map(function(x){var f=!!state.fresh[key(x)];return rowRecent(x,f);}).join(''):'<p class="qf-empty"><i>\u25C7</i>No credited earnings yet.<br>The first credit will appear here live.</p>';
    }else{
      h=state.top.length?state.top.slice(0,lim).map(rowTop).join(''):'<p class="qf-empty"><i>\u25C7</i>No top earners yet.</p>';
    }
    l.innerHTML=h;
  });
}
state.fresh={};
function load(){
  Promise.all([rpc('public_earnings_feed',{p_limit:20}),rpc('public_leaderboard',{p_limit:10})]).then(function(r){
    if(r[0]===null&&r[1]===null)return;
    var feed=r[0]||[],fresh={};
    if(state.loaded)feed.forEach(function(x){if(!state.seen[key(x)])fresh[key(x)]=1;});
    feed.forEach(function(x){state.seen[key(x)]=1;});
    state.feed=feed;state.top=r[1]||[];state.fresh=fresh;state.loaded=true;render();
  });
}
function toggle(){
  var C=window.QFEnhancements&&window.QFEnhancements.Currency;
  var w=document.createElement('div');w.className='cur-switch qf-cur';w.setAttribute('role','group');w.setAttribute('aria-label','Show amounts in dollars or points');
  w.innerHTML='<button type="button" data-cur="usd" aria-pressed="false">$ USD</button><button type="button" data-cur="points" aria-pressed="false">Points</button>';
  w.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var m=b.getAttribute('data-cur');if(C&&C.setMode)C.setMode(m);else{try{localStorage.setItem('qf_currency',m);}catch(x){}}sync();render();});
  var nav=document.querySelector('header.nav');
  if(nav){var u=document.getElementById('user-nav'),g=document.getElementById('guest-nav');var anchor=g||u;nav.insertBefore(w,anchor);}
  return w;
}
function sync(){document.querySelectorAll('.cur-switch button').forEach(function(b){var on=b.getAttribute('data-cur')===mode();b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');});}
function init(){
  var C=window.QFEnhancements&&window.QFEnhancements.Currency;
  if(C&&!C.__qf){var o=C.setMode.bind(C);C.setMode=function(m,s){var p=o(m,s);sync();render();return p;};C.__qf=1;}
  toggle();sync();
  var hero=document.querySelector('#guest-view .hero');
  var hf=build('qf-hero-feed');var acc=document.getElementById('account');if(innerWidth<900&&acc&&acc.parentNode)acc.parentNode.insertBefore(hf,acc.nextSibling);else if(hero)hero.appendChild(hf);
  var dash=document.getElementById('dash');
  if(dash){var d=build('qf-dash-feed qf-compact');dash.insertBefore(d,dash.firstChild);}
  render();load();setInterval(load,20000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)load();});
  /* ledger: show amounts in the chosen unit, label by type */
  var led=document.getElementById('dledger');
  if(led){var fix=function(){led.querySelectorAll('.lrow:not([data-q])').forEach(function(r){r.setAttribute('data-q','1');var b=r.querySelector('b');if(!b)return;var m=/([+-]?)\s*([\d,]+)\s*pts/.exec(b.textContent);var t=(r.querySelector('.lm')||{textContent:''}).textContent.toLowerCase();var k=/revers/.test(t)?'rev':/achiev/.test(t)?'ach':/withdraw|payout/.test(t)?'wd':/survey/.test(t)?'sv':'of';r.classList.add('k-'+k);if(m){var n=parseInt(m[2].replace(/,/g,''),10)*(m[1]==='-'?-1:1);b.className='lamt'+(n<0?' neg':'');b.setAttribute('data-pts',n);b.setAttribute('data-signed','1');b.textContent=(n>0?'+':n<0?'-':'')+money(Math.abs(n)).replace(/^\-/,'');}});};
    new MutationObserver(fix).observe(led,{childList:true});fix();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
