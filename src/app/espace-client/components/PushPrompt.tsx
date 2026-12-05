import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Loader2, X } from "lucide-react";
import { toast } from "sonner";

type Props = {
  /** Clé de mémorisation du « Plus tard » (une par espace). */
  scope: "client" | "agent" | "admin";
  /** Lance l'abonnement (doit être appelé depuis le clic : geste utilisateur requis). */
  onEnable: () => Promise<unknown>;
  /** L'utilisateur a explicitement désactivé le push → ne jamais relancer. */
  optedOut?: () => boolean;
  title?: string;
  description?: string;
  /** Positionnement (ex. au-dessus de la barre de navigation mobile). */
  className?: string;
};

const SNOOZE_MS = 5 * 24 * 3600_000;
const snoozeKey = (scope: string) => `ippoo:push:prompt-snooze:${scope}`;

/**
 * Invitation douce à activer les notifications push. Les navigateurs exigent
 * un geste utilisateur pour la demande de permission : on n'ouvre donc
 * jamais la boîte système d'office, on propose une carte discrète.
 */
export function PushPrompt({
  scope,
  onEnable,
  optedOut,
  title = "Restez informé en temps réel",
  description = "Paiements, sinistres, messages : recevez une alerte même quand l'app est fermée.",
  className = "bottom-4 right-4 left-4 sm:left-auto",
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (Notification.permission !== "default") return;
    if (optedOut?.()) return;
    try {
      const until = Number(localStorage.getItem(snoozeKey(scope)) ?? 0);
      if (until && Date.now() < until) return;
    } catch { /* mode privé */ }
    const t = window.setTimeout(() => setOpen(true), 3500);
    return () => window.clearTimeout(t);
  }, [scope, optedOut]);

  const later = () => {
    setOpen(false);
    try { localStorage.setItem(snoozeKey(scope), String(Date.now() + SNOOZE_MS)); } catch { /* noop */ }
  };

  const enable = async () => {
    setBusy(true);
    try {
      await onEnable();
      toast.success("Notifications activées sur cet appareil");
      setOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Activation impossible";
      toast.error(msg);
      if (typeof Notification !== "undefined" && Notification.permission === "denied") setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-label="Activer les notifications"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          className={`fixed z-[60] sm:w-[380px] ${className}`}
        >
          <div className="relative overflow-hidden rounded-[20px] bg-white p-4 shadow-[0_18px_50px_-12px_rgba(14,19,32,0.35)] ring-1 ring-black/5">
            <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[var(--accent-primary)] opacity-[0.08]" />
            <button
              onClick={later}
              aria-label="Fermer"
              className="absolute right-2.5 top-2.5 rounded-full p-1.5 text-[#8A90A2] transition hover:bg-black/5 hover:text-[#0E1320]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex gap-3.5 pr-6">
              <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[var(--accent-primary)] text-white">
                <BellRing className="h-5 w-5 origin-top animate-[ippoo-ring_2.4s_ease-in-out_infinite]" />
                <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#16B26A]" />
              </div>
              <div className="min-w-0">
                <p className="text-[0.95rem] font-extrabold leading-tight text-[#0E1320]">{title}</p>
                <p className="mt-1 text-[0.8rem] leading-snug text-[#5B6275]">{description}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <button
                onClick={enable}
                disabled={busy}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-[0.85rem] font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
                Activer
              </button>
              <button
                onClick={later}
                className="rounded-xl px-4 py-2.5 text-[0.85rem] font-semibold text-[#5B6275] transition hover:bg-black/5"
              >
                Plus tard
              </button>
            </div>
          </div>
          <style>{`@keyframes ippoo-ring{0%,60%,100%{transform:rotate(0)}8%{transform:rotate(14deg)}16%{transform:rotate(-12deg)}24%{transform:rotate(9deg)}32%{transform:rotate(-6deg)}40%{transform:rotate(3deg)}}`}</style>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
