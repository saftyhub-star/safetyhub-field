/* 무료 현장서류 - 오프라인 사용: 네트워크 우선, 끊기면 저장본 */
const CACHE='sh-field-v18';
const FILES=['./','index.html','app.css','fonts/pretendard.css','js/icons.js','js/core.js','js/ads.js','js/member.js','js/sheets.js','js/board.js','js/roster.js','js/xlsx.js','js/photoedit.js','js/jobs.js','js/promo.js','js/scan.js','js/form.js','js/app.js','data/topics.js','vendor/capacitor.js','vendor/jspdf.umd.min.js','vendor/html2canvas.min.js','vendor/exceljs.min.js','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||caches.match('index.html'))))});
