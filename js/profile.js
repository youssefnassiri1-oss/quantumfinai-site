
import {demo,support} from './config.js';
import {$,esc,date,toast,busy,badge,row,confirmAction,store,sound,copy,download} from './core.js';

export async function mount(ctx,host) {
  const p=ctx.profile;
  host.innerHTML=`<h2>Profile</h2><div class="columns">
  <div class="stack">
    <section class="card">
      <div class="identity"><span class="avatar">${esc((p.name||'M').slice(0,1).toUpperCase())}</span>
        <div><h3>${esc(p.name||'Member')}</h3><p>${esc(p.email)}</p></div></div>
      ${row('Account status','',badge(p.status||'normal'))}
      ${row('Joined','',date(p.created_at))}
      ${row('Email','',p.email_verified?badge('verified'):'<button class="btn small secondary" data-profile="verify">Verify email</button>')}
    </section>
    <section class="card stack"><h3>Support & tracking ID</h3>
      <p>For missing points, share this ID, the offer name and the completion date with the partner.</p>
      <div class="copy"><input aria-label="Tracking ID" readonly value="${esc(p.id)}"><button class="btn small" data-profile="copy">Copy ID</button></div>
      <a class="link" href="mailto:${support}">Contact support</a></section>
  </div>
  <div class="stack">
    <section class="card"><h3>Preferences</h3>
      ${row('Interface sounds','',`<button class="btn small secondary" data-sound data-profile="sound" aria-pressed="${store.get('qf_snd')==='1'}"></button>`)}
      <div id="alerts">${demo?'<p class="mini">Browser alerts are available on the live site.</p>':''}</div>
    </section>
    <section class="card stack"><h3>Your data</h3>
      <p>Manage your information and privacy preferences. Contact support to correct your email or ask for a review.</p>
      <div class="actions">
        <button class="btn small secondary" data-privacy>Privacy choices</button>
        <button class="btn small secondary" data-profile="name">Edit name</button>
        <button class="btn small secondary" data-profile="export">Download my data</button>
        <button class="link" style="color:var(--danger)" data-profile="delete">${demo?'Reset demo':'Delete account'}</button>
      </div>
    </section>
  </div></div>`;
  const snd=$('[data-sound]',host);
  const paintSound=()=>{snd.textContent=store.get('qf_snd')==='1'?'Turn off':'Turn on';};
  paintSound();
  if (!demo) import('./alerts.js').then(m=>m.init(ctx,$('#alerts',host))).catch(()=>{});
  host.onclick=e=>{
    const b=e.target.closest('[data-profile]');
    if (!b) return;
    busy(b,async()=>{
      switch(b.dataset.profile) {
        case 'sound': {
          const on=store.get('qf_snd')!=='1';
          store.set('qf_snd',on?'1':'0');snd.ariaPressed=String(on);paintSound();sound('click');break;
        }
        case 'verify':
          await ctx.s.edge('send-verify');toast('Verification requested. Check your inbox.');break;
        case 'copy':return copy(p.id);
        case 'name':
          confirmAction('Edit your name',`<label>Display name<input name="display" maxlength="100" required value="${esc(p.name)}"></label>`,
            'Save changes',async data=>{
              const name=data.get('display').trim();
              if (!name) throw Error('Your name is required.');
              await ctx.s.rpc('my_privacy_correct',{p_name:name});await ctx.reload();toast('Name updated.');
            });break;
        case 'export': {
          const data=await ctx.s.rpc('my_privacy_export');
          data.privacy_choices=demo?store.json('qf_demo_privacy'):await ctx.s.rpc('my_privacy_get_choices');
          download('quantumfinai-my-data.json',JSON.stringify(data,null,2));break;
        }
        case 'delete':
          confirmAction(demo?'Reset the demo?':'Delete your account?',
            demo?'<p>This removes all sample activity from this tab.</p>':'<p>Download your records first. Deletion is permanent. Accounting records are de-linked and pending withdrawals need support.</p><label>Type DELETE to confirm<input name="confirmation" autocomplete="off" required pattern="DELETE"></label>',
            demo?'Reset demo':'Delete permanently',async data=>{
              if (!demo && data.get('confirmation')!=='DELETE') throw Error('Type DELETE to confirm.');
              await ctx.s.rpc('my_privacy_delete',{p_confirm:'DELETE'});
              if (!demo) {store.remove('qf_d');store.remove('qf_privacy');}
              else store.remove('qf_demo_privacy');
              ctx.s.logout();toast(demo?'Demo cleared.':'Account deleted.');
            },true);break;
      }
    });
  };
}



