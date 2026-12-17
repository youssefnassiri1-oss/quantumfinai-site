
import {$,esc,fmt,time,busy,confirmAction,row,list,badge,toast,download,readable} from './core.js';
import {demo} from './config.js';

const nextStatus={requested:'under_review',under_review:'approved',approved:'paid'};
const names = {approved:'Approve',rejected:'Reject',under_review:'Start review', paid:'Mark paid',
  normal:'Clear',blocked:'Block',review:'Review',active:'Activate',paused:'Pause',in_contact:'In contact',
  partner:'Partner',planned:'Planned',resolve:'Resolve',reverse:'Reverse'};
function act(rpc, id, status) {
  return `<button class="btn secondary small" data-action="${rpc}" data-id="${esc(id)}" data-status="${status}">${names[status]}</button>`;
}
const columns=['Reference','Requested UTC','Member ID','Method','Points','USD','Recipient','Region','Status','Note'];
function record(w){
  let target;
  try {target=JSON.parse(w.destination);} catch {target=null;}
  return [w.id,w.created_at,w.user_id,w.method_code,w.points,(w.points/1000).toFixed(2),
    target?.recipient??w.destination,target?.region||'',w.status,w.admin_note||''];
}
function csv(rows){
  const quote=v=>'"'+String(v??'').replace(/^[\s]*[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
  return '\ufeff'+[columns,...rows].map(r=>r.map(quote).join(',')).join('\r\n');
}
const channelForm = nets=>`<form id="postback" class="card">
  <h3>Record a confirmation</h3>
  <label>Partner<select name="partner" required>${nets.map(n=>`<option value="${esc(n.id)}">${esc(n.name)}</option>`).join('')}</select></label>
  <label>Transaction ID<input name="txn" maxlength="120" required></label>
  <label>Type<select name="kind"><option>conversion</option><option>reversal</option></select></label>
  <label>Claim ID (optional)<input name="claim" maxlength="40"></label>
  <label>Points<input type="number" name="points" min="0" step="1"></label>
  <label class="check"><input type="checkbox" name="signature">Signature verified</label>
  <button type="submit" class="btn small">Review confirmation</button></form>`;
const newOffer=`<form id="new-offer" class="card">
  <h3>New direct offer</h3>
  <label>Partner<input name="partner" required maxlength="80"></label>
  <label>Title<input name="title" required maxlength="120"></label>
  <label>Description<textarea name="description" maxlength="1000"></textarea></label>
  <label>Category<select name="category"><option>tasks</option><option>surveys</option><option>games</option><option>apps</option><option>trials</option></select></label>
  <label>Points<input name="points" type="number" step="1" min="1" required></label>
  <label>Minimum seconds<input type="number" min="0" name="seconds"></label>
  <label>Maximum claims<input type="number" min="0" name="limit"></label>
  <label>Status<select name="state"><option>draft</option><option>active</option></select></label>
  <button class="btn small" type="submit">Save offer</button></form>`;

export async function mount(ctx,host) {
  if (demo || !ctx.profile.is_admin) throw Error('Administrator access required.');
  const {api,networks,rpc}=ctx.s;
  const [claims,requests,offers,flags,users,events,nets]=await Promise.all([
    api('offer_claims?select=*,offers(title)&status=in.(pending,completed,approved)&order=created_at.desc&limit=100'),
    api('withdrawal_requests?select=*&order=created_at.desc&limit=1000'),
    api('offers?select=id,title,points,status,min_seconds,max_claims,partners(name)&order=created_at.desc'),
    api('fraud_flags?select=*&resolved=eq.false&order=created_at.desc&limit=100'),
    api('user_risk?select=*&status=in.(review,blocked)&order=updated_at.desc'),
    api('postback_events?select=*,partners(name)&order=created_at.desc&limit=50'),
    networks()
  ]);
  if (!host.isConnected || ctx.signal.aborted) return;
  const rows=requests.map(record);
  const counts=new Map();
  for(const f of flags) counts.set(f.user_id,(counts.get(f.user_id)||0)+1);
  const userActions=id=>id?act('user',id,'review')+act('user',id,'blocked'):'';
  host.innerHTML=`<div class="between"><h2>Review center</h2><button class="link" data-refresh>Refresh records</button></div>
    <section class="card"><h3>Claims</h3>
    ${list(claims,c=>row(esc(c.offers?.title)+' '+badge(c.status),esc(c.user_id)+' · '+(counts.get(c.user_id)||0)+' flags<br>'+esc(c.proof_note),
      c.status==='approved'?act('reverse',c.id,'reverse'):(c.status==='completed'?act('claim',c.id,'approved'):'')+act('claim',c.id,'rejected')))}</section>
    <section class="card stack"><div class="between"><h3>Withdrawal requests</h3>
    <button id="export" class="btn small secondary">Export CSV</button></div>
    <p class="mini">Verify the latest status before paying manually. Only mark a request paid after you complete the transfer.</p>
    ${list(requests.filter(w=>Object.hasOwn(nextStatus,w.status)),w=>row(
      fmt(w.points)+' pts · '+esc(w.method_code)+' '+badge(w.status),
      esc(w.id)+'<br>'+esc(w.destination),act('withdrawal',w.id,nextStatus[w.status])+act('withdrawal',w.id,'rejected')),'No open requests.')}
    <details><summary>Latest ${rows.length} requests</summary>
    <div class="scroll-table"><table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r=>'<tr>'+r.map(c=>`<td>${esc(c)}</td>`).join('')+'</tr>').join('')}</tbody></table></div></details></section>
    <section class="card"><h3>Open flags</h3>${list(flags,f=>row(esc(f.kind)+' '+badge(f.severity),esc(f.detail)+' · '+time(f.created_at),
      userActions(f.user_id)+act('flag',f.id,'resolve')))}</section>
    <section class="card"><h3>Accounts under review</h3>${list(users,u=>row(esc(u.user_id),badge(u.status)+' '+esc(u.note),
      act('user',u.user_id,'normal')+(u.status==='blocked'?'':act('user',u.user_id,'blocked'))))}</section>
    <section class="card"><h3>Partner confirmations</h3>${list(events,p=>row(esc(p.partners?.name)+' · '+esc(p.external_txn_id),
      [esc(p.event_type),esc(p.offer_name),fmt(p.points)+' pts',p.started_at?time(p.started_at):'',time(p.created_at)].filter(Boolean).join(' · '),badge(p.signature_ok?'verified':'rejected')))}</section>
    <div class="columns">${channelForm(nets)}${newOffer}</div>
    <section class="card"><h3>Partner status</h3>${list(nets,p=>row(esc(p.name),badge(p.status||'planned'),
      ['planned','in_contact','partner'].filter(v=>v!==(p.status||'planned')).map(v=>act('partner',p.id,v)).join('')))}</section>
    <form id="review-settings" class="card"><label>IP review threshold (1–100)<input name="threshold" placeholder="Enter new value" type="number" required min="1" max="100"></label>
      <button type="submit" class="btn small">Update threshold</button></form>
    <section class="card"><h3>Direct offers</h3>${list(offers,o=>row(esc(o.title),esc(o.partners?.name)+' · '+fmt(o.points)+' pts '+badge(o.status),
      act('offer',o.id,o.status==='active'?'paused':'active')))}</section>`;
  async function finish() {
    ctx.direct=null;ctx.nets=null;await ctx.reload();toast('Records updated.');
  }
  host.onclick=e=>{
    const btn=e.target.closest('button');
    if (!btn) return;
    if (btn.id==='export') return download('QuantumFinAI-withdrawals-'+new Date().toISOString().slice(0,10)+'.csv',csv(rows),'text/csv;charset=utf-8');
    const {action,id,status}=btn.dataset;
    if (!action) return;
    const note=['claim','withdrawal','user','reverse'].includes(action);
    confirmAction(names[status]+'?',`<p>${readable(action)} · ${esc(id)}</p>${note?'<label>Review note<textarea name="note" maxlength="400"></textarea></label>':''}`,
      names[status],async data=>{
        const message=data.get('note')?.trim()||'';
        const handlers={
          claim:['admin_review_claim',{p_claim:id,p_status:status,p_note:message}],
          withdrawal:['admin_review_withdrawal',{p_id:id,p_status:status,p_note:message}],
          reverse:['admin_reverse_claim',{p_claim:id,p_note:message}],
          user:['admin_set_user_status',{p_user:id,p_status:status,p_note:message}],
          flag:['admin_resolve_flag',{p_id:id}],
          partner:['admin_set_partner_status',{p_id:id,p_status:status}],
          offer:['admin_set_offer_status',{p_offer:id,p_status:status}]
        };
        await rpc(...handlers[action]);await finish();
      },['rejected','blocked','reverse'].includes(status));
  };
  host.onsubmit=e=>{
    e.preventDefault();
    const form=e.target;
    const v=Object.fromEntries(new FormData(form));
    if (form.id==='postback') return confirmAction('Record confirmation?',`<p>${esc(v.kind)} · ${esc(v.txn)} · ${fmt(v.points)} pts</p>`,
      'Record',async()=>{
        await rpc('admin_record_postback',{p_partner:v.partner,p_txn:v.txn.trim(),p_type:v.kind,p_user:null,p_claim:v.claim.trim()||null,p_points:v.points?Number(v.points):null,p_sig:!!v.signature,p_raw:''});
        await finish();
      });
    busy(e.submitter,async()=>{
      if (form.id==='review-settings') await rpc('admin_set_setting',{p_key:'ip_score_threshold',p_value:v.threshold});
      if (form.id==='new-offer') {
        const id=await rpc('admin_save_offer',{p_partner:v.partner,p_title:v.title,p_description:v.description,p_category:v.category,p_points:Number(v.points),p_status:v.state});
        if(id && (v.seconds||v.limit)) await rpc('admin_set_offer_limits',{p_offer:id,p_min_seconds:Number(v.seconds),p_max_claims:Number(v.limit)});
      }
      await finish();
    });
  };
}



