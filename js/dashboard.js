
import {demo} from './config.js';
import {$, $$, busy, toast, sound, goTop, store, fmt, usd, esc, close, fail, time,
  row, list, readable} from './core.js';

const root = $('#dashboard');
const tools = $('#member-tools');
const tabs = {earn:'Earn',cash:'Cash out',activity:'Activity',bonuses:'Bonuses',profile:'Profile',admin:'Admin'};
const pages = {
  earn:()=>import('./earn.js'), cash:()=>import('./cash.js'), bonuses:()=>import('./bonuses.js'),
  profile:()=>import('./profile.js'), admin:()=>import('./admin.js')
};
let lifecycle, refreshTimer, css;
function styles() {
  if (!css) css=new Promise((resolve,reject)=>{
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='member.css';
    link.onload=resolve;
    link.onerror=()=>{css=null;reject(Error('Could not load the dashboard. Try again.'));};
    document.head.append(link);
  });
  return css;
}
const display = (title,value,caption) => `<div class="stat"><span>${title}</span><strong>${value}</strong><small>${caption}</small></div>`;
function repaint(ctx) {
  if (ctx.signal.aborted) return;
  const {profile:p,extra,points}=ctx;
  const dollars=ctx.unit==='usd';
  $('#balance').innerHTML=`<div class="balance-lead">
    <span>Available balance</span>
    <strong>${points(p.balance)}</strong>
    <small>${dollars?fmt(p.balance)+' points':usd(p.balance)+' USD'}</small>
    <span class="coin-art big" aria-hidden="true"></span></div>
    ${display('Total earned',points(p.total_earned),'All time')}
    ${display('On hold',points(extra?.pending_withdrawal_points??ctx.pending),'Pending withdrawals')}
    ${display('Tasks started',fmt(ctx.started),'Direct offers')}`;
  if (p.balance<0) $('#balance').insertAdjacentHTML('beforeend','<p class="notice">A reversal reduced your balance. Earn enough to cover it before requesting a withdrawal.</p>');
  $('#hello').textContent='Hello, '+(p.name || 'Member').split(' ')[0];
  $('#unit').innerHTML=`<button data-unit="points" aria-pressed="${!dollars}">Points</button><button data-unit="usd" aria-pressed="${dollars}">USD</button>`;
  const current=$('#page-tabs');
  current.innerHTML=Object.entries(tabs).filter(([id])=>{
    if (id==='admin') return p.is_admin;
    if (id==='bonuses') return extra && extra.enabled!==false;
    return true;
  }).map(([key,label])=>`<button data-tab="${key}" ${ctx.page===key?'aria-current="page"':''}>${label}</button>`).join('');
}
async function refresh(ctx,notify=false) {
  const revision=++ctx.revision;
  const previous=ctx.profile?.balance;
  const [profile,extra] = await Promise.all([
    ctx.s.rpc('my_profile_summary'),
    ctx.s.rpc('get_user_dashboard_extended').catch(()=>null)
  ]);
  if (revision!==ctx.revision || ctx.signal.aborted) return;
  if (!profile) throw Error('Account details unavailable. Try signing in again.');
  if (extra?.pending_withdrawal_points==null) {
    const records=await ctx.s.withdrawals().catch(()=>[]);
    ctx.pending=records.filter(w=>['requested','under_review','approved'].includes(w.status)).reduce((s,w)=>s+Number(w.points),0);
  }
  if (profile.claims_count != null) ctx.started=Number(profile.claims_count);
  else if (ctx.started==null) {
    ctx.direct=await ctx.s.direct().catch(()=>null);
    ctx.started=ctx.direct?.[1]?.length || 0;
  }
  if (ctx.signal.aborted || revision!==ctx.revision) return;
  ctx.profile=profile; ctx.extra=extra;
  ctx.unit=store.get('qf_currency') || extra?.currency_mode || 'points';
  repaint(ctx);
  if (notify && previous!=null && profile.balance>previous) {
    sound('points'); toast('Balance increased by '+ctx.points(profile.balance-previous)+'.');
  } else if (extra?.newly_unlocked?.length) toast('Achievement unlocked: '+extra.newly_unlocked[0].title);
}
async function activity(ctx,host) {
  let offset=0;
  host.innerHTML=`<div class="between"><h2>Activity</h2><button class="btn secondary small" data-refresh>Refresh</button></div>
    <div class="card" id="records"></div><button id="more" class="btn secondary small" hidden>Load more</button>`;
  const more=$('#more',host), records=$('#records',host);
  const render=x=>row(`${Number(x.delta)>0?'+':''}${ctx.points(x.delta)}`,
    [readable(x.reason),esc(x.network),esc(x.offer_name)].filter(Boolean).join(' · '),
    `<small>${x.started_at?'Started '+time(x.started_at)+'<br>':''}${time(x.created_at)}</small>`);
  if (!demo) {
    const details=document.createElement('details');
    details.innerHTML='<summary>Community activity</summary><div class="card stack"><p>Loading…</p></div>';
    host.append(details);
    details.addEventListener('toggle',async()=>{
      if (details.open) {
        try { await (await import('./community.js')).memberFeed(ctx,$('.card',details)); }
        catch { $('.card',details).textContent='No community activity available.'; }
      }
    });
  }
  async function load() {
    const recordsPage=await ctx.s.activity(offset);
    records.insertAdjacentHTML('beforeend',list(recordsPage,render,offset?'End of history.':'No point transactions yet.'));
    offset+=recordsPage.length;
    more.hidden=recordsPage.length<50;
  }
  more.onclick=()=>busy(more,load);
  await load();
}
async function openPage(ctx,page=ctx.page) {
  if (ctx.signal.aborted || !(page in tabs) || (page==='admin' && !ctx.profile.is_admin)) return;
  ctx.page=page;
  const region=$('#page');
  const host=document.createElement('div');
  host.className='view stack';
  region.replaceChildren(host);
  host.innerHTML='<p role="status">Loading…</p>';
  $$('#page-tabs button').forEach(b=>{
    if (b.dataset.tab===page) b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
  try {
    if (page==='activity') await activity(ctx,host);
    else {
      const view=await pages[page]();
      if (host.isConnected) await view.mount(ctx,host);
    }
  } catch (e) {
    host.innerHTML=`<div class="card stack"><p>${esc(e.message)}</p><button class="link" data-refresh>Try again</button></div>`;
  }
}
function stop() {
  clearInterval(refreshTimer);
  lifecycle?.abort();
}
window.addEventListener('qf:logout',stop);
export async function start(service,target={}) {
  stop();
  lifecycle=new AbortController();
  const ctx = {
    signal:lifecycle.signal, s:service, page:target.page||'earn',category:target.category||'all',offerType:target.category,method:target.method,
    revision:0,points:value=>ctx.unit==='usd'?usd(value):fmt(value)+' pts',
    refresh:notify=>refresh(ctx,notify), go:page=>openPage(ctx,page),
    reload:async()=>{await refresh(ctx);await openPage(ctx);}
  };
  await styles();
  close();
  for (const id of ['guest','guest-tools','links']) $('#'+id).hidden=true;
  root.hidden=tools.hidden=false;
  document.body.classList.add('member');
  tools.innerHTML='<div id="unit" class="switcher" aria-label="Balance unit"></div><button id="logout" class="btn secondary small">Log out</button>';
  $('#logout').onclick=()=>service.logout();
  root.innerHTML=`${demo?'<div class="notice demo-line"><strong>Demo mode</strong> Sample data only. No real accounts, partner tracking or payments.</div>':''}
    <div class="between welcome"><h1 id="hello">Welcome</h1><button class="link" data-refresh>Refresh balance</button></div>
    <section id="balance" aria-label="Account summary"></section>
    <nav id="page-tabs" aria-label="Dashboard"></nav>
    <div id="page"><p role="status">Loading your dashboard…</p></div>`;
  goTop();
  root.onclick=e=>{
    const b=e.target.closest('button');
    if (b?.dataset.tab) busy(b,()=>ctx.go(b.dataset.tab));
    if (b?.hasAttribute('data-refresh')) busy(b,async()=>{
      ctx.direct=null; ctx.nets=null;
      if (!ctx.profile) return start(service,target);
      if (ctx.page==='cash' && $('#cash-form')) await ctx.refresh();
      else await ctx.reload();
      toast('Balance refreshed.');
    });
  };
  $('#unit').onclick=e=>{
    const mode=e.target.dataset.unit;
    if (!mode || mode===ctx.unit || !ctx.profile) return;
    store.set('qf_currency',mode);
    ctx.unit=mode;
    repaint(ctx);
    if (['earn','bonuses','activity'].includes(ctx.page)) ctx.go();
    service.rpc('set_currency_preference',{p_mode:mode}).catch(()=>toast('Unit saved on this device.'));
  };
  try {
    await service.initMember();
    await ctx.refresh();
    if (ctx.signal.aborted) return;
    await ctx.go();
    if (!demo) {
      const poll=async()=>{
        if (document.hidden || ctx.signal.aborted || !service.loggedIn() || ctx.polling) return;
        ctx.polling=true;
        try {
          const balance=await service.rpc('my_balance');
          if (Number(balance)!==Number(ctx.profile.balance)) {
            await ctx.refresh(true);
            if (ctx.page==='activity') ctx.go();
          }
        } catch {} finally {ctx.polling=false;}
      };
      refreshTimer=setInterval(poll,45000);
      document.addEventListener('visibilitychange',poll,{signal:ctx.signal});
    }
  } catch(e) {
    if (ctx.signal.aborted) return;
    $('#page').innerHTML=`<div class="card stack"><p>${esc(e.message)}</p><button class="link" id="retry">Retry</button></div>`;
    $('#retry').onclick=()=>start(service,target).catch(fail);
  }
}



