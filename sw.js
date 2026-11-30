const CACHE='stockpulse-v4.3.2';
const SHELL=['./','./index.html','./manifest.json','./version.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png'];
const CDN_HOSTS=['cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.allSettled(SHELL.map(u=>c.add(u)))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

function swr(request,cache,key){
  return cache.match(key||request).then(hit=>{
    const net=fetch(request).then(res=>{
      if(res&&(res.ok||res.type==='opaque'))cache.put(key||request,res.clone());
      return res;
    }).catch(()=>hit);
    return hit||net;
  });
}

self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;
  const url=new URL(r.url);
  if(url.hostname.endsWith('.supabase.co')||url.hostname.endsWith('.supabase.in'))return;

  if(url.origin===location.origin){
    if(r.mode==='navigate'){
      e.respondWith(caches.open(CACHE).then(c=>swr(r,c,'./index.html')).then(res=>res||caches.match('./index.html')));
      return;
    }
    e.respondWith(caches.open(CACHE).then(c=>swr(r,c)));
    return;
  }
  if(CDN_HOSTS.includes(url.hostname)){
    e.respondWith(caches.open(CACHE).then(c=>swr(r,c)));
  }
});
