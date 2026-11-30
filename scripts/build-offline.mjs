import { readdir, writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const assets = await readdir("dist/assets");
const version = createHash("sha256")
  .update(await readFile("dist/course.vault.json"))
  .update(assets.join("|"))
  .digest("hex")
  .slice(0, 12);
const paths = [
  "./",
  "./index.html",
  "./icon.svg",
  "./manifest.webmanifest",
  "./course.vault.json",
  ...assets.map((p) => "./assets/" + p),
];
await writeFile(
  "dist/sw.js",
  `const CACHE='obsh-${version}';
const CORE=${JSON.stringify(paths)};
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('obsh-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
 // Only public application files and encrypted envelopes are cached, never decrypted data.
 event.respondWith(fetch(request).then(response=>{if(response.ok){const clone=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,clone)));}return response;}).catch(async()=>{const cached=await caches.match(request);if(cached)return cached;if(request.mode==='navigate')return caches.match(new URL('./index.html',self.registration.scope));return Response.error();}));
});
`,
);
console.log(
  "Офлайн-оболочка собрана. Материалы PDF кэшируются после первого открытия.",
);
