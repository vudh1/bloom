const CACHE='bloom-shell-v20';const SHELL=['./','./index.html','./manifest.webmanifest?v=7','./icon.svg','./dashboard.js?v=2','./push-config.js','./push-client.js?v=7'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('bloom-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(new URL(self.registration.scope).pathname))return;if(u.pathname.startsWith(new URL('./.bloom-install-key/',self.registration.scope).pathname)){e.respondWith(Response.redirect(self.registration.scope,302));return}if(u.pathname===new URL('./push-config.js',self.registration.scope).pathname){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put('./push-config.js',copy))}return r}).catch(()=>caches.match('./push-config.js')));return}if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-store'}).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put('./index.html',copy))}return r}).catch(()=>caches.match('./index.html')));return}e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))});
self.addEventListener('notificationclick',e=>{if(e.notification.tag && !e.notification.tag.startsWith('bloom-family-update'))return;e.notification.close();e.waitUntil((async()=>{const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const app=windows.find(c=>c.url.startsWith(self.registration.scope));if(app){await app.focus();return}await self.clients.openWindow(self.registration.scope)})())});

const PUSH_LABELS=Object.freeze({'contraction-start':'Contraction started','contraction-end':'Contraction ended','contraction-recorded':'Contraction recorded',movement:'New baby movement',edit:'Record updated',delete:'Record deleted','session-start':'Movement session started','session-end':'Movement session ended',test:'Test notification',update:'New family update'});
self.addEventListener('push',e=>{
  let body='New family update. Open Bloom to view.';
  try{
    const kinds=e.data?.json()?.kinds;
    if(Array.isArray(kinds)&&kinds.length&&kinds.length<=64&&kinds.every(k=>Object.hasOwn(PUSH_LABELS,k))){
      const counts=new Map();for(const k of kinds)counts.set(k,(counts.get(k)||0)+1);
      body=[...counts].map(([k,n])=>PUSH_LABELS[k]+(n>1?' (×'+n+')':'')).join(' · ');
    }
  }catch{}
  e.waitUntil(self.registration.showNotification('Bloom',{body,tag:'bloom-family-update-'+Date.now()+'-'+Math.random().toString(36).slice(2),icon:new URL('./icon.svg',self.registration.scope).href}));
});
