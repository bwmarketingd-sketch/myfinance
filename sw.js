// abre sem internet: tenta a rede, senão usa a cópia guardada
const C="mf-2.11.0", F=["./","config.js","fb.js","manifest.webmanifest","icone-192.png"];
self.addEventListener("install",e=>{ e.waitUntil(caches.open(C).then(c=>c.addAll(F))); self.skipWaiting(); });
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{ const u=new URL(e.request.url); if(e.request.method!=="GET"||u.pathname.startsWith("/__/")||(u.origin!==location.origin&&!/^fonts\./.test(u.hostname))) return;
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok||r.type==="opaque"){ const k=r.clone(); caches.open(C).then(c=>c.put(e.request,k)); } return r; }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match("./")))); });
