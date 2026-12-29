/* Mahbir PWA: offline core, online-first updates, device-local progress. */
const CACHE='mahbir-app-v1';
const ROOT=new URL('./',self.location.href);
const FILES=['index.html','manifest.webmanifest','mahbir-portrait.jpeg','app-icon-192.png','app-icon-maskable.png','apple-touch-icon.png','urdu-audio-1.js','urdu-audio-2.js','urdu-audio-3.js','urdu-audio-4.js'];
const urls=FILES.map(file=>new URL(file,ROOT).href);
const indexURL=new URL('index.html',ROOT).href;
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(urls.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mahbir-app-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==ROOT.origin||!url.pathname.startsWith(ROOT.pathname))return;
  const navigation=request.mode==='navigate';
  const canonical=new URL(url.pathname,ROOT).href;
  if(!navigation&&!urls.includes(canonical))return;
  const key=navigation?indexURL:canonical;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(request);
      if(response.ok&&response.status===200&&response.type!=='opaque'){
        await cache.put(key,response.clone()).catch(()=>{});
        return response;
      }
      return (await cache.match(key))||response;
    }catch(err){
      const cached=await cache.match(key);
      if(cached)return cached;
      return Response.error();
    }
  })());
});
