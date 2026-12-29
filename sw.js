/* Mahbir PWA: offline core, online-first updates, device-local progress. */
const CACHE='mahbir-app-v2';
const ROOT=new URL('./',self.location.href);
const FILES=['index.html','manifest.webmanifest','mahbir-portrait.jpeg','app-icon-192.png','app-icon-maskable.png','apple-touch-icon.png','urdu-audio-1.js','urdu-audio-2.js','urdu-audio-3.js','urdu-audio-4.js','story-audio/story-0.mp3','story-audio/story-1.mp3','story-audio/story-2.mp3','story-audio/story-3.mp3','story-audio/story-4.mp3','story-audio/story-5.mp3','story-audio/story-6.mp3'];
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
    // Safari's media player uses HTTP byte ranges. Never return a full
    // cached MP3 for a partial request; serve a correct 206 when offline.
    if(request.headers.has('range') && canonical.endsWith('.mp3')){
      let cached=await cache.match(key);
      if(!cached){
        try{return await fetch(request);}catch(e){return Response.error();}
      }
      const buffer=await cached.arrayBuffer();
      const size=buffer.byteLength;
      const range=/^bytes=(\d*)-(\d*)$/i.exec(request.headers.get('range'));
      if(!range)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
      const start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
      const end=range[1]&&range[2]?Math.min(size-1,Number(range[2])):size-1;
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});
      return new Response(buffer.slice(start,end+1),{status:206,headers:{
        'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':String(end-start+1)
      }});
    }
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
