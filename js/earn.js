
import {demo} from './config.js';
import {$, esc, busy, list, row, badge, toast, sound, time, panel, close, confirmAction} from './core.js';
import {NET_LOGOS, NET_LOGOS_WIDE} from './logos.js';

const categories={all:'All',games:'Games & apps',surveys:'Surveys',mixed:'Offerwalls'};
const labels={surveys:'Surveys',games:'Games & apps',mixed:'Mixed offers'};
const descriptions={
  surveys:'Answer questions on topics that match your profile.',
  games:'Play a game or try an app and complete its goals.',
  mixed:'Browse surveys, apps and other partner offers.'
};
const available = ['CPX Research','TheoremReach','Wannads','PubScale','MobiVortex','ayeT-Studios',
  'Offery','GemiAd','PixyLabs','Mooffers','Tapjoy','Sharklio','Moonetix'];
function category(net) {
  if (/survey|research|panel/i.test(net.network_type)||['CPX Research','TheoremReach'].includes(net.name)) return 'surveys';
  if (/games?|app|install/i.test(net.network_type)||['Tapjoy','ayeT-Studios'].includes(net.name)) return 'games';
  return 'mixed';
}
function logo(name) {
  const src=NET_LOGOS[name];
  if (src) return `<img class="net-logo${NET_LOGOS_WIDE[name]?' wide':''}" src="${src}" alt="" width="48" height="48" loading="lazy">`;
  const initials=name.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
  return `<span class="avatar" aria-hidden="true">${esc(initials)}</span>`;
}
function card(ctx,n) {
  const group=category(n);
  const completed=demo && ctx.s.done(n.name);
  return `<article class="card task">
    <div class="card-title">${logo(n.name)}<div><h3>${esc(n.name)}</h3>${badge(labels[group])}</div></div>
    <p>${esc(n.description || descriptions[group])}</p>
    <button data-partner="${esc(n.name)}" class="btn small ${completed?'secondary':''}">${completed?'View completion':demo?'Try sample task':'Open offers'}</button>
  </article>`;
}
function sample(ctx,name) {
  if (ctx.s.done(name)) {
    const box=panel('Sample task completed',`<p>You earned 250 demo points with ${esc(name)}. You can check the credit in Activity.</p><button class="btn full">View activity</button>`);
    $('button',box).onclick=()=>{close();ctx.go('activity');};
    return;
  }
  const box=panel(name,`<p class="notice">Sample task · 250 demo points</p>
    <form><label>Which activity would you most enjoy?
      <select required name="choice"><option value="">Choose an activity</option><option>Playing a game</option><option>Taking a survey</option><option>Trying an app</option></select></label>
      <p class="muted">Your answer stays in this preview. It is discarded when you finish the task.</p>
      <button type="submit" class="btn">Complete sample</button>
    </form>`);
  $('form',box).onsubmit=e=>{
    e.preventDefault();
    busy($('button',box),async()=>{
      ctx.s.tryPartner(name);
      close();sound('points');toast('250 demo points added.');
      await ctx.reload();
    });
  };
}
function chips(items,active,attr){
  return `<div class="filters">${Object.entries(items).map(([key,label])=>
    `<button aria-pressed="${key===active}" data-${attr}="${esc(key)}">${esc(label)}</button>`).join('')}</div>`;
}
export async function mount(ctx,host) {
  const [nets,direct]=await Promise.all([ctx.nets||ctx.s.networks(),ctx.direct||ctx.s.direct().catch(()=>null)]);
  if (!host.isConnected) return;
  ctx.nets=nets;
  ctx.direct=direct;
  const [offers,claims]=direct||[[],[]];
  const active=nets.filter(n=>(n.name==='CPX Research'||n.status==='partner')&&available.includes(n.name));
  const soon=nets.filter(n=>!active.includes(n));
  const taken=new Map(claims.slice().reverse().map(c=>[c.offer_id,c.status]));
  const filter=ctx.category==='apps'?'games':ctx.category;
  const filtered=active.filter(n=>filter==='all'||category(n)===filter);
  const types={all:'All'};
  offers.forEach(o=>{const c=o.category||'tasks';types[c]=c.charAt(0).toUpperCase()+c.slice(1);});
  const selected=Object.hasOwn(types,ctx.offerType)?ctx.offerType:'all';
  const directTasks=offers.filter(o=>selected==='all'||o.category===selected);
  host.innerHTML=`
    <div class="subhead"><h2>Partner offers</h2>${chips(categories,filter,'group')}</div>
    <p class="mini">${demo?'Try a sample to see how your balance changes. These tasks use demo points only.':'You earn 65% of the partner reward, rounded down to whole points. Activity shows your final credits.'}</p>
    <div id="brandbee" hidden></div>
    ${filtered.length?`<div class="earn-box">${filtered.map(n=>card(ctx,n)).join('')}</div>`:'<p class="empty">No matching partners right now. Try another category.</p>'}
    ${soon.length?`<details><summary>Upcoming partners (${soon.length})</summary><p>${soon.map(n=>esc(n.name)).join(' · ')}</p></details>`:''}
    <div class="subhead"><h2>Direct tasks</h2>${offers.length?chips(types,selected,'type'):''}</div>
    ${directTasks.length?`<div class="earn-box">${directTasks.map(o=>`<article class="card task">
      ${badge(o.category)}<h3>${esc(o.title)}</h3><p>${esc(o.description)}</p>
      <div class="between"><strong class="funds">${ctx.points(o.points)}</strong>
      ${taken.has(o.id)?badge(taken.get(o.id)==='pending'?'Started':taken.get(o.id)):`<button class="btn small" data-claim="${esc(o.id)}">Start task</button>`}</div></article>`).join('')}</div>`
      :`<p class="card">${direct?'No direct tasks in this category.':'Direct tasks did not load. Refresh to try again.'}</p>`}
    <h2>My tasks</h2><div class="card">${list(claims,c=>row(esc(c.offers?.title||'Task'),
      badge(c.status)+' '+esc(c.admin_note),c.status==='pending'?`<button class="btn small" data-proof="${esc(c.id)}">Submit proof</button>`:time(c.updated_at)),
      'You haven’t started any direct tasks yet.')}</div>`;
  if (!demo) import('./community.js').then(m=>m.featured(ctx,$('#brandbee',host))).catch(()=>{});
  host.onclick=e=>{
    const b=e.target.closest('button'); if (!b) return;
    const d=b.dataset;
    if (d.group || d.type) {
      if (d.group) ctx.category=d.group;
      if (d.type) ctx.offerType=d.type;
      const pos=window.scrollY;
      ctx.go().then(()=>{
        const next=$(d.group?'[data-group][aria-pressed=true]':'[data-type][aria-pressed=true]');
        next?.focus({preventScroll:true});window.scrollTo({top:pos,behavior:'instant'});
      });
    }
    if (d.partner) busy(b,async()=>{
      if (demo) return sample(ctx,d.partner);
      const {open}=await import('./partners.js');
      await open(d.partner,ctx);
    });
    if (d.claim) busy(b,async()=>{
      const result=await ctx.s.rpc('claim_offer',{p_offer:d.claim});
      if (!result) throw Error('This task needs review. Contact support.');
      if (!demo) import('./privacy.js').then(m=>m.monitor()).catch(()=>{});
      ctx.direct=null;ctx.started=null;await ctx.reload();toast('Task added to My tasks.');
    });
    if (d.proof) confirmAction('Submit proof','<label>Completion note (optional)<textarea name="note" rows="3" maxlength="400"></textarea></label>',
      'Submit for review',async data=>{
        const result=await ctx.s.rpc('submit_claim',{p_claim:d.proof,p_note:data.get('note').trim()});
        if (result==='too_fast') throw Error('Complete the task before submitting.');
        ctx.direct=null;await ctx.reload();toast('Submitted for review.');
      });
  };
}



