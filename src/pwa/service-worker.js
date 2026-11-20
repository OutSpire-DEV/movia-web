const BUILD_VERSION = "__MOVIA_BUILD_VERSION__";
const PRECACHE_FILES = /* __MOVIA_PRECACHE__ */ [];
const CACHE_PREFIX = `movia-pwa:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_VERSION}`;
const SHELL_URL = new URL("index.html", self.registration.scope).href;
const PRECACHE_URLS = new Set(
  PRECACHE_FILES.map((file) => new URL(file, self.registration.scope).href),
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll([...PRECACHE_URLS].map((url) => new Request(url, { cache: "reload" }))),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

// Activation is requested explicitly from settings, never during a recording.
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    // Keep each open app on a coherent HTML/JS/CSS build, including offline launches.
    event.respondWith(
      caches
        .open(CACHE_NAME)
        .then(
          async (cache) => (await cache.match(SHELL_URL, { ignoreVary: true })) ?? fetch(request),
        ),
    );
  } else if (PRECACHE_URLS.has(request.url)) {
    event.respondWith(
      // Public build files do not vary by request headers. Module loads send
      // Origin while the initial precache does not (Vite emits Vary: Origin).
      caches
        .open(CACHE_NAME)
        .then(
          async (cache) => (await cache.match(request, { ignoreVary: true })) ?? fetch(request),
        ),
    );
  }
  // API requests, uploads, videos and third-party media remain network requests.
});
