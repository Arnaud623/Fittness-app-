// Eerst de bewaarde kopie (snel, ook bij slecht bereik); op de achtergrond verversen voor de volgende keer.
const CACHE = 'fitness-v12'
const BESTANDEN = ['./', 'index.html', 'stijl.css', 'data.js', 'uitleg.js', 'logica.js', 'app.js', 'manifest.webmanifest', 'icoon-180.png', 'icoon-192.png']
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BESTANDEN))))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return
  const vers = fetch(e.request).then(async antwoord => {
    if (antwoord.ok) await (await caches.open(CACHE)).put(e.request, antwoord.clone())
    return antwoord
  })
  e.respondWith(caches.match(e.request).then(kopie => kopie || vers))
  e.waitUntil(vers.catch(() => {}))
})
