const V='registro-v2',F=['./','index.html','app.js','box.js','pdf.min.js','pdf.worker.min.js','zxing.js','zxing_reader.wasm','manifest.json','icon.png'];
self.oninstall=e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>skipWaiting()));
self.onactivate=e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()));
// prima la rete (così gli aggiornamenti arrivano), senza rete la copia salvata
self.onfetch=e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))};
