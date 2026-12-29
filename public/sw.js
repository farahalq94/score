/*
 * Offline support. Registered as /sw.js?v=<build>, so each deploy installs a
 * fresh worker with its own cache; it takes over once the app's old windows close.
 *
 *  - pages:  network first, saved copy when offline
 *  - assets: saved copy first (Next's file names change with their content)
 *  - everything else, including Supabase, goes straight to the network
 */
const CACHE = `score-${new URL(self.location.href).searchParams.get("v") || "dev"}`;

const PAGES = ["/", "/players", "/groups", "/games", "/dice", "/forfeits", "/play/new", "/history", "/leaderboards", "/settings", "/profile", "/plus", "/join", "/live", "/invites", "/rsvp", "/tournaments", "/recap"];
// Detail pages all share one document that only differs by the id in it. One is
// saved with a stand-in id, which is swapped for the real one when offline, so
// games and players created offline open too.
const STAND_IN = "00000000-0000-4000-8000-000000000000";
const DETAIL = /^\/(play|history|players|groups|tournaments)\/([0-9a-fA-F-]{36})$/;
const DETAIL_PAGES = ["play", "history", "players", "groups", "tournaments"].map((s) => `/${s}/${STAND_IN}`);
const EXTRAS = ["/manifest.webmanifest", "/icons/logo.svg", "/icons/icon-192.png", "/icons/icon-512.png"];

const isAsset = (path) => path.startsWith("/_next/static/") || path.startsWith("/icons/") || EXTRAS.includes(path);

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set(EXTRAS);
  await Promise.all(
    [...PAGES, ...DETAIL_PAGES].map(async (path) => {
      const res = await fetch(path, { cache: "reload" });
      if (!res.ok || res.redirected) throw new Error(`Couldn't save ${path}`);
      const html = await res.clone().text();
      for (const m of html.matchAll(/\/_next\/static\/[^"'\\\s<>)]+/g)) assets.add(m[0]);
      await cache.put(path, res);
    }),
  );
  await Promise.all(
    [...assets].map(async (path) => {
      const res = await fetch(path);
      if (!res.ok) return;
      await cache.put(path, res.clone());
      if (!path.split("?")[0].endsWith(".css")) return;
      // fonts are only named inside the stylesheets
      const css = await res.text();
      const base = new URL(path, self.location.origin);
      await Promise.all(
        [...css.matchAll(/url\(["']?([^"')]+\.woff2[^"')]*)["']?\)/g)].map(async (m) => {
          const url = new URL(m[1], base);
          if (url.origin !== self.location.origin) return;
          const font = await fetch(url);
          if (font.ok) await cache.put(url, font);
        }),
      );
    }),
  );
}

async function savedPage(path) {
  const cache = await caches.open(CACHE);
  const exact = await cache.match(path, { ignoreVary: true });
  if (exact) return exact;
  const detail = DETAIL.exec(path);
  const template = detail && (await cache.match(`/${detail[1]}/${STAND_IN}`, { ignoreVary: true }));
  if (template) {
    const html = (await template.text()).replaceAll(STAND_IN, detail[2]);
    return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  return cache.match("/", { ignoreVary: true });
}

async function page(request) {
  const path = new URL(request.url).pathname;
  // a weak signal shouldn't leave the app hanging on a blank screen
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 4000);
  try {
    const res = await fetch(request, { signal: abort.signal });
    if (res.status < 500) return res;
    return (await savedPage(path)) || res;
  } catch {
    return (await savedPage(path)) || Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function asset(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone());
  return res;
}

self.addEventListener("install", (e) => e.waitUntil(precache()));

self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key.startsWith("score-") && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(page(e.request));
  else if (isAsset(url.pathname)) e.respondWith(asset(e.request));
});
