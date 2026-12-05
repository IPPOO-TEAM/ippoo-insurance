/* IPPOO — worker push FCM autonome.
 *
 * Utilisé UNIQUEMENT quand le service worker PWA (src/sw.ts) n'est pas
 * enregistré (aperçu dev, build sans PWA). Enregistré sur le scope
 * "/firebase-cloud-messaging-push-scope" : il ne contrôle aucune page et
 * n'interfère jamais avec la PWA. Même logique d'affichage que src/sw.ts.
 */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) { event.waitUntil(self.clients.claim()); });

function readPayload(event) {
  var raw = {};
  try { raw = event.data ? event.data.json() : {}; } catch (e) {
    try { raw = { body: event.data ? event.data.text() : "" }; } catch (e2) { raw = {}; }
  }
  var data = raw && typeof raw.data === "object" ? raw.data : raw || {};
  var notif = raw && typeof raw.notification === "object" ? raw.notification : {};
  return Object.assign({}, data, {
    title: notif.title || data.title,
    body: notif.body || data.body,
    image: notif.image || data.image,
    url: data.url || (raw.fcmOptions && raw.fcmOptions.link) || notif.click_action,
  });
}

var ua = self.navigator.userAgent;
var strictVisibility = /Safari/.test(ua) && !/Chrome|Chromium|Android|Edg\//.test(ua);

self.addEventListener("push", function (event) {
  var data = readPayload(event);
  var title = data.title || "IPPOO";
  var options = {
    body: data.body || "",
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/icon-192.png",
    tag: data.tag,
    renotify: !!data.tag,
    vibrate: [60, 40, 120],
    data: { url: data.url || "/espace-client" },
  };
  if (data.image) options.image = data.image;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      var visible = windows.filter(function (w) { return w.visibilityState === "visible"; });
      visible.forEach(function (w) {
        w.postMessage({ type: "IPPOO_PUSH", payload: Object.assign({}, data, { title: title }) });
      });
      if (visible.length && !strictVisibility) return;
      return self.registration.showNotification(title, options);
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var targetUrl = (event.notification.data && event.notification.data.url) || "/espace-client";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (all) {
      var path = targetUrl.split("?")[0];
      var exact = all.find(function (c) { return new URL(c.url).pathname.indexOf(path) === 0; });
      if (exact) return exact.focus();
      var anyApp = all[0];
      if (anyApp) {
        return anyApp.focus().then(function () {
          anyApp.postMessage({ type: "IPPOO_NAVIGATE", url: targetUrl });
        });
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
