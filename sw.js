'use strict';
// Use only this installation's directory. Several Pages projects can share an origin.
const ROOT = self.registration.scope;
const PREFIX = 'mori-shell:' + encodeURIComponent(ROOT) + ':';
const CACHE = PREFIX + '1';
const assets = ['./','./style.css','./recipes.js','./base.js','./main.js',
  './peaks.svg','./icon.png','./manifest.webmanifest'];
const paths = new Map(assets.map(path=>[new URL(path,ROOT).href,path]));
paths.set(new URL('./index.html',ROOT).href,'./');

function isAsset(path,response){
  const type = response.headers.get('content-type') || '';
  if(!response.ok || response.redirected)return false;
  if(path==='./')return type.includes('text/html');
  if(path.endsWith('.js'))return /javascript|ecmascript/.test(type);
  if(path.endsWith('.css'))return type.includes('text/css');
  if(path.endsWith('.webmanifest'))return !type.includes('text/html');
  return type.startsWith('image/');
}

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const resources=await Promise.all(assets.map(async path=>{
    const url=new URL(path,ROOT).href;
    const response=await fetch(url,{cache:'reload',redirect:'error'});
    if(!isAsset(path,response))throw Error('离线资源暂不可用 '+path);
    return [url,response];
  }));
  const cache=await caches.open(CACHE);
  await Promise.all(resources.map(([url,response])=>cache.put(url,response)));
  await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  url.search='';url.hash='';
  const path=paths.get(url.href);
  if(!path)return;
  const key=new URL(path,ROOT).href;
  event.respondWith((async()=>{
    let response;
    try{response=await fetch(event.request)}catch{}
    if(response && isAsset(path,response)){
      try{const cache=await caches.open(CACHE);await cache.put(key,response.clone())}catch{}
      return response;
    }
    if(response && response.status<500)return response;
    const cache=await caches.open(CACHE);
    return (await cache.match(key))||response||Response.error();
  })());
});
