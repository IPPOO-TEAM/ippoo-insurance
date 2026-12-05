// Firebase Cloud Messaging — côté navigateur.
//
// La config Web Firebase et la clé VAPID FCM sont servies à l'exécution par
// l'Edge Function (`GET /push/config`) : aucun rebuild nécessaire pour
// activer/rotater les clés, et le SDK Firebase n'est chargé (import dynamique)
// que lorsqu'un utilisateur active réellement les notifications.
//
// Service worker : on réutilise celui de la PWA (src/sw.ts, scope "/") quand
// il est enregistré. Sinon (aperçu dev, build sans PWA) on enregistre le
// worker autonome `public/firebase-messaging-sw.js` sur un scope dédié pour
// ne jamais entrer en conflit avec la PWA.
import { api } from "./api";

export type PushConfig = Awaited<ReturnType<typeof api.pushConfig>>;

export const LS_FCM_TOKEN = "ippoo:push:fcm-token";
export const LS_FCM_SYNCED_AT = "ippoo:push:fcm-synced-at";
const FALLBACK_SW = "/firebase-messaging-sw.js";
const FALLBACK_SCOPE = "/firebase-cloud-messaging-push-scope";

let configPromise: Promise<PushConfig | null> | null = null;
export function getPushConfig(): Promise<PushConfig | null> {
  if (!configPromise) {
    configPromise = api.pushConfig()
      .then((cfg) => {
        if (!cfg?.fcm) configPromise = null; // pas prêt → re-vérifier au prochain essai
        return cfg;
      })
      .catch(() => {
        configPromise = null; // réessayer au prochain appel
        return null;
      });
  }
  return configPromise;
}

/** Message précis expliquant pourquoi FCM n'est pas disponible côté serveur. */
export function describeMissingFcm(cfg: PushConfig | null): string {
  if (!cfg) return "Serveur injoignable — vérifiez votre connexion puis réessayez";
  if (!cfg.diag) return "Push non configuré côté serveur — redéployez l'Edge Function";
  const labels = { serviceAccount: "FCM_SERVICE_ACCOUNT", webConfig: "FCM_WEB_CONFIG", vapidKey: "FCM_VAPID_KEY" } as const;
  const issues = (Object.keys(labels) as (keyof typeof labels)[])
    .filter((k) => !cfg.diag![k].ok)
    .map((k) => `${cfg.diag![k].source ?? labels[k]} : ${cfg.diag![k].present ? cfg.diag![k].error ?? "illisible" : "absent"}`);
  return issues.length
    ? `Push non configuré côté serveur — ${issues.join(" · ")}`
    : "Push non configuré côté serveur";
}

export function storedFcmToken(): string | null {
  try { return localStorage.getItem(LS_FCM_TOKEN); } catch { return null; }
}
function storeFcmToken(t: string | null) {
  try {
    if (t) {
      localStorage.setItem(LS_FCM_TOKEN, t);
      localStorage.setItem(LS_FCM_SYNCED_AT, String(Date.now()));
    } else {
      localStorage.removeItem(LS_FCM_TOKEN);
      localStorage.removeItem(LS_FCM_SYNCED_AT);
    }
  } catch { /* mode privé */ }
}

export function fcmLastSyncedAt(): number {
  try { return Number(localStorage.getItem(LS_FCM_SYNCED_AT) ?? 0) || 0; } catch { return 0; }
}

export function detectPlatform(): string {
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent;
  const os = /android/i.test(ua) ? "android" : /iphone|ipad|ipod/i.test(ua) ? "ios" : "desktop";
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
  return `web-${os}${standalone ? "-pwa" : ""}`;
}

function waitActive(reg: ServiceWorkerRegistration, timeoutMs = 10_000): Promise<ServiceWorkerRegistration> {
  if (reg.active) return Promise.resolve(reg);
  return new Promise((resolve, reject) => {
    const sw = reg.installing ?? reg.waiting;
    if (!sw) return reject(new Error("Service worker indisponible"));
    const timer = setTimeout(() => reject(new Error("Service worker trop long à s'activer")), timeoutMs);
    sw.addEventListener("statechange", () => {
      if (sw.state === "activated") { clearTimeout(timer); resolve(reg); }
      if (sw.state === "redundant") { clearTimeout(timer); reject(new Error("Service worker rejeté")); }
    });
  });
}

/** Registration à utiliser pour les push (PWA si présente, sinon worker FCM dédié). */
export async function getPushRegistration(): Promise<ServiceWorkerRegistration> {
  const pwa = await navigator.serviceWorker.getRegistration("/");
  if (pwa && new URL(pwa.scope).pathname === "/") return waitActive(pwa);
  const existing = await navigator.serviceWorker.getRegistration(FALLBACK_SCOPE);
  if (existing && existing.scope.includes(FALLBACK_SCOPE)) return waitActive(existing);
  const reg = await navigator.serviceWorker.register(FALLBACK_SW, { scope: FALLBACK_SCOPE });
  return waitActive(reg);
}

async function messaging(cfg: NonNullable<PushConfig["fcm"]>) {
  const [{ initializeApp, getApps }, m] = await Promise.all([
    import("firebase/app"),
    import("firebase/messaging"),
  ]);
  if (!(await m.isSupported())) throw new Error("Notifications non supportées par ce navigateur");
  const app = getApps().find((a) => a.name === "ippoo-fcm") ?? initializeApp(cfg.config, "ippoo-fcm");
  return { m, instance: m.getMessaging(app) };
}

/** Token FCM de cet appareil (sans l'enregistrer côté serveur). */
export async function obtainFcmToken(cfg: NonNullable<PushConfig["fcm"]>): Promise<string> {
  const reg = await getPushRegistration();
  const { m, instance } = await messaging(cfg);
  const fcmToken = await m.getToken(instance, { vapidKey: cfg.vapidKey, serviceWorkerRegistration: reg });
  if (!fcmToken) throw new Error("Impossible d'obtenir un jeton FCM");
  return fcmToken;
}

/** Obtient (ou rafraîchit) le token FCM de cet appareil et l'enregistre côté serveur. */
export async function registerFcm(userToken: string, cfg: NonNullable<PushConfig["fcm"]>): Promise<string> {
  const fcmToken = await obtainFcmToken(cfg);
  const previous = storedFcmToken();
  await api.pushFcmRegister(userToken, fcmToken, detectPlatform());
  if (previous && previous !== fcmToken) {
    api.pushFcmUnregister(userToken, previous).catch(() => {});
  }
  storeFcmToken(fcmToken);
  return fcmToken;
}

export async function unregisterFcm(userToken: string, cfg: PushConfig["fcm"] | null): Promise<void> {
  const t = storedFcmToken();
  storeFcmToken(null);
  if (t) await api.pushFcmUnregister(userToken, t).catch(() => {});
  if (cfg) {
    try {
      const { m, instance } = await messaging(cfg);
      await m.deleteToken(instance);
    } catch { /* déjà supprimé / SW absent */ }
  }
}
