/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";
import { registerRoute, NavigationRoute } from "workbox-routing";
import { NetworkFirst, StaleWhileRevalidate, CacheFirst } from "workbox-strategies";
import { ExpirationPlugin } from "workbox-expiration";
import { CacheableResponsePlugin } from "workbox-cacheable-response";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
};

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

registerRoute(
  new NavigationRoute(new NetworkFirst({ cacheName: "ippoo-nav", networkTimeoutSeconds: 5 }), {
    denylist: [/^\/api\//, /^\/functions\//],
  }),
);

// Edge function calls (auth, admin, mutations, signed downloads) must always
// hit the network — caching them produced "Failed to fetch" on cold starts
// when the 5s NetworkFirst timeout fired before the cache could answer for
// non-GET / authenticated requests. The browser HTTP cache + React Query
// in-memory cache are sufficient for this layer.

// Exception: read-only contract/payment endpoints are cached with NetworkFirst
// so an offline user can still consult their last-known contracts (and download
// the attestation PDF, which is generated client-side from the cached payload).
registerRoute(
  ({ request, url }) =>
    request.method === "GET" &&
    /\/functions\/v1\/make-server-752d1a39\/(contracts|payments|profile|notifications)(\/|\?|$)/.test(
      url.pathname,
    ),
  new NetworkFirst({
    cacheName: "ippoo-offline-readonly",
    networkTimeoutSeconds: 4,
    plugins: [
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 7 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      {
        // Bind the cache entry to the bearer token so two users sharing a
        // device can't see each other's contracts/payments from the cache.
        cacheKeyWillBeUsed: async ({ request }) => {
          const auth = request.headers.get("Authorization") || "";
          const tail = auth.slice(-16);
          const u = new URL(request.url);
          u.searchParams.set("__u", tail);
          return u.toString();
        },
      },
    ],
  }),
);

self.addEventListener("message", (event) => {
  if (event.data?.type === "IPPOO_CLEAR_OFFLINE_CACHE") {
    event.waitUntil(caches.delete("ippoo-offline-readonly"));
  }
});

registerRoute(
  ({ url }) => url.pathname.includes("/rest/v1/") || url.pathname.includes("/storage/v1/"),
  new NetworkFirst({
    cacheName: "ippoo-supabase",
    networkTimeoutSeconds: 5,
    plugins: [
      new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);

registerRoute(
  ({ request }) => request.destination === "image",
  new StaleWhileRevalidate({
    cacheName: "ippoo-img",
    plugins: [new ExpirationPlugin({ maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 })],
  }),
);

registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: "ippoo-fonts",
    plugins: [
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

type PushPayload = {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
  image?: string;
  type?: string;
  id?: string;
};

// Normalise les deux formats reçus :
//  • Web Push VAPID : { title, body, url, tag }
//  • FCM (data-only) : { data: { title, body, url, tag }, from, fcmMessageId… }
//    (+ éventuel bloc `notification` si un message a été envoyé depuis la console Firebase)
function readPushPayload(event: PushEvent): PushPayload {
  let raw: any = {};
  try {
    raw = event.data ? event.data.json() : {};
  } catch {
    try { raw = { body: event.data?.text() ?? "" }; } catch { /* noop */ }
  }
  const data = (raw && typeof raw.data === "object" ? raw.data : raw) ?? {};
  const notif = (raw && typeof raw.notification === "object" ? raw.notification : {}) ?? {};
  return {
    ...data,
    title: notif.title ?? data.title,
    body: notif.body ?? data.body,
    image: notif.image ?? data.image,
    url: data.url ?? raw?.fcmOptions?.link ?? notif.click_action,
  };
}

// Safari (macOS / iOS PWA) révoque l'abonnement si un push n'affiche pas de
// notification : on y affiche donc toujours la notification système.
const strictVisibility =
  /Safari/.test(self.navigator.userAgent) && !/Chrome|Chromium|Android|Edg\//.test(self.navigator.userAgent);

self.addEventListener("push", (event: PushEvent) => {
  const data = readPushPayload(event);
  const title = data.title || "IPPOO";
  const options: NotificationOptions & { image?: string; renotify?: boolean; vibrate?: number[] } = {
    body: data.body || "",
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/icon-192.png",
    tag: data.tag,
    renotify: !!data.tag,
    vibrate: [60, 40, 120],
    ...(data.image ? { image: data.image } : {}),
    data: { url: data.url || "/espace-client" },
  };
  event.waitUntil(
    (async () => {
      // Temps réel au premier plan : si un onglet IPPOO est visible, on lui
      // relaie l'événement (toast in-app + rafraîchissement des données)
      // au lieu d'empiler une notification système.
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = windows.filter((w) => w.visibilityState === "visible");
      for (const w of visible) w.postMessage({ type: "IPPOO_PUSH", payload: { ...data, title } });
      if (visible.length && !strictVisibility) return;
      await self.registration.showNotification(title, options);
    })(),
  );
});

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  const targetUrl = (event.notification.data?.url as string) || "/espace-client";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // 1) Onglet déjà sur la bonne page → focus.
      const exact = all.find((c) => new URL(c.url).pathname.startsWith(targetUrl.split("?")[0]));
      if (exact) { await exact.focus(); return; }
      // 2) Un onglet de l'app est ouvert → navigation SPA (pas de rechargement).
      const anyApp = all.find((c) => /\/(espace-client|agent|admin)/.test(new URL(c.url).pathname)) ?? all[0];
      if (anyApp) {
        await anyApp.focus();
        anyApp.postMessage({ type: "IPPOO_NAVIGATE", url: targetUrl });
        return;
      }
      await self.clients.openWindow(targetUrl);
    })(),
  );
});

// Rotation de l'abonnement par le navigateur : on prévient l'app pour
// qu'elle ré-enregistre son token FCM au prochain passage au premier plan.
self.addEventListener("pushsubscriptionchange", () => {
  self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((all) => {
    for (const c of all) c.postMessage({ type: "IPPOO_PUSH_ROTATED" });
  });
});
