
import {busy,toast,row,store} from './core.js';
const publicKey='BGUdX_Jqixrlpr-9m6yscg1LtsYtx71ehi1kbqS1mR_O-grlO_RSocRmTVPxVSrO0u4Jwn9MSv_mkbl75IHfiuc';
const getSubscription=async()=>(await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();

export async function init(ctx,host) {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    host.textContent='Your browser does not support notifications.';
    return;
  }
  const paint=async()=>{
    const on=Notification.permission==='granted' && await getSubscription() && store.get('qf_push_on')==='1';
    host.innerHTML=row('Browser alerts','',`<button class="btn small secondary" data-alert="${on?'off':'on'}">${on?'Turn off':'Turn on'}</button>
      ${on?'<button class="link" data-alert="test">Send a test</button>':''}`);
  };
  await paint();
  host.onclick=e=>{
    const btn=e.target.closest('[data-alert]');
    if (!btn) return;
    busy(btn,async()=>{
      switch (btn.dataset.alert) {
        case 'on': {
          if (await Notification.requestPermission()!=='granted') throw Error('Browser notifications are blocked.');
          await navigator.serviceWorker.register('/sw.js',{scope:'/'});
          const reg=await navigator.serviceWorker.ready;
          const sub=await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({
            userVisibleOnly:true,applicationServerKey:publicKey
          });
          const {endpoint,keys}=sub.toJSON();
          await ctx.s.rpc('save_push_subscription',{p_endpoint:endpoint,p_p256dh:keys.p256dh,p_auth:keys.auth});
          store.set('qf_push_on','1');toast('Alerts enabled.');break;
        }
        case 'off': {
          const sub=await getSubscription();
          if (sub) {
            await ctx.s.rpc('delete_push_subscription',{p_endpoint:sub.endpoint});
            await sub.unsubscribe();
          }
          store.remove('qf_push_on');toast('Alerts turned off.');break;
        }
        case 'test': {
          const sub=await getSubscription();
          if (!sub) throw Error('Enable alerts first.');
          await ctx.s.edge('send-push',{test:true,sub:sub.toJSON()});toast('Test sent.');break;
        }
      }
      await paint();
    });
  };
}



