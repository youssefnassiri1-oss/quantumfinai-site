
import {demo} from './config.js';
import {$, panel, busy, list, row, badge, esc, fmt, toast, close, sound, copy, date} from './core.js';

async function welcome(ctx) {
  const state=await ctx.s.rpc('get_welcome_reward_state');
  if (!state) throw Error('No bonus is available.');
  const {tiers=[],reward}=state;
  if (reward?.status==='claimed') return toast('Welcome reward already collected.');
  const box=panel('Welcome reward',`
    <div class="guide"><span class="coin-art" aria-hidden="true"></span><h3>${demo?'Sample reward':'Reveal your bonus'}</h3>
    <p>${demo?'This sample adds 100 demo points.':'The server determines your reward once. Your result is saved until you collect it.'}</p></div>
    <button class="btn full" id="reveal">Reveal reward</button>
    ${tiers.length?`<details><summary>Reward probabilities</summary>${list(tiers,t=>row(esc(t.label),
      fmt(t.points)+' pts',(Number(t.probability_bps)/100).toFixed(2)+'%'))}</details>`:''}`);
  const reveal=$('#reveal',box);
  const result=outcome=>{
    if (!box.isConnected) return;
    $('.coin-art',box)?.classList.add('reveal-coin');
    $('h3',box).textContent=ctx.points(outcome.points);
    $('p',box).textContent=outcome.points>0?'Collect your reward to add it to your balance.':'No extra points this time. You can still earn from partner tasks.';
    reveal.textContent=outcome.points>0?'Collect reward':'Finish';
    reveal.onclick=()=>busy(reveal,async()=>{
      const r=await ctx.s.rpc('claim_welcome_reward');
      close();sound('success');toast(r?.points?ctx.points(r.points)+' collected.':'Welcome step completed.');
      await ctx.reload();
    });
  };
  if (reward?.status==='rolled') result(reward);
  else reveal.onclick=()=>busy(reveal,async()=>result(await ctx.s.rpc('roll_welcome_reward')));
}
async function referrals(ctx,el) {
  const r=await ctx.s.rpc('get_my_referral_summary');
  if (!el.isConnected) return;
  const link=location.origin+'/?ref='+encodeURIComponent(r.code);
  el.innerHTML=`<h3>Invite friends</h3>
    <p class="mini">${demo?'This is a sample link for the demo.':'Earn a commission when friends earn points from partners. Bonus points do not count.'}</p>
    <div class="copy"><input aria-label="Referral link" readonly value="${esc(link)}"><button class="btn small">Copy</button></div>
    ${row('Total referrals',fmt(r.pending)+' pending · '+fmt(r.verified)+' verified',fmt(r.total))}
    ${row('Referral earnings',Number(r.conversion_rate || 0)+'% conversion',ctx.points(r.earnings_points))}
    ${list(r.recent,x=>row(esc(x.alias),badge(x.status)+' '+date(x.created_at),ctx.points(x.earned_points)),'No referrals yet.')}`;
  $('button',el).onclick=()=>copy(link);
}
export async function mount(ctx,host){
  const d=ctx.extra;
  if (!d || d.enabled===false) {host.innerHTML='<p>Bonuses are not available right now.</p>';return;}
  const level=d.current_level||{}, next=d.next_level, total=Number(d.lifetime_points||0);
  const progress=next?Math.max(0,(total-(level.min_points||0))/Math.max(1,next.min_points-(level.min_points||0))):1;
  const streak=Number(d.current_streak || 0);
  const days=d.checkin_today&&streak>0?1+((streak-1)%7):streak%7;
  const welcomeReady=d.welcome_reward?.eligible || d.welcome_reward?.reward?.status==='rolled';
  host.innerHTML=`<div class="between"><h2>Bonuses</h2>${welcomeReady?'<button class="btn small" id="bonus">Welcome reward</button>':''}</div>
    ${d.bonus_locked_points>0?`<p class="notice">${ctx.points(d.bonus_locked_points)} in bonus points unlock after ${ctx.points(d.bonus_unlock_real_pts)} in partner earnings.</p>`:''}
    <div class="columns">
    <div class="stack"><div class="card stack"><h3>Daily check-in</h3>
      <p>${streak}-day streak</p>
      <div class="calendar">${Array.from({length:7},(_,i)=>`<span class="${i<days?'done':''}"><small>Day ${i+1}</small><b>${i<days?'✓':i===6?'★':'+'}</b></span>`).join('')}</div>
      <button id="daily" class="btn small" ${d.checkin_today?'disabled':''}>${d.checkin_today?'Checked in today':'Check in'}</button>
    </div>
    <div class="card stack"><h3>${esc(level.name||'Beginner')} level</h3>
      <progress aria-label="Level progress" max="1" value="${progress}"></progress>
      <p class="mini">${next?ctx.points(total)+' / '+ctx.points(next.min_points)+' · '+esc(next.name):'You have reached the top level.'} ${esc(level.perks)}</p>
      <h3>Achievements</h3>
      ${list(d.achievements,a=>row(esc(a.title),esc(a.description)+(a.reward_points?' · '+ctx.points(a.reward_points):''),badge(a.unlocked?'completed':'locked')))}
    </div></div>
    <div class="card stack" id="referrals"><h3>Invite friends</h3><p>Loading…</p></div></div>`;
  const btn=$('#daily',host);
  btn.onclick=()=>busy(btn,async()=>{
    const r=await ctx.s.rpc('claim_daily_checkin');
    if (!r.already_claimed) sound('points');
    toast(r.already_claimed?'You already checked in today.':ctx.points(r.points)+' collected.');
    await ctx.reload();
  });
  if (welcomeReady) $('#bonus',host).onclick=e=>busy(e.currentTarget,()=>welcome(ctx));
  const ref=$('#referrals',host);
  referrals(ctx,ref).catch(()=>ref.innerHTML='<p>Referral information is unavailable right now.</p>');
}



