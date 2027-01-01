// Wird vom erzeugten Service Worker geladen (importScripts in vite.config.js).
self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch { /* leere Meldung: iOS verlangt trotzdem eine Anzeige */ }
  const bild = new URL('assets/icon-180.png', self.registration.scope).href;
  e.waitUntil(self.registration.showNotification(m.titel || '90Proof', {
    body: m.text || 'Es gibt etwas Neues.',
    icon: bild,
    badge: bild,
    tag: `fifa-tracker-${m.typ || 'neu'}`,
    renotify: true,
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((offen) => {
    const hier = offen.find((c) => c.url.startsWith(self.registration.scope));
    return hier ? hier.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
