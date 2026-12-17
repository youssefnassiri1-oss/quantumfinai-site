
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let msg={};
  try { msg=e.data?.json()||{}; } catch {}
  e.waitUntil(self.registration.showNotification(msg.title||'QuantumFinAI',{
    body:msg.body||'Your balance was updated.', icon:'/assets/icon-512.png',badge:'/assets/favicon-32.png',
    tag:msg.tag||'qf-credit',data:{url:msg.url||'/'}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const link=new URL(e.notification.data?.url||'/',self.location.origin);
  const url=link.origin===self.location.origin?link.href:'/';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(tabs=>{
    const home=tabs.find(t=>new URL(t.url).origin===self.location.origin);
    return home?home.focus():self.clients.openWindow(url);
  }));
});



