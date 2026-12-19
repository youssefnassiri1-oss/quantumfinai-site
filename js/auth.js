
import { $, panel, modal, esc, toast, busy, close, fail } from './core.js';
import { auth, signup, remember, edge } from './service.js';
import { deviceCheck,firstLogin,gpc } from './privacy.js';

const sitekey = '0x4AAAAAAFU5qd_kL7VIoh4V';
let verification;
let widget;
function loadVerification() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!verification) {
    verification=new Promise((resolve,reject)=>{
      const failed=()=>{ verification=null; reject(Error('The Cloudflare human check could not load. Check your connection and reopen Sign up.')); };
      if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
        const script=document.createElement('script');
        script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async=true;
        script.onerror=failed;
        document.head.append(script);
      }
      let tries=0;
      const timer=setInterval(()=>{
        tries+=1;
        if (window.turnstile) {
          clearInterval(timer);
          try { window.turnstile.ready(()=>resolve(window.turnstile)); } catch { failed(); }
        } else if (tries>60) { clearInterval(timer); failed(); }
      },250);
    });
  }
  return verification;
}
function note(box,text) {
  const el=$('#human-note',box);
  if (el) el.textContent=text;
}
function drawCheck(api,box) {
  const holder=$('#human',box);
  if (!holder) return;
  try {
    widget=api.render(holder,{sitekey,theme:'light',size:box.clientWidth<300?'compact':'flexible',retry:'auto','refresh-expired':'auto',
      'expired-callback':()=>fail(Error('Human check expired. Please try again.')),
      'error-callback':()=>{ note(box,'The Cloudflare check could not load. Reopen Sign up to retry.'); return true; }});
  } catch {
    note(box,'The Cloudflare check could not load. Reopen Sign up to retry.');
  }
}
function dispose() {
  if (widget!==undefined) window.turnstile?.remove(widget);
  widget=undefined;
}
modal.addEventListener('close',dispose);
const emailField = '<label>Email<input type="email" required autocomplete="email" name="email" placeholder="you@example.com"></label>';
const password = isNew => `<label>Password<input type="password" required minlength="8" name="pw" autocomplete="${isNew?'new':'current'}-password" placeholder="At least 8 characters"></label>`;
export function account(mode, enter) {
  dispose();
  const create=mode==='signup';
  const box=panel(create?'Create your account':'Welcome back',`
    <form>${create?'<label>Full name<input name="member" required maxlength="100" autocomplete="name" placeholder="Your name"></label>':''}
    ${emailField}${password(create)}
    ${create ? `<div class="trap" aria-hidden="true"><label>Website<input type="text" tabindex="-1" autocomplete="off" name="website"></label></div>
      <label class="check"><input type="checkbox" name="terms" required><span>I agree to the <a class="link" target="_blank" rel="noopener" href="terms/">Terms of Service</a> and acknowledge the <a class="link" target="_blank" rel="noopener" href="privacy/">Privacy Policy</a>.</span></label>
      <label class="check"><input type="checkbox" name="device" required><span>I allow the one-time device check required to prevent duplicate accounts. It uses a random ID, browser, screen and network information.</span></label>
      <div class="human-box"><div id="human" style="min-height:65px"></div><p id="human-note" style="margin:.4rem 0 0;font-size:.78rem;opacity:.72">Human check by Cloudflare</p></div>` : '<button class="link" type="button" id="forgot">Forgot password?</button>'}
    <button class="btn" type="submit">${create?'Create account':'Log in'}</button></form>
    <p class="switch">${create?'Already a member?':'New here?'} <button class="link" data-auth="${create?'signin':'signup'}">${create?'Log in':'Sign up'}</button></p>`);
  if (create) {
    loadVerification().then(api=>{
      if (!box.isConnected) return;
      drawCheck(api,box);
    }).catch(err=>{ if(box.isConnected) note(box,err.message); });
  } else $('#forgot').onclick=()=>requestReset(enter);
  $('form',box).onsubmit=e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.currentTarget));
    const credentials={email:data.email.trim(),password:data.pw};
    busy($('button[type=submit]',box),async()=>{
      let session;
      if (create) {
        const name=data.member.trim();
        if (!name || !data.terms || !data.device) throw Error('Enter your name and check both permissions.');
        if (gpc()) throw Error('Your Global Privacy Control setting prevents the required device check. Contact support for help.');
        const token = widget !== undefined && window.turnstile?.getResponse(widget);
        if (!token) throw Error('Complete the human check first.');
        try {
          const {device_hash,fingerprint_hash,fp,proxy}=await deviceCheck(true);
          if (!box.isConnected || !$('input[name=device]',box).checked || !$('input[name=terms]',box).checked || gpc()) return;
          const result=await signup({...credentials,name,website:data.website || '',token,consent:true,
            device_check:true,policy_version:'2026-10-18',device_hash,fingerprint_hash,fp,proxy});
          session=result?.session;
        } finally { if (widget!==undefined) window.turnstile?.reset(widget); }
      }
      if (!session?.access_token) session=await auth('token?grant_type=password',credentials);
      remember(session);
      if (create) {
        await firstLogin().catch(()=>{});
        edge('send-verify').catch(()=>toast('You can request a verification email from Profile.'));
      }
      close();
      await enter();
    });
  };
}

function resetForm(title,fields,label,submit) {
  dispose();
  const box=panel(title,`<form>${fields}<button class="btn" type="submit">${label}</button></form>
    <p class="switch"><button class="link" data-auth="signin">Back to log in</button></p>`);
  $('form',box).onsubmit=e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.currentTarget));
    busy($('[type=submit]',box),()=>submit(data));
  };
}
function requestReset(enter,note='Enter your email to request a reset link or code.') {
  resetForm('Reset your password',`<p>${esc(note)}</p>`+emailField,'Send reset email',async ({email})=>{
    await auth('recover?redirect_to='+encodeURIComponent(location.origin+'/'),{email});
    resetForm('Check your inbox',`<p>If the account exists, follow the link or enter your 6–8 digit code.</p>
      <label>Recovery code<input inputmode="numeric" name="code" pattern="[0-9]{6,8}" required autocomplete="one-time-code"></label>`,
      'Verify code',async ({code})=>{
        const data=await auth('verify',{type:'recovery',email,token:code});
        setPassword(data?.access_token,enter);
      });
  });
}
function setPassword(token,enter) {
  if (!token) return requestReset(enter,'Request a fresh reset link.');
  resetForm('Set a new password',password(true),'Save password',async({pw})=>{
    await auth('user',{password:pw},token);
    account('signin',enter);
    $('.switch',modal).insertAdjacentHTML('beforebegin','<p class="notice">Password updated. Please log in.</p>');
  });
}
export function recover(hash,enter) {
  if (hash.get('error_code')) return requestReset(enter,'This link expired or has already been used.');
  setPassword(hash.get('access_token'),enter);
}


