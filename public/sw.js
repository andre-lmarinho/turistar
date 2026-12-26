// Keeps one trip readable without internet: its page and the code that the page needs.
const CACHE = "trip";
const CODE_PATH = "/_next/static/";

async function findKept() {
  const requests = await (await caches.open(CACHE)).keys();
  return requests.find(({ url }) => !new URL(url).pathname.startsWith(CODE_PATH));
}

async function keepCode(cache, url) {
  if (await cache.match(url)) return;
  const response = await fetch(url);
  // The search in the page can find an address that is not a file.
  if (response.ok) await cache.put(url, response);
}

async function keep(path) {
  const response = await fetch(path);
  // The person lost access to the trip, or is signed out.
  if (response.redirected || (response.status >= 400 && response.status < 500)) return caches.delete(CACHE);
  if (!response.ok) return;

  const html = await response.clone().text();
  const code = new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g));
  const kept = await findKept();
  if (kept && new URL(kept.url).pathname !== path) await caches.delete(CACHE);

  const cache = await caches.open(CACHE);
  // The code goes first, because a page without its code opens but does not work.
  await Promise.all([...code].map((url) => keepCode(cache, url)));
  await cache.put(path, response);
}

async function openPage(request) {
  const kept = await findKept();
  if (!kept) return fetch(request);

  const isKept = new URL(kept.url).pathname === new URL(request.url).pathname;
  // Other pages lead to the trip, which is the only thing that opens without internet.
  const copy = async () =>
    isKept ? caches.match(kept, { ignoreVary: true }) : Response.redirect(kept.url);

  const network = fetch(request).then((response) => {
    if (!isKept || response.ok) return response;
    if (response.status >= 500) return copy();
    // A redirect has status 0 here. It means that the trip is no longer open to this person.
    return caches.delete(CACHE).then(() => response);
  }, copy);
  if (!isKept) return network;

  // A weak signal can hang for minutes without failing.
  const slow = new Promise((resolve) => setTimeout(resolve, 4000)).then(copy);
  return Promise.race([network, slow]);
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("message", (event) => event.waitUntil(keep(event.data.keep).catch(() => {})));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(openPage(request));
  else if (pathname.startsWith(CODE_PATH)) {
    event.respondWith(caches.match(request, { ignoreVary: true }).then((hit) => hit ?? fetch(request)));
  }
});
