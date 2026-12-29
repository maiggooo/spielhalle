// Offline-Modus: Mit Netz wird immer frisch geladen (und gespeichert), ohne Netz kommt die gespeicherte Version.
// Wizard und Lügner brauchen trotzdem Netz (Firebase), Firebase-Anfragen werden hier nicht angefasst.
const CACHE = "spielhalle";
const CORE = [
  "./", "index.html", "site.css", "site.js", "favicon.png", "manifest.json",
  "derduemmstefliegt.html", "fragen.json", "abraeumen.html", "abraeumen-kategorien.js", "zuendschnur.html", "stirnraten.html",
  "spyfall.html", "werwolf.html", "werwolf-online.js", "wizard.html", "multiplayer.js", "fx.js", "spiele.js",
  "luegner.html", "luegner.css", "luegner.js", "luegner-regeln.js", "luegner-art.js", "qr.js",
  "metes-corner.html", "le-mete.html", "mete.js", "hinterzimmer.html",
  "hinterzimmer/atlas.webp", "hinterzimmer/atlas.js", "hinterzimmer/logik.js", "hinterzimmer/spiel.js", "fonts.css", "datenschutz.html",
  "fonts/limelight-latin.woff2", "fonts/limelight-latin-ext.woff2", "fonts/lilita-one-latin.woff2", "fonts/lilita-one-latin-ext.woff2",
  "fonts/outfit-latin.woff2", "fonts/outfit-latin-ext.woff2"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
