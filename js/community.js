
import {$, esc, fmt, usd, date,time,panel,busy,list,row,readable,store} from './core.js';
import {country,publicRpc,brandOffer} from './service.js';
import {permit} from './privacy.js';

const money=p=>store.get('qf_currency')==='usd'?usd(p):fmt(p)+' pts';
let offer;
async function loadOffer() {
  if (await country()!=='US') return null;
  const config=await brandOffer().catch(()=>null);
  if (config?.ok && config?.points) return config;
  return {points:4200,task:'Install BrandBee and play three games for five minutes each.'};
}
export async function featured(ctx,el) {
  offer ||= loadOffer();
  const data=await offer;
  if (!el.isConnected || !data) return;
  el.hidden=false;
  el.innerHTML=`<div class="between"><div><h3>BrandBee · US Android only</h3><p>${esc(data.task)}</p>
      <strong>${money(data.points)}</strong></div>
      <button class="btn small" ${ctx?'':'data-auth="signin"'}>${ctx?'Start offer':'Log in to start'}</button></div>`;
  if (ctx) {
    const btn=$('button',el);
    btn.onclick=()=>busy(btn,()=>permit('BrandBee',async id=>{
      if (!id || ctx.signal.aborted) return;
      const url=new URL('https://skylup.trckswrm.com/click');
      url.search=new URLSearchParams({offer_id:'46083',pub_id:'624',unique1:id,pub_click_id:crypto.randomUUID().replaceAll('-','')});
      panel('BrandBee',`<p>For Android devices in the US. Review the partner’s instructions before you start.</p>
        <a class="btn full" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">Open BrandBee</a>`);
    }));
  }
}
export function init() {
  featured(null,$('#featured')).catch(()=>{});
  const host=$('#feed');
  let visible=false, timer,loading=false;
  async function refresh() {
    if (!visible || loading || document.hidden || $('#guest').hidden) return;
    loading=true;
    try {
      const rows=await publicRpc('public_earnings_feed',{p_limit:12});
      host.hidden=!Array.isArray(rows)||!rows.length;
      if (host.hidden) return;
      host.innerHTML=`<div class="between"><h3>Recent verified rewards</h3><button class="link">Leaderboard</button></div>
       <div class="feed-items" tabindex="0" aria-label="Recent rewards">${rows.map(x=>
        `<div><strong>${esc(x.who)}</strong>${money(x.pts??Math.round(x.usd*1000))}<small>${esc(x.source)} · ${time(x.at)}</small></div>`).join('')}</div>`;
      $('button',host).onclick=e=>busy(e.currentTarget,async()=>{
        const ranks=await publicRpc('public_leaderboard',{p_limit:10});
        panel('Leaderboard',list(ranks,r=>row(esc(r.rank)+' · '+esc(r.who),'',usd(Math.round(r.usd*1000))),'No rankings yet.'));
      });
    } catch {} finally {loading=false;}
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    clearInterval(timer);
    if (visible) {refresh();timer=setInterval(refresh,60000);}
  }).observe($('#earn'));
  document.addEventListener('visibilitychange',refresh);
}
export async function memberFeed(ctx,el) {
  const [activity,offers,stats]=await Promise.all([
    ctx.s.rpc('get_live_activity_feed',{p_limit:12,p_offset:0}).catch(()=>[]),
    ctx.s.rpc('get_live_offers_feed',{p_limit:12}).catch(()=>[]),
    ctx.s.rpc('get_offer_statistics').catch(()=>null)
  ]);
  if (!el.isConnected) return;
  el.innerHTML=`${stats?`<p>${fmt(stats.total_completed_offers)} verified platform completions · ${ctx.points(stats.total_rewards_points)} credited</p>`:''}
    <h3>Recent activity</h3>${list(activity,x=>row(esc(x.alias||x.country||'Member'),readable(x.activity_type)+' · '+time(x.created_at),ctx.points(x.points)))}
    <h3>Partner completions</h3>${list(offers,x=>row(esc(x.offer_name),readable(x.status)+' · '+date(x.completed_at),ctx.points(x.points)))}`;
}



