// Petit registre partagé pour éviter d'afficher deux fois la même alerte
// quand elle arrive simultanément par Supabase Realtime ET par push FCM.
const recent = new Map<string, number>();
const TTL = 20_000;

const keyOf = (title: string, body?: string) =>
  `${title}|${body ?? ""}`.toLowerCase().replace(/\s+/g, " ").trim();

/** Retourne true si l'alerte vient déjà d'être affichée ; sinon la marque. */
export function seenRecently(title: string, body?: string): boolean {
  const now = Date.now();
  for (const [k, at] of recent) if (now - at > TTL) recent.delete(k);
  const k = keyOf(title, body);
  if (recent.has(k)) return true;
  recent.set(k, now);
  return false;
}
