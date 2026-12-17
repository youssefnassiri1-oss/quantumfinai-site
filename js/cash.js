
import {validateAmount} from './rewards.js';
import {demo, withdrawals} from './config.js';
import {$, esc, busy, list, row, badge, toast, time, confirmAction, usd, fmt, method, minimum,icon} from './core.js';

function formHTML(options,active) {
  return `<form class="card" id="cash-form">
    <h3>${demo?'Simulate a withdrawal':'Redeem points'}</h3>
    <label>Payout method<select name="method">${options.map(x=>`<option value="${esc(x.code)}" ${active===x.code?'selected':''}>${esc(x.label)} · min. ${fmt(minimum(x))} pts</option>`).join('')}</select></label>
    <label for="redeem-amount">Points to redeem</label>
    <div class="between"><input id="redeem-amount" type="number" inputmode="numeric" step="1" name="amount" required placeholder="5000">
      <button class="btn small secondary" id="max" type="button">Max</button></div>
    <div class="estimate" aria-live="polite"></div>
    <label><span id="field-name"></span><input name="recipient" required maxlength="100" autocomplete="off" ${demo?'readonly':''}></label>
    <label id="store-country" hidden>Gift card country or store region<input name="region" maxlength="40" ${demo?'readonly value="Demo store"':''}></label>
    <p class="mini" id="cash-help"></p>
    <button type="submit" class="btn">${demo?'Review simulation':'Review withdrawal'}</button>
    <p class="mini">${demo?'This exercise uses a fictional recipient and demo points. No money is sent.':'Requests are reviewed manually. Points are held until paid or returned after cancellation or rejection.'}</p>
  </form>`;
}
function setup(ctx,form,options) {
  const {amount,recipient,region}=form.elements;
  const select=form.elements.method;
  const chosen=()=>options.find(o=>o.code===select.value);
  const estimate=()=>$('.estimate',form).textContent=usd(Math.max(0,Number(amount.value)))+' USD';
  function update() {
    const m=method(select.value);
    ctx.method=m.code;
    const min=minimum(chosen());
    amount.min=min;
    amount.placeholder=String(min);
    recipient.type=m.gift||m.code==='paypal'?'email':'text';
    recipient.value=demo?(recipient.type==='email'?'alex@example.com':'DEMO-RECIPIENT'):'';
    $('#field-name',form).textContent=m.field;
    $('#store-country',form).hidden=!m.gift;
    region.required=m.gift;
    if (!demo) region.value='';
    $('#cash-help',form).textContent=m.hint+' Minimum '+fmt(min)+' points ('+usd(min)+').';
    estimate();
  }
  select.onchange=update;
  amount.oninput=estimate;
  update();
  $('#max',form).onclick=e=>busy(e.currentTarget,async()=>{
    amount.value=Math.max(0,Number(await ctx.s.rpc('my_balance')));
    estimate();
  });
  form.onsubmit=e=>{
    e.preventDefault();
    const m=method(select.value);
    const points=Number(amount.value);
    const target=recipient.value.trim();
    const country=region.value.trim();
    busy($('[type=submit]',form),async()=>{
      const option = options.find(item=>item.code===m.code);
      validateAmount(option,points,Number(await ctx.s.rpc('my_balance')));
      if (!target || (m.gift && !country)) throw Error('Check the recipient and region.');
      const dest=JSON.stringify({recipient:target,...(m.gift ? {region:country} : {})});
      if (dest.length>200) throw Error('Your recipient details are too long.');
      confirmAction(demo?'Review simulation':'Confirm your withdrawal',
        `<div class="rows">${row(esc(m.label),esc(m.field),icon(m.code))}
          ${row('Recipient',esc(target),m.gift?esc(country):'')}
          ${row('Points to hold',fmt(points)+' pts',usd(points)+' USD')}</div>
          <p class="mini">${demo?'This will only affect your demo balance.':'Check the method and recipient. Your points will be held during manual review. You can cancel before review begins.'}</p>`,
        demo?'Simulate request':'Submit request',async()=>{
          if (ctx.signal.aborted) throw Error('Session closed.');
          validateAmount(option,points,Number(await ctx.s.rpc('my_balance')));
          const id=await ctx.s.rpc('request_withdrawal',{p_method:m.code,p_points:points,p_destination:dest});
          if (!id) throw Error('This request needs account review. Please contact support.');
          form.reset();
          toast('Request recorded. Reference '+id);
          await ctx.reload();
        });
    });
  };
}
export async function mount(ctx,host) {
  const [options,history]=await Promise.all([ctx.s.payouts(),ctx.s.withdrawals()]);
  const usable=options.filter(m=>method(m.code));
  const enabled=(withdrawals||demo)&&usable.length;
  host.innerHTML=`<h2>Cash out</h2>
    <div class="columns">${enabled?formHTML(usable,ctx.method):'<p class="card">Withdrawal requests are currently unavailable.</p>'}
    <div class="card"><h3>Withdrawal requests</h3>${list(history,w=>row(
      `${fmt(w.points)} pts · ${esc(method(w.method_code)?.label || w.method_code)}`,
      `${time(w.created_at)}<br>${esc(w.id)}<br>${badge(w.status)} ${esc(w.admin_note)}`,
      w.status==='requested'?`<button class="btn small secondary" data-cancel="${esc(w.id)}">Cancel</button>`:usd(w.points)),
      'No withdrawal requests yet.')}</div></div>`;
  if (enabled) setup(ctx,$('form',host),usable);
  host.onclick=e=>{
    const id=e.target.closest('[data-cancel]')?.dataset.cancel;
    if (!id) return;
    confirmAction('Cancel this request?',`<p>${esc(id)}. Your held points will be returned if cancellation succeeds.</p>`,
      'Cancel request',async()=>{
        const result=await ctx.s.rpc('cancel_withdrawal',{p_id:id});
        if (result===false) throw Error('Request could not be cancelled. Refresh your history.');
        await ctx.reload();toast('Request cancelled.');
      },true);
  };
}



