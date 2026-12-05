// Notifications push — façade unique utilisée par l'espace client et la
// console conseiller.
//
// Fournisseur principal : Firebase Cloud Messaging (voir fcm.ts).
// Repli : Web Push VAPID natif si FCM n'est pas configuré côté serveur.
// Le serveur expose le fournisseur actif via GET /push/config.
import { api } from "./api";
import {
  getPushConfig, registerFcm, unregisterFcm, storedFcmToken, fcmLastSyncedAt, getPushRegistration, describeMissingFcm,
} from "./fcm";

const LS_OPT_OUT = "ippoo:push:opted-out";

function urlBase64ToUint8(b64: string): Uint8Array {
  const padding = "=".repeat((4 - (b64.length % 4)) % 4);
  const base64 = (b64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function pushSupported(): Promise<boolean> {
  return typeof window !== "undefined"
    && "serviceWorker" in navigator
    && "PushManager" in window
    && "Notification" in window;
}

/**
 * Vrai si l'app tourne dans une iframe d'une autre origine (aperçu Figma Make,
 * intégration tierce). Les navigateurs y bloquent toujours les notifications :
 * `Notification.permission` renvoie "denied" même si le site est autorisé.
 */
export function inCrossOriginFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.self === window.top) return false;
    void window.top!.location.href; // lève une erreur si l'origine diffère
    return false;
  } catch {
    return true;
  }
}

export const FRAME_PUSH_MESSAGE =
  "Les notifications sont bloquées dans l'aperçu intégré. Ouvrez l'application dans un nouvel onglet pour les activer.";

/** Ouvre la page courante hors iframe. */
export function openOutsideFrame() {
  window.open(window.location.href, "_blank", "noopener");
}

/** iOS n'autorise le push web que dans la PWA installée (écran d'accueil). */
export function iosNeedsInstall(): boolean {
  if (typeof navigator === "undefined") return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
  return ios && !standalone;
}

export async function pushStatus(): Promise<"unsupported" | "frame" | "denied" | "granted" | "default"> {
  if (inCrossOriginFrame()) return "frame";
  if (!(await pushSupported())) return "unsupported";
  return Notification.permission as any;
}

/** L'utilisateur a explicitement désactivé le push sur cet appareil. */
export function pushOptedOut(): boolean {
  try { return localStorage.getItem(LS_OPT_OUT) === "1"; } catch { return false; }
}

/** True si le service worker affichera lui-même les alertes système (FCM actif). */
export function hasActivePush(): boolean {
  try {
    return typeof Notification !== "undefined"
      && Notification.permission === "granted"
      && !!storedFcmToken();
  } catch { return false; }
}

export async function isSubscribed(): Promise<boolean> {
  if (!(await pushSupported())) return false;
  if (Notification.permission !== "granted") return false;
  if (storedFcmToken()) return true;
  // Abonnement VAPID historique ? (getRegistration ne bloque jamais, contrairement à .ready)
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return !!sub;
}

export async function subscribeToPush(token: string): Promise<"fcm" | "vapid"> {
  if (inCrossOriginFrame()) throw new Error(FRAME_PUSH_MESSAGE);
  if (!(await pushSupported())) {
    throw new Error(iosNeedsInstall()
      ? "Sur iPhone, ajoutez d'abord IPPOO à l'écran d'accueil (Partager → Sur l'écran d'accueil)"
      : "Notifications non supportées sur cet appareil");
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Permission refusée");
  try { localStorage.removeItem(LS_OPT_OUT); } catch { /* noop */ }

  const cfg = await getPushConfig();
  if (cfg?.fcm) {
    await registerFcm(token, cfg.fcm);
    return "fcm";
  }

  // Repli VAPID
  const publicKey = cfg?.vapidPublic ?? (await api.pushVapid()).publicKey;
  if (!publicKey) throw new Error(describeMissingFcm(cfg));
  const reg = await getPushRegistration();
  const existing = await reg.pushManager.getSubscription();
  const sub = existing ?? await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8(publicKey),
  });
  await api.pushSync(token, sub.toJSON());
  return "vapid";
}

export async function unsubscribeFromPush(token: string): Promise<void> {
  try { localStorage.setItem(LS_OPT_OUT, "1"); } catch { /* noop */ }
  if (!(await pushSupported())) return;
  const cfg = await getPushConfig();
  await unregisterFcm(token, cfg?.fcm ?? null);
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => false);
    await api.pushRemove(token, endpoint).catch(() => {});
  }
}

/**
 * Rafraîchissement silencieux du token FCM (rotation côté Google, nouveau
 * compte sur le même appareil, réinstallation du SW…). Appelé au montage des
 * layouts et au retour au premier plan. Ne demande jamais la permission.
 */
export async function refreshPushToken(token: string, opts: { force?: boolean } = {}): Promise<void> {
  try {
    if (!(await pushSupported()) || Notification.permission !== "granted") return;
    if (localStorage.getItem(LS_OPT_OUT) === "1") return;
    if (!opts.force && storedFcmToken() && Date.now() - fcmLastSyncedAt() < 12 * 3600_000) return;
    const cfg = await getPushConfig();
    if (!cfg?.fcm) return;
    await registerFcm(token, cfg.fcm);
  } catch (err) {
    console.debug("[push] refresh FCM ignoré:", err);
  }
}

export async function sendTestPush(token: string, url?: string) {
  return api.pushTest(token, url);
}
