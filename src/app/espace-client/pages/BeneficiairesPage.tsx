import { useState, type FormEvent } from "react";
import { Heart, Plus, Trash2, ShieldCheck, Users, AlertCircle, Clock } from "lucide-react";
import { Modal } from "../Modal";
import { useAuth } from "../AuthContext";
import { useApiData, formatDate } from "../hooks";
import { api, type Beneficiary } from "../api";
import { toast } from "sonner";
import { ListCardSkeleton } from "../Skeleton";
import { EmptyState } from "../EmptyState";
import { fmtXOF } from "../../data/salaryContribution";

// Tarifs compléments sanitaires (§6 de la spécification)
const CATEGORY_RATES: Record<"Enfant" | "Adulte" | "Senior", { daily: number; cycle: number }> = {
  Enfant: { daily: 350, cycle: 350 * 31 },
  Adulte: { daily: 550, cycle: 550 * 31 },
  Senior: { daily: 750, cycle: 750 * 31 },
};

const RELATIONS_BASE = ["Conjoint(e)", "Enfant", "Père", "Mère", "Frère"];
const RELATIONS_ALL = [...RELATIONS_BASE, "Autre"];
type BenefType = "base" | "supplementaire";
type HealthCat = "Enfant" | "Adulte" | "Senior";

interface FormState {
  name: string;
  firstName: string;
  sex: "M" | "F" | "";
  relation: string;
  birthDate: string;
  beneficiary_type: BenefType;
  health_category: HealthCat | "";
}

const EMPTY: FormState = {
  name: "", firstName: "", sex: "", relation: RELATIONS_BASE[0],
  birthDate: "", beneficiary_type: "base", health_category: "",
};

function StatusBadge({ b }: { b: Beneficiary }) {
  const expired = b.expires_at && new Date(b.expires_at) < new Date();
  return expired
    ? <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-600" style={{ fontSize: "0.62rem", fontWeight: 800 }}>EXPIRÉ</span>
    : <span className="px-2 py-0.5 rounded-full bg-[#E8F8EF] text-[#0B6E4F]" style={{ fontSize: "0.62rem", fontWeight: 800 }}>ACTIF</span>;
}

export function BeneficiairesPage() {
  const { session } = useAuth();
  const q = useApiData((t) => api.beneficiaries(t));
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);

  const all: Beneficiary[] = q.data?.beneficiaries ?? [];
  const base = all.filter((b) => !b.beneficiary_type || b.beneficiary_type === "base");
  const supplements = all.filter((b) => b.beneficiary_type === "supplementaire");

  const supplementDailyTotal = supplements.reduce((s, b) => {
    return s + (b.health_category ? (CATEGORY_RATES[b.health_category]?.daily ?? 0) : 0);
  }, 0);

  function set<K extends keyof FormState>(k: K, v: FormState[K]) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  function openModal(defaultType: BenefType = "base") {
    setForm({ ...EMPTY, beneficiary_type: defaultType });
    setError(null);
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!session?.access_token) return;
    if (form.beneficiary_type === "supplementaire" && !form.health_category) {
      setError("Sélectionnez une catégorie (Enfant / Adulte / Senior).");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.createBeneficiary(session.access_token, {
        name: form.name.trim(),
        firstName: form.firstName.trim() || undefined,
        relation: form.relation,
        sex: form.sex || undefined,
        birthDate: form.birthDate || undefined,
        beneficiary_type: form.beneficiary_type,
        health_category: (form.health_category || undefined) as HealthCat | undefined,
      });
      const label = form.firstName || form.name;
      setOpen(false);
      setForm(EMPTY);
      await q.reload();
      toast.success(`${label} ajouté(e) à votre couverture santé`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur";
      setError(msg);
      toast.error("Échec de l'ajout", { description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function remove(id: string, label: string) {
    if (!session?.access_token) return;
    if (!confirm(`Retirer ${label} de la couverture ?`)) return;
    try {
      await api.deleteBeneficiary(session.access_token, id);
      await q.reload();
      toast.success(`${label} retiré(e)`);
    } catch {
      toast.error("Suppression impossible");
    }
  }

  const catRate = form.health_category ? CATEGORY_RATES[form.health_category] : null;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">

      {/* En-tête */}
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="t-title1">Ma couverture santé</h1>
          <p className="mt-1 text-[#666]" style={{ fontSize: "0.9rem" }}>
            Gérez votre noyau familial de base et vos bénéficiaires complémentaires.
          </p>
        </div>
        <button
          onClick={() => openModal("base")}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white shrink-0"
          style={{ background: "#FF3B57", fontSize: "0.85rem", fontWeight: 800 }}
        >
          <Plus className="w-4 h-4" /> Ajouter
        </button>
      </header>

      {/* Bandeau couverture de base */}
      <div className="rounded-2xl border-2 border-[#0B6E4F]/20 bg-[#E8F8EF] p-5 flex gap-4">
        <div className="w-10 h-10 rounded-xl bg-[#0B6E4F] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="font-bold text-[#0B6E4F]" style={{ fontSize: "0.875rem" }}>
            Couverture sanitaire de base — incluse dans votre cotisation principale
          </p>
          <p className="mt-1 text-[#3a3a3a]" style={{ fontSize: "0.78rem", lineHeight: 1.65 }}>
            Votre cotisation couvre automatiquement votre noyau familial :
            {" "}<strong>Vous + Conjoint(e) + 2 Enfants</strong>
            {" "}— ou —{" "}
            <strong>Vous + Conjoint(e) + 1 Enfant + 1 membre éligible</strong> (père, mère ou frère).
            Aucun supplément n'est dû pour ce noyau.
          </p>
        </div>
      </div>

      {q.loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ListCardSkeleton /><ListCardSkeleton /><ListCardSkeleton /><ListCardSkeleton />
        </div>
      )}
      {q.error && <p className="text-red-600 text-sm">{q.error}</p>}

      {/* ── NOYAU FAMILIAL DE BASE ── */}
      <section className="space-y-4">
        <SectionHeader
          color="#0B6E4F"
          label="NOYAU FAMILIAL DE BASE"
          tag="inclus — sans supplément"
          tagBg="#E8F8EF"
          tagColor="#0B6E4F"
        />

        {/* Titulaire toujours affiché */}
        <div className="bg-white rounded-2xl border-2 border-[#0B6E4F]/20 p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-[#E8F8EF] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-[#0B6E4F]" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-gray-900" style={{ fontSize: "0.9rem" }}>Titulaire — vous</p>
            <p className="text-[#666]" style={{ fontSize: "0.72rem" }}>Couverture principale</p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-[#E8F8EF] text-[#0B6E4F]" style={{ fontSize: "0.62rem", fontWeight: 800 }}>ACTIF</span>
        </div>

        {!q.loading && base.length === 0 && (
          <EmptyState
            icon={Users}
            tone="green"
            title="Noyau familial non déclaré"
            description="Ajoutez votre conjoint(e) et vos enfants pour constituer votre couverture familiale de base."
            action={
              <button
                onClick={() => openModal("base")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white"
                style={{ background: "#0B6E4F", fontSize: "0.85rem", fontWeight: 800 }}
              >
                <Plus className="w-4 h-4" /> Déclarer le noyau familial
              </button>
            }
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {base.map((b) => (
            <BenefCard key={b.id} b={b} onRemove={remove} accent="#0B6E4F" accentBg="#E8F8EF" />
          ))}
        </div>
      </section>

      {/* ── COMPLÉMENTS SANITAIRES ── */}
      <section className="space-y-4">
        <SectionHeader
          color="#FF4FAE"
          label="COMPLÉMENTS SANITAIRES"
          tag="au-delà du noyau de base"
          tagBg="#FFDCEE"
          tagColor="#FF4FAE"
        />

        {supplements.length > 0 && (
          <div className="rounded-xl border border-[#FF4FAE]/20 bg-[#FFDCEE]/30 px-4 py-3 flex items-center justify-between gap-3">
            <p className="text-[#3a3a3a]" style={{ fontSize: "0.8rem" }}>
              {supplements.length} bénéficiaire{supplements.length > 1 ? "s" : ""} complémentaire{supplements.length > 1 ? "s" : ""}
            </p>
            <p className="font-bold text-[#FF4FAE]" style={{ fontSize: "0.85rem" }}>
              + {fmtXOF(supplementDailyTotal)}/jour
            </p>
          </div>
        )}

        {!q.loading && supplements.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#FF4FAE]/30 p-6 text-center text-[#888]" style={{ fontSize: "0.8rem" }}>
            Aucun bénéficiaire complémentaire. Ajoutez des personnes au-delà de votre noyau familial de base.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {supplements.map((b) => (
            <BenefCard key={b.id} b={b} onRemove={remove} accent="#FF4FAE" accentBg="#FFDCEE" showRate />
          ))}
        </div>

        <button
          onClick={() => openModal("supplementaire")}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-[#FF4FAE]/30 text-[#FF4FAE] hover:bg-[#FFDCEE]/30 transition-colors w-full justify-center"
          style={{ fontSize: "0.85rem", fontWeight: 700 }}
        >
          <Plus className="w-4 h-4" /> Ajouter un bénéficiaire complémentaire
        </button>
      </section>

      {/* ── Modal ── */}
      <Modal open={open} onClose={() => setOpen(false)} title="Ajouter un bénéficiaire">
        <form onSubmit={onSubmit} className="space-y-5">

          {/* Type */}
          <div>
            <label className="block mb-2" style={{ fontSize: "0.8rem", fontWeight: 700 }}>Type de couverture</label>
            <div className="grid grid-cols-2 gap-2">
              {(["base", "supplementaire"] as BenefType[]).map((t) => {
                const active = form.beneficiary_type === t;
                const col = t === "base" ? "#0B6E4F" : "#FF4FAE";
                const bg = t === "base" ? "#E8F8EF" : "#FFDCEE";
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => set("beneficiary_type", t)}
                    className="px-3 py-3 rounded-xl border-2 text-left transition-all"
                    style={{
                      borderColor: active ? col : "rgba(0,0,0,0.1)",
                      background: active ? bg : "white",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      color: active ? col : "#444",
                    }}
                  >
                    {t === "base" ? "🏠 Noyau familial de base" : "➕ Complément sanitaire"}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[#888]" style={{ fontSize: "0.72rem" }}>
              {form.beneficiary_type === "base"
                ? "Inclus dans votre cotisation principale — aucun supplément."
                : "Personne au-delà du noyau de base — cotisation complémentaire applicable."}
            </p>
          </div>

          {/* Catégorie (si complément) */}
          {form.beneficiary_type === "supplementaire" && (
            <div>
              <label className="block mb-2" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                Catégorie <span className="font-normal text-[#888]">— sélectionnez pour afficher le tarif</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["Enfant", "Adulte", "Senior"] as HealthCat[]).map((cat) => {
                  const r = CATEGORY_RATES[cat];
                  const active = form.health_category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => set("health_category", cat)}
                      className="p-3 rounded-xl border-2 text-center transition-all"
                      style={{
                        borderColor: active ? "#FF4FAE" : "rgba(0,0,0,0.1)",
                        background: active ? "#FFDCEE" : "white",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        color: active ? "#FF4FAE" : "#333",
                      }}
                    >
                      <p>{cat}</p>
                      <p className="mt-0.5 font-normal" style={{ fontSize: "0.62rem", color: active ? "#FF4FAE" : "#888" }}>
                        {fmtXOF(r.daily)}/jour
                      </p>
                    </button>
                  );
                })}
              </div>
              {catRate && (
                <div className="mt-2 flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#FFDCEE]/50" style={{ fontSize: "0.78rem" }}>
                  <AlertCircle className="w-3.5 h-3.5 text-[#FF4FAE] shrink-0 mt-0.5" />
                  <span className="text-[#FF4FAE] font-semibold">
                    Complément : {fmtXOF(catRate.daily)}/jour · {fmtXOF(catRate.cycle)} sur 31 jours
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Identité */}
          <div className="grid grid-cols-2 gap-3">
            <FieldInput label="Prénom" type="text" value={form.firstName} onChange={(v) => set("firstName", v)} />
            <FieldInput label="Nom" type="text" required value={form.name} onChange={(v) => set("name", v)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1.5" style={{ fontSize: "0.8rem", fontWeight: 700 }}>Sexe</label>
              <select
                value={form.sex}
                onChange={(e) => set("sex", e.target.value as "M" | "F" | "")}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-black/10 focus:outline-none focus:border-[#FF4FAE] bg-white"
                style={{ fontSize: "0.875rem" }}
              >
                <option value="">—</option>
                <option value="M">Masculin</option>
                <option value="F">Féminin</option>
              </select>
            </div>
            <FieldInput label="Date de naissance" type="date" value={form.birthDate} onChange={(v) => set("birthDate", v)} />
          </div>

          {/* Lien familial */}
          <div>
            <label className="block mb-1.5" style={{ fontSize: "0.8rem", fontWeight: 700 }}>Lien avec le titulaire</label>
            <select
              value={form.relation}
              onChange={(e) => set("relation", e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border-2 border-black/10 focus:outline-none focus:border-[#FF4FAE] bg-white"
              style={{ fontSize: "0.875rem" }}
            >
              {RELATIONS_ALL.map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700" style={{ fontSize: "0.84rem" }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-6 py-3.5 rounded-xl text-white font-bold disabled:opacity-60 transition-all"
            style={{ background: form.beneficiary_type === "base" ? "#0B6E4F" : "#FF4FAE" }}
          >
            {submitting ? "Ajout en cours…" : "Ajouter le bénéficiaire"}
          </button>
        </form>
      </Modal>
    </div>
  );
}

// ── Composants internes ──────────────────────────────────────────────────────

function SectionHeader({ color, label, tag, tagBg, tagColor }: {
  color: string; label: string; tag: string; tagBg: string; tagColor: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
      <h2 className="font-bold text-gray-900" style={{ fontSize: "0.85rem", letterSpacing: "0.05em" }}>{label}</h2>
      <span className="px-2 py-0.5 rounded-full" style={{ background: tagBg, color: tagColor, fontSize: "0.6rem", fontWeight: 700 }}>
        {tag}
      </span>
    </div>
  );
}

function BenefCard({ b, onRemove, accent, accentBg, showRate }: {
  b: Beneficiary;
  onRemove: (id: string, label: string) => void;
  accent: string;
  accentBg: string;
  showRate?: boolean;
}) {
  const displayName = [b.firstName, b.name].filter(Boolean).join(" ") || b.name;
  const rate = showRate && b.health_category ? CATEGORY_RATES[b.health_category] : null;

  return (
    <div className="bg-white rounded-2xl p-4 border-2 flex flex-col gap-3" style={{ borderColor: `${accent}20` }}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: accentBg }}>
            <Heart className="w-4 h-4" style={{ color: accent }} />
          </div>
          <div>
            <p className="font-bold text-gray-900" style={{ fontSize: "0.9rem" }}>{displayName}</p>
            <p className="text-[#666]" style={{ fontSize: "0.73rem" }}>{b.relation}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <StatusBadge b={b} />
          <button
            onClick={() => onRemove(b.id, displayName)}
            className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 transition-colors"
            aria-label="Retirer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1" style={{ fontSize: "0.7rem", color: "#777" }}>
        {b.sex && <span>{b.sex === "M" ? "Masculin" : "Féminin"}</span>}
        {b.birthDate && <span>Né(e) le {formatDate(b.birthDate)}</span>}
        {b.health_category && (
          <span className="font-bold" style={{ color: accent }}>Catégorie : {b.health_category}</span>
        )}
      </div>

      {rate && (
        <div className="rounded-lg px-3 py-2 flex justify-between items-center" style={{ background: accentBg }}>
          <span style={{ fontSize: "0.7rem", fontWeight: 700, color: accent }}>Complément / 31 jours</span>
          <span style={{ fontSize: "0.85rem", fontWeight: 900, color: accent }}>{fmtXOF(rate.cycle)}</span>
        </div>
      )}

      {(b.activated_at || b.expires_at) && (
        <div className="flex items-center gap-1.5 text-[#aaa]" style={{ fontSize: "0.68rem" }}>
          <Clock className="w-3 h-3 shrink-0" />
          {b.activated_at && <span>Depuis le {formatDate(b.activated_at)}</span>}
          {b.expires_at && <span>· Expire le {formatDate(b.expires_at)}</span>}
        </div>
      )}
    </div>
  );
}

function FieldInput({ label, type, value, onChange, required }: {
  label: string; type: string; value: string; onChange: (v: string) => void; required?: boolean;
}) {
  return (
    <div>
      <label className="block mb-1.5" style={{ fontSize: "0.8rem", fontWeight: 700 }}>{label}</label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 rounded-xl border-2 border-black/10 focus:outline-none focus:border-[#FF4FAE]"
        style={{ fontSize: "0.875rem" }}
      />
    </div>
  );
}
