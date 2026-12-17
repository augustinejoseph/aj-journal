let generation = 0;
const SHELL = "diary-offline-shell-v1";
const routes = [
  "/photos",
  "/photos/calendar",
  "/journal",
  "/queue",
  "/settings",
];
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("message", (event) => {
  if (event.data?.type === "CLEAR_OFFLINE") {
    generation++;
    event.ports[0]?.postMessage("cleared");
    return;
  }
  if (event.data?.type !== "CACHE_ROUTES") return;
  event.waitUntil(
    (async () => {
      const epoch = generation;
      const cache = await caches.open(SHELL);
      for (const asset of event.data.assets ?? []) {
        const url = new URL(asset, self.location.origin);
        if (
          url.origin !== self.location.origin ||
          !url.pathname.startsWith("/_next/static/")
        )
          continue;
        try {
          const response = await fetch(url);
          if (epoch === generation && response.ok)
            await cache.put(url, response);
        } catch {
          /* Assets will be saved when requested again. */
        }
      }
      for (const route of routes) {
        try {
          const response = await fetch(route, { cache: "no-store" });
          if (epoch === generation && response.ok && !response.redirected)
            await cache.put(route, response);
        } catch {
          /* Retry on the next online visit. */
        }
      }
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const navigation =
    request.mode === "navigate" &&
    (routes.includes(url.pathname) || url.pathname === "/");
  const asset = url.pathname.startsWith("/_next/static/");
  if (!navigation && !asset) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(SHELL);
      if (asset) {
        const saved = await cache.match(request);
        if (saved) return saved;
      }
      try {
        const response = await fetch(request);
        // Only the authenticated client explicitly warms private documents.
        if (asset && response.ok) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        const saved = await cache.match(
          navigation
            ? url.pathname === "/"
              ? "/photos"
              : url.pathname
            : request,
        );
        if (saved) return saved;
        throw error;
      }
    })(),
  );
});
