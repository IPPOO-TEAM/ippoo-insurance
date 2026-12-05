// =====================================================================
// Firebase Cloud Messaging — HTTP v1 (Deno / Edge Function)
//
// Aucune dépendance lourde (pas de firebase-admin) : on signe nous-mêmes le
// JWT du compte de service (RS256 via WebCrypto), on l'échange contre un
// access token OAuth2 (mis en cache ~55 min) puis on appelle
//   POST https://fcm.googleapis.com/v1/projects/{projectId}/messages:send
//
// Secrets Supabase (Edge Functions → Secrets) :
//   FIREBASE_SERVICE_ACCOUNT  JSON complet du compte de service (brut ou base64)
//   FIREBASE_WEB_CONFIG       JSON de la config Web (apiKey, authDomain,
//                             projectId, messagingSenderId, appId…)
//   FIREBASE_VAPID_KEY        Clé publique « Web Push certificates » (console
//                             Firebase → Paramètres → Cloud Messaging)
//   PUBLIC_APP_URL            (optionnel) origine publique de l'app
//
// Les messages sont envoyés en « data-only » + en-têtes webpush urgents :
// c'est notre service worker (src/sw.ts) qui décide d'afficher une
// notification système (app en arrière-plan) ou de relayer l'événement à
// l'onglet ouvert (toast in-app temps réel).
// =====================================================================

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
};

export type FcmPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  image?: string;
  type?: string;
  id?: string;
};

export type FcmSendResult =
  | { ok: true; name: string }
  | { ok: false; status: number; code: string; message: string; stale: boolean };

// Secrets lus par ordre de priorité : FCM_* (re-saisie) puis FIREBASE_* (initiaux).
const SA_NAMES = ["FCM_SERVICE_ACCOUNT", "FIREBASE_SERVICE_ACCOUNT"];
const WEB_NAMES = ["FCM_WEB_CONFIG", "FIREBASE_WEB_CONFIG"];
const VAPID_NAMES = ["FCM_VAPID_KEY", "FIREBASE_VAPID_KEY"];

type SecretDiag = { present: boolean; source: string | null; ok: boolean; error: string | null };
const diag: Record<"serviceAccount" | "webConfig" | "vapidKey", SecretDiag> = {
  serviceAccount: { present: false, source: null, ok: false, error: null },
  webConfig: { present: false, source: null, ok: false, error: null },
  vapidKey: { present: false, source: null, ok: false, error: null },
};

function envFirst(...names: string[]): { name: string; value: string } | null {
  for (const name of names) {
    const value = (Deno.env.get(name) ?? "").trim();
    if (value) return { name, value };
  }
  return null;
}

/** Nettoie un collage : artefacts markdown (`\_`), guillemets typographiques, JSON échappé, base64. */
function normalizePasted(value: string): string {
  let v = value
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u00AB\u00BB]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/&quot;/g, '"')
    .trim()
    .replace(/\\_/g, "_");
  // JSON stringifié deux fois : {\"apiKey\":\"…\"}
  if (/\\"/.test(v)) v = v.replace(/\\"/g, '"');
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1).trim();
  if (!v.includes("{")) {
    try { const dec = atob(v.replace(/\s+/g, "")); if (dec.includes("{")) v = dec; } catch { /* pas du base64 */ }
  }
  return v;
}

/** Extrait l'objet entre la première « { » et la dernière « } ». */
function objectSlice(v: string): string {
  const a = v.indexOf("{");
  const b = v.lastIndexOf("}");
  return a >= 0 && b > a ? v.slice(a, b + 1) : v;
}

/** JSON strict, sinon littéral JS (clés sans guillemets, quotes simples, virgules finales). */
function looseParse(v: string): any | null {
  const obj = objectSlice(v);
  try { return JSON.parse(obj); } catch { /* suite */ }
  try {
    const js = obj
      .replace(/\/\/[^\n]*/g, "")
      .replace(/'([^'\\]*)'/g, (_m, g) => JSON.stringify(g))
      .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
      .replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(js);
  } catch { return null; }
}

/** Lecture champ par champ (dernier recours, résiste aux JSON abîmés). */
function pick(v: string, field: string): string | null {
  const m = v.match(new RegExp(`["'\`]?${field}["'\`]?\\s*[:=]\\s*["'\`]?([^"'\`,}\\s]+)`));
  return m ? m[1].trim() : null;
}

/** Noms de clés repérés dans un collage (jamais les valeurs) — pour le diagnostic. */
function detectedKeys(v: string): string[] {
  const out = new Set<string>();
  for (const m of v.matchAll(/["'`]?([A-Za-z_][\w]*)["'`]?\s*:/g)) {
    if (!/^https?$/i.test(m[1])) out.add(m[1]);
    if (out.size >= 10) break;
  }
  return [...out];
}

let saCache: ServiceAccount | null | undefined;
function serviceAccount(): ServiceAccount | null {
  if (saCache !== undefined) return saCache;
  saCache = null;
  const found = envFirst(...SA_NAMES);
  diag.serviceAccount = { present: !!found, source: found?.name ?? null, ok: false, error: found ? null : "absent" };
  if (!found) return null;
  const raw = normalizePasted(found.value);
  const json = looseParse(raw) ?? {};
  let privateKey = String(json.private_key ?? "");
  if (!privateKey.includes("PRIVATE KEY")) {
    const m = raw.match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/);
    privateKey = m ? m[0] : "";
  }
  privateKey = privateKey.replace(/\\\\n/g, "\n").replace(/\\n/g, "\n");
  const sa: ServiceAccount = {
    project_id: String(json.project_id ?? pick(raw, "project_id") ?? ""),
    client_email: String(json.client_email ?? pick(raw, "client_email") ?? ""),
    private_key: privateKey,
    token_uri: json.token_uri ?? pick(raw, "token_uri") ?? undefined,
  };
  const missing = [
    !sa.project_id && "project_id",
    !sa.client_email && "client_email",
    !sa.private_key.includes("BEGIN PRIVATE KEY") && "private_key",
  ].filter(Boolean);
  if (missing.length) {
    diag.serviceAccount.error = `champs illisibles : ${missing.join(", ")}`;
    console.error(`[fcm] ${found.name} — ${diag.serviceAccount.error}`);
    return null;
  }
  diag.serviceAccount.ok = true;
  saCache = sa;
  return saCache;
}

let webCache: Record<string, string> | null | undefined;
/** Config Web publique exposée au client (aucun secret). */
export function fcmWebConfig(): Record<string, string> | null {
  if (webCache !== undefined) return webCache;
  webCache = null;
  const found = envFirst(...WEB_NAMES);
  diag.webConfig = { present: !!found, source: found?.name ?? null, ok: false, error: found ? null : "absent" };
  const raw = found ? normalizePasted(found.value) : "";
  const json = (raw && looseParse(raw)) || {};
  const get = (f: string) => String(json[f] ?? (raw ? pick(raw, f) : null) ?? "").trim();
  const sa = serviceAccount();
  // Repli par motifs : la clé Web commence toujours par « AIza » et l'appId
  // a la forme 1:<numéro de projet>:web:<hex> (le numéro = messagingSenderId).
  const apiKeyMatch = raw.match(/AIza[0-9A-Za-z_-]{30,45}/)?.[0] ?? "";
  const appIdMatch = raw.match(/1:(\d{6,}):web:[0-9a-f]+/);
  const cfg: Record<string, string> = {
    apiKey: get("apiKey") || apiKeyMatch || (Deno.env.get("FIREBASE_API_KEY") ?? ""),
    authDomain: get("authDomain"),
    projectId: get("projectId") || sa?.project_id || (Deno.env.get("FIREBASE_PROJECT_ID") ?? ""),
    storageBucket: get("storageBucket"),
    messagingSenderId: get("messagingSenderId") || appIdMatch?.[1] || (Deno.env.get("FIREBASE_MESSAGING_SENDER_ID") ?? ""),
    appId: get("appId") || appIdMatch?.[0] || (Deno.env.get("FIREBASE_APP_ID") ?? ""),
  };
  const missing = ["apiKey", "projectId", "messagingSenderId", "appId"].filter((f) => !cfg[f]);
  if (missing.length) {
    if (found) {
      let hint = "";
      if (/private_key|service_account/.test(raw)) {
        hint = " — ce secret contient le compte de service, pas la config Web";
      } else if (/mobilesdk_app_id|project_number|:android:/.test(raw)) {
        hint = " — ce secret ressemble à google-services.json (Android) ; il faut la config de l'app Web";
      } else {
        const keys = detectedKeys(raw);
        hint = keys.length
          ? ` — clés trouvées : ${keys.join(", ")}`
          : ` — aucun champ lisible (${raw.length} caractères)`;
      }
      diag.webConfig.error = `champs manquants : ${missing.join(", ")}${hint}`;
      console.error(`[fcm] ${found.name} — ${diag.webConfig.error}`);
    }
    return null;
  }
  if (!cfg.authDomain) cfg.authDomain = `${cfg.projectId}.firebaseapp.com`;
  if (!cfg.storageBucket) delete cfg.storageBucket;
  diag.webConfig.ok = true;
  webCache = cfg;
  return webCache;
}

let vapidCache: string | null | undefined;
export function fcmVapidKey(): string | null {
  if (vapidCache !== undefined) return vapidCache;
  const found = envFirst(...VAPID_NAMES);
  diag.vapidKey = { present: !!found, source: found?.name ?? null, ok: false, error: found ? null : "absent" };
  // Nettoie guillemets, espaces, séparateurs décoratifs (3+ tirets) et `\_`.
  const v = (found?.value ?? "")
    .replace(/\\_/g, "_")
    .replace(/\s+/g, "")
    .replace(/^["']+|["']+$/g, "")
    .replace(/^-{3,}|-{3,}$/g, "");
  if (found && !/^[A-Za-z0-9_-]{80,100}$/.test(v)) {
    diag.vapidKey.error = `format inattendu (${v.length} caractères, attendu ~87 en base64url)`;
    vapidCache = null;
    return null;
  }
  vapidCache = v || null;
  if (vapidCache) diag.vapidKey.ok = true;
  return vapidCache;
}

/** Envoi côté serveur possible (compte de service présent). */
export function fcmServerReady(): boolean {
  return !!serviceAccount();
}

/** Chaîne complète prête : client (config + VAPID) et serveur (SA). */
export function fcmConfigured(): boolean {
  return fcmServerReady() && !!fcmWebConfig() && !!fcmVapidKey();
}

/** État de chaque secret — booléens et messages d'erreur uniquement, JAMAIS de valeur. */
export function fcmSecretsDiag() {
  serviceAccount(); fcmWebConfig(); fcmVapidKey();
  return { build: "fcm-2026-10-27c", ...diag };
}

export function fcmDiagnostics() {
  const sa = serviceAccount();
  const web = fcmWebConfig();
  return {
    serviceAccount: !!sa,
    serviceAccountEmail: sa?.client_email ?? null,
    projectId: sa?.project_id ?? web?.projectId ?? null,
    webConfig: !!web,
    vapidKey: !!fcmVapidKey(),
    projectMismatch: !!(sa && web && sa.project_id !== web.projectId),
    ready: fcmConfigured(),
    secrets: fcmSecretsDiag(),
  };
}

// ---------------------------------------------------------------------
// OAuth2 — JWT signé RS256 → access token
// ---------------------------------------------------------------------
const b64url = (input: Uint8Array | string) => {
  let bin = "";
  if (typeof input === "string") {
    bin = String.fromCharCode(...new TextEncoder().encode(input));
  } else {
    for (let i = 0; i < input.length; i++) bin += String.fromCharCode(input[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

let keyCache: CryptoKey | null = null;
async function signingKey(pem: string): Promise<CryptoKey> {
  if (keyCache) return keyCache;
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s+/g, "");
  const der = Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0));
  keyCache = await crypto.subtle.importKey(
    "pkcs8",
    der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return keyCache;
}

let tokenCache: { token: string; exp: number } | null = null;
async function accessToken(): Promise<string> {
  const sa = serviceAccount();
  if (!sa) throw new Error("FIREBASE_SERVICE_ACCOUNT manquant");
  const now = Math.floor(Date.now() / 1000);
  if (tokenCache && tokenCache.exp - 120 > now) return tokenCache.token;

  const tokenUri = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = `${header}.${claims}`;
  const sig = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", await signingKey(sa.private_key), new TextEncoder().encode(unsigned)),
  );
  const assertion = `${unsigned}.${b64url(sig)}`;

  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(`OAuth Google ${res.status}: ${json.error_description ?? json.error ?? "échec"}`);
  }
  tokenCache = { token: json.access_token, exp: now + Number(json.expires_in ?? 3600) };
  return tokenCache.token;
}

// ---------------------------------------------------------------------
// Envoi
// ---------------------------------------------------------------------
const PUBLIC_ORIGIN = (Deno.env.get("PUBLIC_APP_URL") ?? "https://ippoo.app").replace(/\/$/, "");

function toData(p: FcmPayload): Record<string, string> {
  // FCM n'accepte que des valeurs string dans `data`.
  const out: Record<string, string> = {
    title: String(p.title ?? ""),
    body: String(p.body ?? ""),
    url: p.url ?? "/espace-client/notifications",
    sentAt: new Date().toISOString(),
  };
  if (p.tag) out.tag = String(p.tag);
  if (p.icon) out.icon = String(p.icon);
  if (p.image) out.image = String(p.image);
  if (p.type) out.type = String(p.type);
  if (p.id) out.id = String(p.id);
  return out;
}

export async function fcmSend(token: string, payload: FcmPayload): Promise<FcmSendResult> {
  const sa = serviceAccount();
  if (!sa) return { ok: false, status: 0, code: "NOT_CONFIGURED", message: "FCM non configuré", stale: false };
  let bearer: string;
  try {
    bearer = await accessToken();
  } catch (err) {
    return { ok: false, status: 0, code: "AUTH", message: String(err), stale: false };
  }
  const data = toData(payload);
  let res: Response;
  try {
    res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token,
          data,
          webpush: {
            headers: { Urgency: "high", TTL: "86400" },
            fcm_options: { link: `${PUBLIC_ORIGIN}${data.url}` },
          },
          android: { priority: "HIGH", ttl: "86400s" },
          apns: { headers: { "apns-priority": "10" } },
        },
      }),
    });
  } catch (err) {
    return { ok: false, status: 0, code: "NETWORK", message: String(err), stale: false };
  }
  if (res.ok) {
    const json = await res.json().catch(() => ({}));
    return { ok: true, name: json.name ?? "" };
  }
  if (res.status === 401) tokenCache = null; // token OAuth révoqué / expiré
  const err = await res.json().catch(() => ({}));
  const details = (err?.error?.details ?? []) as any[];
  const fcmCode = details.find((d) => d?.errorCode)?.errorCode as string | undefined;
  const code = fcmCode ?? err?.error?.status ?? `HTTP_${res.status}`;
  const message = err?.error?.message ?? res.statusText;
  // Token mort : app désinstallée, permission révoquée, token tourné…
  const stale =
    code === "UNREGISTERED" ||
    res.status === 404 ||
    (code === "INVALID_ARGUMENT" && /registration token|not a valid FCM/i.test(message));
  return { ok: false, status: res.status, code, message, stale };
}
