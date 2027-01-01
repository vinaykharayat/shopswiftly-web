// The Flutter web app used to live at this address and left a service worker in its visitors' browsers, which would keep
// showing them the old app. Browsers check this file for a new version, and this one removes itself and its cache.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) await caches.delete(name);
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: "window" })) client.navigate(client.url);
  })());
});
