/* Only immutable, public, same-origin app-shell assets. No user data or third parties are cached. */
const CACHE='anichan-shell-__VERSION__';
const ASSETS=__ASSETS__;
self.addEventListener('install', e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate', e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('anichan-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch', e=>{
  const req=e.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==self.location.origin||u.search||req.headers.has('authorization'))return;
  const scope=new URL(self.registration.scope);
  if(u.pathname===scope.pathname && req.mode==='navigate'){
    e.respondWith(fetch(req).catch(()=>caches.open(CACHE).then(c=>c.match(new URL('./index.html',scope)))));
    return;
  }
  if(!ASSETS.some(a=>new URL(a,scope).href===u.href))return;
  e.respondWith(caches.open(CACHE).then(c=>c.match(req)).then(hit=>hit||fetch(req)));
});
