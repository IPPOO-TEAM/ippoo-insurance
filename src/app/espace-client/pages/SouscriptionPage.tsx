import { useState } from "react";
import { useNavigate } from "react-router";
import { Check, Info, Clock, Sparkles } from "lucide-react";
import { useAuth } from "../AuthContext";
import { api } from "../api";
import { toast } from "sonner";
import { BENEFIT_QUALIFYING_MONTHS } from "../../lib/eligibility";
import { SalaryRangeSelector, ContributionSummary } from "../../components/SalaryRangeSelector";
import { HEALTH_ADDONS, fmtXOF, getRuleById, getAddonByType } from "../../data/salaryContribution";

const ADDON_TYPES = ["enfant", "adulte", "senior"] as const;
type AddonType = typeof ADDON_TYPES[number];

export function SouscriptionPage() {
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // Grille salariale : préremplie depuis le profil si disponible.
  const [salaryRangeId, setSalaryRangeId] = useState<string>(
    (profile as any)?.salary_range_id ?? "",
  );
  const [addons, setAddons] = useState<{ type: AddonType; count: number }[]>([]);

  const rule = getRuleById(salaryRangeId);
  const addonRules = addons
    .flatMap((a) => Array(a.count).fill(getAddonByType(a.type)))
    .filter(Boolean);

  const totalDaily = rule
    ? rule.daily_contribution + addonRules.reduce((s, a) => s + a!.daily_rate, 0)
    : 0;
  const totalCycle = rule
    ? rule.cycle_amount + addonRules.reduce((s, a) => s + a!.cycle_amount, 0)
    : 0;

  function incrementAddon(type: AddonType) {
    setAddons((prev) => {
      const idx = prev.findIndex((a) => a.type === type);
      if (idx >= 0) return prev.map((a, i) => i === idx ? { ...a, count: a.count + 1 } : a);
      return [...prev, { type, count: 1 }];
    });
  }
  function decrementAddon(type: AddonType) {
    setAddons((prev) => {
      const idx = prev.findIndex((a) => a.type === type);
      if (idx < 0) return prev;
      const next = prev[idx].count - 1;
      return next <= 0 ? prev.filter((_, i) => i !== idx) : prev.map((a, i) => i === idx ? { ...a, count: next } : a);
    });
  }

  async function handleSubscribe() {
    if (!session?.access_token || !rule) return;
    setBusy(true);
    try {
      // Le frontend envoie uniquement salary_range_id (§28) — le backend recalcule le montant.
      await api.subscribe(session.access_token, {
        product: "Bouquet Global IPPOO",
        premium: rule.cycle_amount,   // indicatif, le backend recalcule
        frequency: "mensuel",
        // @ts-ignore — champ étendu transmis au backend
        salary_range_id: salaryRangeId,
      });
      setDone(true);
      toast.success("Souscription confirmée !", {
        description: `Cotisation : ${fmtXOF(rule.daily_contribution)}/jour — Bouquet global IPPOO activé.`,
        action: { label: "Voir mon contrat", onClick: () => navigate("/espace-client/contrats") },
      });
      setTimeout(() => navigate("/espace-client/contrats"), 1600);
    } catch (err) {
      toast.error("Souscription impossible", { description: err instanceof Error ? err.message : "" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-16">
      {/* En-tête */}
      <header>
        <h1 className="t-title1">Souscrire à IPPOO</h1>
        <p className="text-sm text-gray-500 mt-1">
          Sélectionnez votre tranche de revenus — votre cotisation est calculée automatiquement.
        </p>
      </header>

      {/* Avertissement période de stage */}
      <div className="flex items-start gap-3 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200">
        <Clock className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
        <p className="text-xs text-amber-800 leading-relaxed">
          <strong>Période de stage de {BENEFIT_QUALIFYING_MONTHS} mois.</strong> Une cotisation régulière pendant
          un semestre est requise avant la prise en charge des sinistres.
        </p>
      </div>

      {done ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="w-16 h-16 rounded-full bg-[#E8F8EF] flex items-center justify-center">
            <Check className="w-8 h-8 text-[#0B6E4F]" />
          </div>
          <h2 className="text-xl font-bold text-[#0B6E4F]">Bouquet IPPOO activé !</h2>
          <p className="text-sm text-gray-600">Redirection vers vos contrats…</p>
        </div>
      ) : (
        <>
          {/* ── Bloc 1 : Grille salariale ──────────────────────────────── */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-gray-900">
              1. Votre tranche de revenus
            </h2>
            <SalaryRangeSelector
              value={salaryRangeId}
              onChange={setSalaryRangeId}
              showSummary={false}
            />
            {!salaryRangeId && (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                Sélectionnez votre tranche pour continuer.
              </p>
            )}
          </section>

          {/* ── Bloc 2 : Compléments sanitaires ────────────────────────── */}
          {salaryRangeId && (
            <section className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  2. Bénéficiaires supplémentaires <span className="font-normal text-gray-500">(optionnel)</span>
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  La couverture sanitaire de base inclut votre noyau familial. Ajoutez un complément pour les personnes supplémentaires.
                </p>
              </div>
              <div className="space-y-3">
                {HEALTH_ADDONS.map((addon) => {
                  const count = addons.find((a) => a.type === addon.type)?.count ?? 0;
                  return (
                    <div
                      key={addon.type}
                      className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl border border-gray-200 bg-white"
                    >
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{addon.label}</p>
                        <p className="text-xs text-gray-500">
                          {fmtXOF(addon.daily_rate)}/jour · {fmtXOF(addon.cycle_amount)}/31 j
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => decrementAddon(addon.type as AddonType)}
                          disabled={count === 0}
                          className="w-8 h-8 rounded-lg border border-gray-300 flex items-center justify-center text-gray-700 disabled:opacity-30 hover:bg-gray-100"
                        >
                          −
                        </button>
                        <span className="w-6 text-center font-bold text-sm">{count}</span>
                        <button
                          type="button"
                          onClick={() => incrementAddon(addon.type as AddonType)}
                          className="w-8 h-8 rounded-lg border border-[#0B6E4F] flex items-center justify-center text-[#0B6E4F] hover:bg-[#E8F8EF]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ── Bloc 3 : Récapitulatif & CTA ───────────────────────────── */}
          {salaryRangeId && rule && (
            <section className="space-y-4">
              <h2 className="text-base font-bold text-gray-900">3. Récapitulatif</h2>
              <ContributionSummary rule={rule} addons={addonRules.filter(Boolean) as any} />

              <div className="space-y-2">
                <div className="flex justify-between text-sm text-gray-700">
                  <span>Total quotidien</span>
                  <strong>{fmtXOF(totalDaily)}/jour</strong>
                </div>
                <div className="flex justify-between text-base font-bold text-[#0B6E4F]">
                  <span>Montant sur 31 jours</span>
                  <span>{fmtXOF(totalCycle)}</span>
                </div>
              </div>

              <button
                onClick={handleSubscribe}
                disabled={busy || !salaryRangeId}
                className="w-full py-4 rounded-2xl text-white font-bold text-base disabled:opacity-50 transition-all"
                style={{ background: "linear-gradient(90deg, #0B6E4F, #0a5f45)" }}
              >
                {busy ? "Activation…" : `Souscrire — ${fmtXOF(totalCycle)}`}
              </button>
              <p className="text-xs text-center text-gray-500">
                Le montant est calculé et validé côté serveur avant débit.
              </p>
            </section>
          )}

        </>
      )}
    </div>
  );
}
