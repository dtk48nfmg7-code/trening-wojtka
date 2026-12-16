// Trening Wojtka: praca offline. Zmień VER przy każdej publikacji.
const VER = 'trening-v11';
const SHELL = ['./', './index.html', './exercises.json', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VER);
    await c.addAll(SHELL);
    // klipy w tle: apka działa offline także na treningu bez zasięgu
    try {
      const ex = await (await fetch('./exercises.json')).json();
      const media = ex.filter(x => x.source && !x.noClip).flatMap(x => [`./v/${x.id}.mp4`, `./v/${x.id}.jpg`])
        .concat(ex.filter(x => x.viz).flatMap(x => ['./' + x.viz, './' + x.vizPoster]));
      await Promise.all(media.map(u => c.add(u).catch(() => {})));
    } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VER) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // wideo: Safari wysyła Range, odpowiadamy wycinkiem z pamięci
  if (u.pathname.endsWith('.mp4')) { e.respondWith(video(r)); return; }
  // strona i lista ćwiczeń: najpierw sieć, bez sieci pamięć
  if (u.origin === location.origin && (r.mode === 'navigate' || u.pathname.endsWith('.json'))) {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
    return;
  }
  // reszta (ikony, czcionki): najpierw pamięć
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const cp = res.clone(); caches.open(VER).then(c => c.put(r, cp)); }
    return res;
  })));
});

async function video(r) {
  const c = await caches.open(VER);
  let full = await c.match(r.url);
  if (!full) {
    try { full = await fetch(r.url); if (full.ok) await c.put(r.url, full.clone()); else return full; }
    catch (_) { return new Response('', { status: 504 }); }
  }
  const range = r.headers.get('range');
  if (!range) return full;
  const buf = await full.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = +m[1] || 0, end = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' }
  });
}
