
import {edge, country} from './service.js';
import {permit} from './privacy.js';
import {$, panel, close, busy, toast, esc} from './core.js';

const signed = {'CPX Research':'cpx-wall',Sharklio:'sharklio-wall',Moonetix:'moonetix-wall'};
const routes = {
  Wannads: id=>`https://earn.wannads.com/wall?apiKey=6acf5c682e699850934364&userId=${id}`,
  PubScale: id=>`https://wow.pubscale.com?app_id=70593673&user_id=${id}`,
  MobiVortex: id=>`https://vortexwall.com/ow/6acf60a3b8a42db09a09881d/${id}`,
  'ayeT-Studios':id=>`https://offerwall.ayet.io/offers?adSlot=30354&externalIdentifier=${id}`,
  Offery:id=>`https://offery.io/offerwall/xfohrcewl9jp4kkl6wxt0lnl61dguf/${id.replaceAll('-','')}`,
  GemiAd:id=>`https://gemiwall.com/6ae651f431563d474932e1b0/${id}`,
  PixyLabs:id=>`https://offerwall.pixylabs.co/?pid=624&uid=${id}`,
  TheoremReach:id=>`https://theoremreach.com/respondent_entry/direct?api_key=685a6270df6d7ebb59ce133835c0&user_id=${id}`,
  Mooffers:async id=>{
    const loc=await country();
    if (!loc || loc==='XX' || loc==='T1') throw Error('We could not verify your country.');
    return `https://wall.mooffers.com/offerwall/app_c311646753b15169?uid=${id.replaceAll('-','')}&platform=web&country=${encodeURIComponent(loc)}&source=quantumfinai`;
  }
};
let tapjoy;
async function openTapjoy(id){
  window.Tapjoy ||= function(){(window.Tapjoy.q ||= []).push(arguments);};
  tapjoy ||= new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://rewards.unity.com/owp/web/sdk/latest';
    script.onload=resolve;
    script.onerror=()=>{ tapjoy=null;reject(Error('Tapjoy is unavailable.')); };
    document.head.append(script);
  });
  await tapjoy;
  close();
  window.Tapjoy('init',{sdkKey:'tvsnfMx4SSC6WQhOKn3ZmwECVRljViOlBb6WQLHt13grirPizERRA3c-n-DD',publisherUserId:id,eventName:'#WebOfferwall'});
  window.Tapjoy('showOfferwall',{});
}
export async function open(name,ctx){
  await permit(name,async id=>{
    if (!/^[a-f0-9-]{36}$/i.test(id)) throw Error('Please log in again.');
    if (name==='Tapjoy') return openTapjoy(id);
    const raw = signed[name] ? (await edge(signed[name]))?.url : await routes[name]?.(id);
    if (!raw || !raw.startsWith('https://')) throw Error('Partner unavailable. Try again later.');
    if (ctx.signal.aborted) return;
    const url=new URL(raw);
    const body=panel(name,`<div class="between">
      <a class="link" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Open in a new tab</a>
      <button class="btn secondary small">Refresh balance</button>
      <span aria-live="polite">${ctx.points(ctx.profile.balance)}</span></div>`, 'wall');
    const frame=document.createElement('iframe');
    frame.title=name;
    frame.sandbox='allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';
    frame.referrerPolicy='no-referrer';
    frame.src=url.href;
    body.append(frame);
    const refresh=$('button',body);
    refresh.onclick=()=>busy(refresh,async()=>{
      await ctx.refresh();$('span',body).textContent=ctx.points(ctx.profile.balance);
    });
    body.closest('dialog').addEventListener('close',()=>{
      if (!ctx.signal.aborted) ctx.refresh(true).catch(e=>toast(e.message));
    },{once:true});
  });
}



