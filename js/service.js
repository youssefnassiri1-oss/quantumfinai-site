
import {demo} from './config.js';
import {store} from './core.js';

const origin = 'https://rofcjlvxzctevqjzgvyt.supabase.co';
const apikey = 'sb_publishable_F4LnZ_xwqjOHEU_k9GdaEQ_uL2lctJq';
let renewing;
let epoch = 0;
export const loggedIn = () => !demo && Boolean(store.json('qf_s')?.a);

export function remember(d) {
  if (!d?.access_token || !d.refresh_token) throw Error('Sign in again to continue.');
  store.set('qf_s',JSON.stringify({
    a:d.access_token, r:d.refresh_token, e:Date.now()+((d.expires_in || 3600)-60)*1000,
    u:d.user?.email || store.json('qf_s')?.u || ''
  }));
}
export function logout() {
  epoch++;
  const session=store.json('qf_s');
  store.remove('qf_s');
  if (session?.a) request('/auth/v1/logout?scope=local','POST',{},session.a).catch(()=>{});
  window.dispatchEvent(new Event('qf:logout'));
}
async function request(path,method='GET',body,token) {
  if (demo) throw Error('Live services are unavailable in the demo.');
  const headers={apikey};
  if (body !== undefined) headers['Content-Type']='application/json';
  if (token) headers.Authorization='Bearer '+token;
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),30000);
  try {
    const response=await fetch(origin+path,{
      method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal
    });
    const data=await response.json().catch(()=>null);
    if (!response.ok) {
      const reason=data?.msg || data?.message || data?.error_description || data?.error;
      const error=Error(typeof reason==='string'?reason:'Could not complete the request.');
      error.status=response.status;
      throw error;
    }
    return data;
  } catch (e) {
    if (controller.signal.aborted) throw Error('Request timed out. Check your account before trying again.');
    if (e instanceof TypeError) throw Error('Connection problem. Check your network and try again.');
    throw e;
  } finally {clearTimeout(timer);}
}
async function token() {
  const session=store.json('qf_s');
  if (!session?.a) throw Error('Please sign in again.');
  if (Date.now()<session.e) return session.a;
  const current=epoch;
  if (!renewing) {
    renewing=request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:session.r})
      .then(d=>{
        if (current!==epoch) throw Error('Session closed.');
        remember(d);return d.access_token;
      }).catch(e=>{
        if (current===epoch && [400,401,403].includes(e.status)) logout();
        throw e;
      }).finally(()=> {renewing=null;});
  }
  return renewing;
}
export const api = async path => request('/rest/v1/'+path,'GET',undefined,await token());
export const rpc = async (name,body={}) => request('/rest/v1/rpc/'+name,'POST',body,await token());
export const publicRpc = (name,body) => request('/rest/v1/rpc/'+name,'POST',body);
export const edge = async (name,body={}) => request('/functions/v1/'+name,'POST',body,await token());
export const auth = (path,body,token) => request('/auth/v1/'+path,token?'PUT':'POST',body,token);
export const signup = body => request('/functions/v1/signup','POST',body);
export const brandOffer = () => request('/functions/v1/brandbee-offer');
export const networks = () => api('partners?select=id,name,description,network_type,status&active=eq.true&order=name');
export const payouts = () => api('withdrawal_methods?select=code,label,min_points&active=eq.true');
export const direct = () => Promise.all([
  api('offers?select=id,title,description,category,points&status=eq.active'),
  api('offer_claims?select=*,offers(title,points)&order=created_at.desc')
]);
export const activity = (offset=0) => api('points_ledger?select=*&order=created_at.desc&limit=50&offset='+offset);
export const withdrawals = () => api('withdrawal_requests?select=*&order=created_at.desc');
export async function initMember() {
  await token();
  const privacy=await import('./privacy.js');
  await privacy.sync();
  const code=store.get('qf_ref_code');
  if (code) {
    try { await rpc('apply_referral_code',{p_code:code}); store.remove('qf_ref_code'); }
    catch (e) { if (e.status===400) store.remove('qf_ref_code'); }
  }
}
export async function country() {
  const res=await fetch('/cdn-cgi/trace',{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
  return res.ok ? (await res.text()).match(/^loc=([A-Z]{2})$/m)?.[1] : null;
}



