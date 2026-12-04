(function(){
'use strict';
var SB='https://rofcjlvxzctevqjzgvyt.supabase.co',KEY='sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
function $(i){return document.getElementById(i);}
function box(html){
  document.querySelectorAll('dialog[open]').forEach(function(d){try{d.close();}catch(e){}});
  var o=document.createElement('dialog');
  o.style.cssText='border:1px solid rgba(139,92,246,.45);border-radius:16px;padding:22px;background:#151d38;color:#e8ecff;font-family:Inter,system-ui,sans-serif;max-width:380px;width:calc(100% - 32px);box-sizing:border-box';
  o.innerHTML=html;
  document.body.appendChild(o);try{o.showModal();}catch(e){o.setAttribute('open','');}
  var iv=setInterval(function(){var a=document.querySelectorAll('dialog[open]');if(!o.isConnected){clearInterval(iv);return;}if(a.length&&a[a.length-1]!==o){a.forEach(function(d){if(d!==o){try{d.close();}catch(e){}}});}},400);
  var rm=o.remove.bind(o);o.remove=function(){clearInterval(iv);try{o.close();}catch(e){}rm();};return o;
}
function api(path,method,body,tok){
  return fetch(SB+path,{method:method,headers:{apikey:KEY,'Content-Type':'application/json',Authorization:'Bearer '+(tok||KEY)},body:JSON.stringify(body)});
}
var inp='width:100%;margin:10px 0;padding:12px;border-radius:10px;border:1px solid #2c3866;background:#0b1020;color:#fff;font-size:16px;box-sizing:border-box';
var btn='width:100%;padding:12px;border:0;border-radius:10px;color:#fff;font-weight:600;font-size:15px;background:linear-gradient(90deg,#4f8cff,#8b5cf6);cursor:pointer';
function askEmail(){
  var o=box('<h3 style="margin:0 0 6px">Reset your password</h3><p style="margin:0;opacity:.8;font-size:14px">Enter your account email. If it exists, we send a reset link.</p><input id="qfr-e" type="email" placeholder="you@example.com" autocomplete="email" style="'+inp+'"><button id="qfr-go" style="'+btn+'">Send reset link</button><p id="qfr-m" style="font-size:13px;min-height:18px;margin:10px 0 0"></p><button id="qfr-x" style="background:none;border:0;color:#9db4ff;margin-top:6px;cursor:pointer">Close</button>');
  o.querySelector('#qfr-x').onclick=function(){o.remove();};
  o.querySelector('#qfr-go').onclick=function(){
    var e=o.querySelector('#qfr-e').value.trim(),m=o.querySelector('#qfr-m');
    if(!/^\S+@\S+\.\S+$/.test(e)){m.textContent='Enter a valid email.';return;}
    m.textContent='Sending...';
    api('/auth/v1/recover?redirect_to='+encodeURIComponent('https://quantumfinai.me/'),'POST',{email:e}).then(function(r){
      if(!r.ok){m.textContent='Could not send right now. Try again in a minute.';return;}
      o.remove();askCode(e);
    }).catch(function(){m.textContent='Network error. Try again.';});
  };
}
function askCode(email,note){
  var o=box('<h3 style="margin:0 0 6px">Check your email</h3><p style="margin:0;opacity:.8;font-size:14px">'+(note||'If that email has an account, we sent a reset link and a 6-digit code. Tap the link, or enter the code here.')+'</p><input id="qfr-c" inputmode="numeric" maxlength="8" placeholder="6-digit code" autocomplete="one-time-code" style="'+inp+'"><button id="qfr-go" style="'+btn+'">Continue</button><p id="qfr-m" style="font-size:13px;min-height:18px;margin:10px 0 0"></p><button id="qfr-x" style="background:none;border:0;color:#9db4ff;margin-top:6px;cursor:pointer">Close</button>');
  o.querySelector('#qfr-x').onclick=function(){o.remove();};
  o.querySelector('#qfr-go').onclick=function(){
    var c=o.querySelector('#qfr-c').value.replace(/\s/g,''),m=o.querySelector('#qfr-m');
    if(!/^\d{6,8}$/.test(c)){m.textContent='Enter the code from the email.';return;}
    m.textContent='Checking...';
    api('/auth/v1/verify','POST',{type:'recovery',email:email,token:c}).then(function(r){return r.json().then(function(d){return[r,d];});}).then(function(a){
      if(a[0].ok&&a[1].access_token){o.remove();setPassword(a[1].access_token);}
      else m.textContent='That code is wrong or expired. Request a new one.';
    }).catch(function(){m.textContent='Network error. Try again.';});
  };
}
function setPassword(tok){
  var o=box('<h3 style="margin:0 0 6px">Set a new password</h3><input id="qfr-p" type="password" minlength="8" placeholder="New password (min. 8 characters)" autocomplete="new-password" style="'+inp+'"><button id="qfr-go" style="'+btn+'">Save password</button><p id="qfr-m" style="font-size:13px;min-height:18px;margin:10px 0 0"></p>');
  o.querySelector('#qfr-go').onclick=function(){
    var p=o.querySelector('#qfr-p').value,m=o.querySelector('#qfr-m');
    if(p.length<8){m.textContent='Use at least 8 characters.';return;}
    m.textContent='Saving...';
    api('/auth/v1/user','PUT',{password:p},tok).then(function(r){return r.json().then(function(d){return[r,d];});}).then(function(a){
      if(a[0].ok){m.textContent='Password updated. You can sign in now.';setTimeout(function(){o.remove();var t=document.querySelector('.tab[data-mode=signin]');if(t)t.click();},1500);}
      else m.textContent=(a[1]&&(a[1].msg||a[1].message))||'Could not update the password. Request a new link.';
    }).catch(function(){m.textContent='Network error. Try again.';});
  };
}
function init(){
  var h=location.hash.replace(/^#/,''),q=new URLSearchParams(h);
  if(q.get('error_code')){history.replaceState(null,'',location.pathname+location.search);askEmail();setTimeout(function(){var m=document.querySelector('#qfr-m');if(m)m.textContent='That reset link expired or was already used. Request a new one.';},50);return;}
  if(q.get('type')==='recovery'&&q.get('access_token')){
    var t=q.get('access_token');history.replaceState(null,'',location.pathname+location.search);setPassword(t);
  }
  var f=$('fsubmit');
  if(f&&!$('qf-forgot')){
    var a=document.createElement('button');a.type='button';a.id='qf-forgot';a.textContent='Forgot password?';
    a.style.cssText='display:none;background:none;border:0;color:#9db4ff;margin:10px auto 0;cursor:pointer;font-size:14px;width:100%';
    a.onclick=askEmail;f.parentNode.insertBefore(a,f.nextSibling);
    var sync=function(){var on=document.querySelector('#account .tab.on');a.style.display=on&&on.getAttribute('data-mode')==='signin'?'block':'none';};
    document.addEventListener('click',function(){setTimeout(sync,50);});sync();
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
