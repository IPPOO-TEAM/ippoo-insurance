// Push back-office : les comptes admin ne sont pas des utilisateurs Supabase,
// ils enregistrent donc leur token FCM via X-Admin-Token (par username).
import { api } from "../espace-client/api";
import { getPushConfig, obtainFcmToken, detectPlatform, describeMissingFcm } from "../espace-client/fcm";
import { pushSupported, iosNeedsInstall, inCrossOriginFrame, FRAME_PUSH_MESSAGE } from "../espace-client/push";

const lsKey = (username: string) => `ippoo:push:admin:${username.toLowerCase()}`;
const optOutKey = (username: string) => `ippoo:push:admin-optout:${username.toLowerCase()}`;

type Stored = { token: string; at: number };

function read(username: string): Stored | null {
  try { return JSON.parse(localStorage.getItem(lsKey(username)) ?? "null"); } catch { return null; }
}

export function adminPushOptedOut(username: string): boolean {
  try { return localStorage.getItem(optOutKey(username)) === "1"; } catch { return false; }
}

export function adminPushEnabled(username: string): boolean {
  return typeof Notification !== "undefined" && Notification.permission === "granted" && !!read(username)?.token;
}

async function register(adminToken: string, username: string) {
  const cfg = await getPushConfig();
  if (!cfg?.fcm) throw new Error(describeMissingFcm(cfg));
  const token = await obtainFcmToken(cfg.fcm);
  await api.adminPushRegister(adminToken, token, detectPlatform());
  try { localStorage.setItem(lsKey(username), JSON.stringify({ token, at: Date.now() } satisfies Stored)); } catch { /* noop */ }
}

export async function enableAdminPush(adminToken: string, username: string) {
  if (inCrossOriginFrame()) throw new Error(FRAME_PUSH_MESSAGE);
  if (!(await pushSupported())) {
    throw new Error(iosNeedsInstall()
      ? "Sur iPhone, ajoutez d'abord le back-office à l'écran d'accueil"
      : "Notifications non supportées par ce navigateur");
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Permission refusée");
  try { localStorage.removeItem(optOutKey(username)); } catch { /* noop */ }
  await register(adminToken, username);
}

export async function disableAdminPush(adminToken: string, username: string) {
  const s = read(username);
  try {
    localStorage.removeItem(lsKey(username));
    localStorage.setItem(optOutKey(username), "1");
  } catch { /* noop */ }
  if (s?.token) await api.adminPushUnregister(adminToken, s.token).catch(() => {});
}

/** Ré-enregistrement silencieux (rotation du token, nouvelle session). */
export async function refreshAdminPush(adminToken: string, username: string) {
  try {
    if (!(await pushSupported()) || Notification.permission !== "granted") return;
    if (adminPushOptedOut(username)) return;
    const s = read(username);
    if (s?.token && Date.now() - s.at < 12 * 3600_000) return;
    await register(adminToken, username);
  } catch (err) {
    console.debug("[admin-push] refresh ignoré:", err);
  }
}
