// Self-destructing cleanup Service Worker for Manhattan Street Instagram App
// Unregisters any legacy Service Worker and clears old caches so Safari/Chrome always load fresh assets directly.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      } catch {
        // ignore cache cleanup errors
      }
      try {
        await self.registration.unregister();
      } catch {
        // ignore unregister errors
      }
      try {
        const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        clients.forEach((client) => {
          if (client && typeof client.navigate === 'function') {
            client.navigate(client.url).catch(() => {});
          }
        });
      } catch {
        // ignore client reload errors
      }
    })()
  );
});
