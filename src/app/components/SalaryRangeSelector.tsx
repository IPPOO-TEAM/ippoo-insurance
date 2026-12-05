import { SALARY_RULES, HEALTH_ADDONS, fmtXOF, type SalaryRule, type HealthAddonRule } from "../data/salaryContribution";
import { CheckCircle2, ChevronDown } from "lucide-react";

interface Props {
  value: string;
  onChange: (id: string) => void;
  /** Affiche le récapitulatif automatique sous le sélecteur. */
  showSummary?: boolean;
  compact?: boolean;
}

export function SalaryRangeSelector({ value, onChange, showSummary = true, compact = false }: Props) {
  const selected = SALARY_RULES.find((r) => r.id === value);

  return (
    <div className="space-y-4">
      {/* Grille de cartes sélectionnables */}
      <div className={compact ? "grid grid-cols-1 gap-2" : "grid grid-cols-1 sm:grid-cols-2 gap-2.5"}>
        {SALARY_RULES.map((rule) => {
          const active = rule.id === value;
          return (
            <button
              key={rule.id}
              type="button"
              onClick={() => onChange(rule.id)}
              className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all duration-150 ${
                active
                  ? "border-[#0B6E4F] bg-[#E8F8EF]"
                  : "border-gray-200 bg-white hover:border-[#0B6E4F]/40 hover:bg-[#F4FBF7]"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className={`text-sm font-semibold truncate ${active ? "text-[#0B6E4F]" : "text-gray-800"}`}
                  >
                    {rule.label}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {fmtXOF(rule.daily_contribution)}/jour · {fmtXOF(rule.cycle_amount)}/31 j
                  </p>
                </div>
                {active ? (
                  <CheckCircle2 className="w-5 h-5 text-[#0B6E4F] shrink-0" />
                ) : (
                  <span className="w-5 h-5 rounded-full border-2 border-gray-300 shrink-0" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Récapitulatif dynamique (§9) */}
      {showSummary && selected && (
        <ContributionSummary rule={selected} />
      )}
    </div>
  );
}

// ── Sélecteur dropdown compact (pour formulaires resserrés) ─────────────────
interface DropdownProps {
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  id?: string;
}

export function SalaryRangeDropdown({ value, onChange, required, id }: DropdownProps) {
  return (
    <div className="relative">
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full appearance-none px-4 py-3 pr-10 rounded-xl border border-gray-300 bg-white text-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B6E4F]/30 focus:border-[#0B6E4F]"
      >
        <option value="">— Sélectionner votre tranche —</option>
        {SALARY_RULES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label} — {fmtXOF(r.daily_contribution)}/jour
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
    </div>
  );
}

// ── Récapitulatif (§9) ───────────────────────────────────────────────────────
interface SummaryProps {
  rule: SalaryRule;
  addons?: HealthAddonRule[];
}

export function ContributionSummary({ rule, addons = [] }: SummaryProps) {
  const addonDailyTotal = addons.reduce((s, a) => s + a.daily_rate, 0);
  const addonCycleTotal = addons.reduce((s, a) => s + a.cycle_amount, 0);
  const totalDaily = rule.daily_contribution + addonDailyTotal;
  const totalCycle = rule.cycle_amount + addonCycleTotal;

  return (
    <div className="bg-[#E8F8EF] rounded-2xl p-5 border border-[#0B6E4F]/15 space-y-3">
      <p className="text-xs font-bold uppercase tracking-widest text-[#0B6E4F]">
        Récapitulatif de votre cotisation
      </p>

      <dl className="space-y-2 text-sm">
        <Row label="Votre tranche de revenus" value={rule.label} />
        <Row label="Cotisation de référence" value={`${fmtXOF(rule.base_contribution)}/jour`} />
        {rule.fixed_complement > 0 && (
          <Row label="Complément fixe" value={`${fmtXOF(rule.fixed_complement)}/jour`} />
        )}
        <Row
          label="Votre cotisation principale"
          value={`${fmtXOF(rule.daily_contribution)}/jour`}
          highlight
        />
        {addons.map((a) => (
          <Row
            key={a.type}
            label={`Complément ${a.label}`}
            value={`${fmtXOF(a.daily_rate)}/jour`}
          />
        ))}
        <div className="border-t border-[#0B6E4F]/20 pt-2 mt-2 space-y-2">
          <Row label="Cycle de cotisation" value="31 jours" />
          <Row
            label="Montant du cycle"
            value={fmtXOF(totalCycle)}
            highlight
          />
          {addons.length > 0 && (
            <Row label="Total quotidien" value={`${fmtXOF(totalDaily)}/jour`} />
          )}
        </div>
      </dl>

      <p className="text-xs text-[#0B6E4F]/70 leading-relaxed">
        Le paiement de cette cotisation active le{" "}
        <strong>bouquet global IPPOO</strong> — toutes les couvertures incluses.
      </p>
    </div>
  );
}

function Row({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-gray-600 shrink-0">{label}</dt>
      <dd className={`text-right font-semibold ${highlight ? "text-[#0B6E4F]" : "text-gray-800"}`}>
        {value}
      </dd>
    </div>
  );
}
