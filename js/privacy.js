
import {demo} from './config.js';
import {store,panel,$,close,busy,toast,esc,confirmAction} from './core.js';

const key = demo ? 'qf_demo_privacy' : 'qf_privacy';
const version = '2026-10-18';
export const gpc = () => navigator.globalPrivacyControl === true;
const current = () => store.json(key) || {};
function remember(data) {
  store.set(key,JSON.stringify({version,...data,updated_at:new Date().toISOString()}));
  if (!demo && (!data.fingerprinting || gpc())) store.remove('qf_d');
}
async function save(data) {
  if (gpc()) data={fingerprinting:false,partners:{},gpc:true};
  if (!data.fingerprinting) remember(data);
  if (!demo) {
    const service=await import('./service.js');
    if (service.loggedIn()) await service.rpc('my_privacy_choices',{
      p_fp:!!data.fingerprinting,p_partners:data.partners || {},p_gpc:gpc()
    });
  }
  remember(data);
}
export function choices() {
  const data=current();
  const partners=Object.keys(data.partners||{}).filter(name=>data.partners[name]);
  const body=panel('Privacy choices',`
    <p>Sign-in and reward records are needed to run your account. You can reset your optional choices here.</p>
    ${demo ? '<p class="notice">The demo only saves preferences on this device. It does not run device checks or connect to partners.</p>' : ''}
    <form>
      <label class="check"><input type="checkbox" name="device" ${gpc()?'disabled':data.fingerprinting?'checked':''}>
        <span>Allow ongoing device checks using a device ID, browser information and activity signals to detect duplicate accounts.</span></label>
      ${gpc()?'<p>Global Privacy Control is on. Optional identifiers and new partner launches are blocked.</p>':''}
      <p class="muted">Each partner requires your permission. Saving clears prior partner choices${partners.length?' for '+partners.map(esc).join(', '):''}.</p>
      <div class="actions"><button class="btn small secondary" type="submit" value="reject">Reject optional</button>
      <button class="btn small" type="submit" value="save">Save choices</button></div>
    </form>`);
  $('form',body).onsubmit=e=>{
    e.preventDefault();
    const allow=e.submitter.value==='save' && e.target.elements.device.checked && !gpc();
    busy(e.submitter,async()=>{
      await save({fingerprinting:allow,partners:{}});
      close();toast('Privacy choices saved.');
      if (allow && !demo) register().catch(()=>{});
    });
  };
}
export async function sync() {
  if (demo) return;
  const service=await import('./service.js');
  if (gpc()) return save({fingerprinting:false,partners:{},gpc:true}).catch(()=>{});
  try {
    const remote=await service.rpc('my_privacy_get_choices');
    const local=current();
    const partners=Object.fromEntries(Object.keys(local.partners||{}).filter(n=>local.partners[n]&&remote?.partners?.[n]).map(n=>[n,true]));
    remember({partners,fingerprinting:!!(local.fingerprinting && remote?.fingerprinting)});
    if (current().fingerprinting) register().catch(()=>{});
  } catch { remember({fingerprinting:false,partners:{}}); }
}
async function digest(value) {
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('qf|'+value));
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function deviceCheck(allowed) {
  if (demo || !allowed || gpc()) throw Error('Device checks require permission.');
  await Promise.all([import('./fraud-guard.js'),import('./proxy-shield.js')]);
  const id = store.get('qf_d') || crypto.randomUUID();
  store.set('qf_d',id);
  const report=window.FraudGuard.getReport();
  const d=report.device || {};
  const proxy=await Promise.race([window.ProxyShield.collect(),new Promise(r=>setTimeout(()=>r(null),5000))]);
  return {
    report,device_hash:await digest(id),proxy,
    fingerprint_hash:String(d.fingerprintHash || ''),
    fp:{
      screen:d.screenW && d.screenH ? d.screenW+'x'+d.screenH : '',
      tz:d.timezone||'',cores:d.hardwareConcurrency??null,mem:d.deviceMemory??null,
      gpu:String(d.webgl?.renderer || '').slice(0,120),platform:d.platform || ''
    }
  };
}
async function register() {
  const service=await import('./service.js');
  if (gpc() || !current().fingerprinting || !service.loggedIn()) return;
  const {device_hash,proxy,report,fp}=await deviceCheck(true);
  if (gpc() || !current().fingerprinting || !service.loggedIn()) return;
  await service.rpc('register_device',{p_hash:device_hash});
  const d=report.device||{};
  await service.edge('guard',{action:'register',hash:device_hash,
    fp:{...fp,lang:d.language,touch:d.maxTouchPoints},report:{...report,proxy},session:report.sessionId || ''});
}
export async function monitor() {
  if (demo || gpc() || !current().fingerprinting) return;
  const service=await import('./service.js');
  const id=store.get('qf_d');
  await service.edge('guard',{action:'monitor',hash:id?await digest(id):'',fp:{}});
}
export async function firstLogin() {
  // One-time device permission is not ongoing consent.
  await save({fingerprinting:false,partners:{}});
}
export async function permit(name, launch) {
  if (demo || gpc()) throw Error('Partner access is blocked by your privacy preferences.');
  const approve = async () => {
    const service=await import('./service.js');
    const profile=await service.rpc('my_profile_summary');
    if (!profile || !['normal','review'].includes(profile.status||'normal')) throw Error('Contact support to review your account.');
    if (gpc()) throw Error('Global Privacy Control is on.');
    const choices=current();
    if (!choices.partners?.[name]) await save({...choices,partners:{...(choices.partners||{}),[name]:true}});
    await launch(profile.id);
  };
  if (current().partners?.[name]) return approve();
  confirmAction('Open '+name+'?',`<p>${esc(name)} will receive your tracking ID and connection information to match tasks to your account. The partner’s own terms and privacy policy apply. You can withdraw permission under Privacy choices.</p>`, 'Allow and open',approve);
}



