import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthContext";
import { appToast } from "./toast";
import { qk } from "./queryClient";
import { refreshPushToken, subscribeToPush, pushOptedOut } from "./push";
import { PushPrompt } from "./components/PushPrompt";
import { seenRecently } from "./recentAlerts";
import { playDing, buzz } from "./NotificationsRealtime";

type PushMsg = {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  type?: string;
};

const LS_UID = "ippoo:push:fcm-uid";

/**
 * Pont entre Firebase Cloud Messaging (via le service worker) et l'app :
 *  • rafraîchit silencieusement le token FCM (montage, retour au premier
 *    plan, changement de compte, rotation signalée par le SW) ;
 *  • affiche en temps réel un toast in-app quand un push arrive alors que
 *    l'app est visible (le SW n'affiche alors pas de notification système) ;
 *  • gère la navigation SPA au clic sur une notification système.
 * Monté une fois dans l'espace client et dans la console conseiller.
 */
export function PushBridge({
  fallbackUrl = "/espace-client/notifications",
  scope = "client",
  promptClassName,
  promptDescription,
}: {
  fallbackUrl?: string;
  scope?: "client" | "agent";
  promptClassName?: string;
  promptDescription?: string;
}) {
  const { session, user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const accessToken = session?.access_token ?? null;
  const tokenRef = useRef(accessToken);
  tokenRef.current = accessToken;

  // Synchronisation du token FCM
  useEffect(() => {
    if (!accessToken || !user?.id) return;
    let prevUid: string | null = null;
    try { prevUid = localStorage.getItem(LS_UID); localStorage.setItem(LS_UID, user.id); } catch { /* noop */ }
    void refreshPushToken(accessToken, { force: !!prevUid && prevUid !== user.id });

    const onVisible = () => {
      if (document.visibilityState === "visible" && tokenRef.current) void refreshPushToken(tokenRef.current);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, !!accessToken]);

  // Messages du service worker
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; payload?: PushMsg; url?: string } | undefined;
      if (!msg?.type) return;

      if (msg.type === "IPPOO_NAVIGATE" && msg.url) {
        navigate(msg.url);
        return;
      }
      if (msg.type === "IPPOO_PUSH_ROTATED") {
        if (tokenRef.current) void refreshPushToken(tokenRef.current, { force: true });
        return;
      }
      if (msg.type === "IPPOO_PUSH" && msg.payload) {
        const p = msg.payload;
        if (p.url?.startsWith("/admin")) return; // alerte back-office, pas pour cet espace
        qc.invalidateQueries({ queryKey: qk.notifications });
        const title = p.title || "IPPOO";
        if (seenRecently(title, p.body)) return; // déjà affichée via Realtime
        playDing();
        buzz();
        const opts = {
          description: p.body,
          duration: 7000,
          action: { label: "Ouvrir", to: p.url || fallbackUrl },
        };
        const kind = p.type === "success" ? "success" : p.type === "warn" ? "warning" : "info";
        (appToast as any)[kind](title, opts);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [navigate, qc, fallbackUrl]);

  if (!accessToken) return null;
  return (
    <PushPrompt
      scope={scope}
      optedOut={pushOptedOut}
      onEnable={() => subscribeToPush(accessToken)}
      description={promptDescription}
      className={promptClassName}
    />
  );
}
