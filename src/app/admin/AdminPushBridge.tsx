import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { PushPrompt } from "../espace-client/components/PushPrompt";
import { seenRecently } from "../espace-client/recentAlerts";
import { enableAdminPush, refreshAdminPush, adminPushOptedOut } from "./adminPush";

type PushMsg = { title?: string; body?: string; url?: string; type?: string };

/**
 * Push back-office : ré-enregistrement silencieux du token FCM admin, toast
 * temps réel quand l'onglet est visible, navigation au clic sur une
 * notification système, et invitation douce à activer les alertes.
 */
export function AdminPushBridge({ token, username }: { token: string; username: string }) {
  const navigate = useNavigate();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  useEffect(() => {
    void refreshAdminPush(token, username);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshAdminPush(tokenRef.current, username);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const msg = event.data as { type?: string; payload?: PushMsg; url?: string } | undefined;
      if (!msg?.type) return;
      if (msg.type === "IPPOO_NAVIGATE" && msg.url?.startsWith("/admin")) {
        navigate(msg.url);
        return;
      }
      if (msg.type === "IPPOO_PUSH_ROTATED") {
        try { localStorage.removeItem(`ippoo:push:admin:${username.toLowerCase()}`); } catch { /* noop */ }
        void refreshAdminPush(tokenRef.current, username);
        return;
      }
      if (msg.type === "IPPOO_PUSH" && msg.payload) {
        const p = msg.payload;
        // Les push destinés à l'espace client (même appareil) ne concernent pas l'admin.
        if (p.url && !p.url.startsWith("/admin")) return;
        const title = p.title || "IPPOO Back-office";
        if (seenRecently(title, p.body)) return;
        toast(title, {
          description: p.body,
          duration: 8000,
          action: p.url ? { label: "Ouvrir", onClick: () => navigate(p.url!) } : undefined,
        });
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [navigate, username]);

  const optedOut = useCallback(() => adminPushOptedOut(username), [username]);

  return (
    <PushPrompt
      scope="admin"
      optedOut={optedOut}
      onEnable={() => enableAdminPush(token, username)}
      title="Alertes back-office en temps réel"
      description="Nouveaux sinistres, dossiers KYC, inscriptions et messages clients : soyez prévenu instantanément."
      className="left-3 right-3 bottom-4 sm:left-auto sm:right-6 sm:bottom-6"
    />
  );
}
