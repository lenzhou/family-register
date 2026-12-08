const CACHE='fr-offline-v1';
const FILES=['./','index.html','shim.js','manifest.webmanifest','icon-180.png','icon-512.png','vendor/echarts.min.js','vendor/china.js','vendor/world.js','vendor/pinyin-pro.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('fr-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
const getMedia=id=>new Promise((res,rej)=>{const r=indexedDB.open('family-register',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('blobs')};r.onerror=()=>rej(r.error);r.onsuccess=()=>{const q=r.result.transaction('blobs').objectStore('blobs').get(id);q.onsuccess=()=>{res(q.result);r.result.close()};q.onerror=()=>rej(q.error)}});
async function media(req,id){
  const m=await getMedia(id); if(!m) return new Response('',{status:404});
  const size=m.buf.byteLength, h={'Content-Type':m.type,'Accept-Ranges':'bytes'};
  const r=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range')||'');
  if(r){ let a=r[1]?+r[1]:size-+r[2], b=r[1]&&r[2]?Math.min(+r[2],size-1):size-1; a=Math.max(0,a);
    return new Response(m.buf.slice(a,b+1),{status:206,headers:{...h,'Content-Range':`bytes ${a}-${b}/${size}`,'Content-Length':b-a+1}}); }
  return new Response(m.buf,{headers:{...h,'Content-Length':size}});
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url); if(u.origin!==location.origin) return;
  const i=u.pathname.indexOf('/_blob/');
  if(i>=0) return e.respondWith(media(e.request,decodeURIComponent(u.pathname.slice(i+7))));
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)));
});
