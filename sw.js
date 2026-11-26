// WiseMan: il guscio dell'app resta disponibile offline; i dati li tiene data.js (IndexedDB).
const C = 'wiseman-v2';
const SHELL = ['./', 'index.html', 'sigillo.png', 'icon-192.png', 'favicon-32.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
// "Condividi" da un'altra app (Instagram, il browser, la galleria): arriva qui, va in IndexedDB e l'app lo manda
// (data.js, arrivi/ nel repository dei dati) dopo averti chiesto perché lo salvi
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('wiseman', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function condiviso(req) {
  let n = 0;
  try {
    const fd = await req.formData();
    const files = fd.getAll('file').filter(f => f && f.size).map(f => ({blob: f, nome: f.name || '', tipo: f.type || ''}));
    const v = {titolo: String(fd.get('title') || '').trim(), testo: String(fd.get('text') || '').trim(), url: String(fd.get('url') || '').trim(), files, quando: Date.now()};
    if (v.titolo || v.testo || v.url || files.length) {
      const db = await idb();
      await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, 'condiviso:' + v.quando); t.oncomplete = res; t.onerror = () => rej(t.error); });
      n = 1;
    }
  } catch (e) { n = -1; }
  return Response.redirect(new URL('./?condiviso=' + n + '#anticamera', self.registration.scope).href, 303);
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/condividi')) return e.respondWith(condiviso(e.request));
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('accesso.json')) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
