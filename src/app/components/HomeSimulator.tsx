import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Calculator, ShieldCheck, Sparkles, ArrowRight } from "lucide-react";

type Frequency = "journalier" | "hebdomadaire" | "mensuel";

const FREQ_LABEL: Record<Frequency, string> = { journalier: "/ jour", hebdomadaire: "/ semaine", mensuel: "/ mois" };

function formatXOF(n: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "XOF", maximumFractionDigits: 0 }).format(n);
}

export function HomeSimulator() {
  const [frequency, setFrequency] = useState<Frequency>("mensuel");

  const result = useMemo(() => {
    // Cotisation IPPOO à partir de 250 FCFA/jour (tranche minimale, 31 j = 7 750 FCFA/mois).
    const daily = 250;
    const monthly = daily * 31;
    const annual = monthly * 12;
    const periodic = frequency === "journalier" ? daily : frequency === "hebdomadaire" ? daily * 7 : monthly;
    return { annual, periodic };
  }, [frequency]);

  return (
    <section className="px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FFE2E7] text-[#C0263A] mb-4" style={{ fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.14em" }}>
            <Sparkles className="w-3.5 h-3.5" /> SIMULATEUR EXPRESS
          </div>
          <h2 style={{ fontSize: "clamp(1.7rem, 4.5vw, 2.6rem)", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1.05 }}>
            Combien coûte ma protection ?
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-stretch">
          <div className="lg:col-span-3 bg-white rounded-3xl border border-black/5 shadow-sm p-6 sm:p-8 space-y-6">
            <Row label="Fréquence de paiement">
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(FREQ_LABEL) as Frequency[]).map((f) => (
                  <SegBtn key={f} active={frequency === f} onClick={() => setFrequency(f)}>{f.charAt(0).toUpperCase() + f.slice(1)}</SegBtn>
                ))}
              </div>
            </Row>
          </div>

          <div className="lg:col-span-2 rounded-3xl p-8 text-white flex flex-col justify-between" style={{ background: "linear-gradient(150deg,#0E1320 0%,#1A2540 60%,#2A6BFF 100%)" }}>
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15" style={{ fontSize: "0.65rem", fontWeight: 800, letterSpacing: "0.16em" }}>
                <ShieldCheck className="w-3 h-3" /> ESTIMATION
              </div>
              <p className="mt-5" style={{ fontSize: "0.85rem", color: "rgba(255,255,255,0.7)" }}>Votre cotisation</p>
              <p className="mt-1" style={{ fontSize: "clamp(2rem, 5vw, 2.8rem)", fontWeight: 900, letterSpacing: "-0.02em", lineHeight: 1 }}>
                {formatXOF(result.periodic)}
              </p>
              <p className="mt-1 text-white/70" style={{ fontSize: "0.85rem", fontWeight: 600 }}>{FREQ_LABEL[frequency]}</p>
              <div className="mt-5 pt-5 border-t border-white/15">
                <Stat label="Référence annuelle" value={formatXOF(result.annual)} />
              </div>
            </div>
            <div className="mt-7 space-y-2">
              <Link
                to="/devis"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-white text-[#0E1320] hover:scale-[1.02] transition-transform"
                style={{ fontSize: "0.9rem", fontWeight: 800 }}
              >
                <Calculator className="w-4 h-4" /> Demander mon devis
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-white/60 text-center" style={{ fontSize: "0.7rem" }}>
                Estimation indicative. Un conseiller IPPOO affine selon votre profil.
              </p>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}

function Row({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-[#717182]" style={{ fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.12em" }}>{label.toUpperCase()}</p>
        {value && <p style={{ fontSize: "0.95rem", fontWeight: 800, color: "#0E1320" }}>{value}</p>}
      </div>
      {children}
    </div>
  );
}

function SegBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="px-3 py-2.5 rounded-xl transition-all"
      style={{
        background: active ? "linear-gradient(90deg,#FF3B57,#FF7A00)" : "white",
        color: active ? "white" : "#0E1320",
        border: active ? "none" : "1.5px solid rgba(0,0,0,0.08)",
        fontSize: "0.78rem",
        fontWeight: 700,
      }}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-white/60" style={{ fontSize: "0.65rem", fontWeight: 800, letterSpacing: "0.14em" }}>{label.toUpperCase()}</p>
      <p style={{ fontSize: "0.95rem", fontWeight: 800 }}>{value}</p>
    </div>
  );
}
