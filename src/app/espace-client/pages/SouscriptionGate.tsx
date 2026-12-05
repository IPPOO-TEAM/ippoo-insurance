import { Link } from "react-router";
import { Check, Clock, Shield, MessageCircle, RefreshCw } from "lucide-react";
import { useActivationGate } from "../hooks/useActivationGate";
import { SouscriptionPage } from "./SouscriptionPage";

function ActivationGate({ cardActive, hasActiveContract }: { cardActive: boolean; hasActiveContract: boolean }) {
  const steps = [
    {
      label: "Carte IPPOO activée",
      desc: "Votre agent IPPOO doit activer votre carte de membre",
      done: cardActive,
    },
    {
      label: "Abonnement mensuel actif",
      desc: "Votre première cotisation mensuelle doit être enregistrée",
      done: hasActiveContract,
    },
  ];

  return (
    <div className="max-w-sm mx-auto py-16 px-4 flex flex-col items-center gap-6 text-center">
      <div
        className="w-20 h-20 rounded-3xl flex items-center justify-center"
        style={{ background: "linear-gradient(135deg,#FF3B57,#FF7A00)" }}
      >
        <Shield className="w-9 h-9 text-white" />
      </div>

      <div>
        <h1 style={{ fontSize: "1.3rem", fontWeight: 900, letterSpacing: "-0.02em" }}>
          Activation en cours
        </h1>
        <p className="text-[#666] mt-2" style={{ fontSize: "0.87rem", lineHeight: 1.6 }}>
          Votre compte doit être activé par votre conseiller IPPOO avant de pouvoir souscrire.
        </p>
      </div>

      <div className="w-full space-y-3">
        {steps.map((s) => (
          <div
            key={s.label}
            className="flex items-center gap-4 px-4 py-4 rounded-2xl text-left"
            style={{
              background: s.done ? "rgba(22,178,106,0.07)" : "rgba(14,19,32,0.04)",
              border: `1.5px solid ${s.done ? "rgba(22,178,106,0.25)" : "rgba(14,19,32,0.09)"}`,
            }}
          >
            <div
              className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center"
              style={{ background: s.done ? "#16B26A" : "rgba(14,19,32,0.08)" }}
            >
              {s.done
                ? <Check className="w-4 h-4 text-white" />
                : <Clock className="w-4 h-4 text-[#888]" />}
            </div>
            <div className="min-w-0">
              <p style={{ fontSize: "0.88rem", fontWeight: 800, color: s.done ? "#0F7A47" : "#0E1320" }}>
                {s.label}
              </p>
              {!s.done && (
                <p className="text-[#777] mt-0.5" style={{ fontSize: "0.74rem", lineHeight: 1.45 }}>
                  {s.desc}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      <p className="text-[#888]" style={{ fontSize: "0.8rem", lineHeight: 1.6 }}>
        Vous recevrez une notification dès que votre compte est prêt.
      </p>

      <div className="flex flex-col gap-2 w-full">
        <Link
          to="/espace-client/messagerie"
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-white"
          style={{ background: "#FF3B57", fontSize: "0.88rem", fontWeight: 800 }}
        >
          <MessageCircle className="w-4 h-4" /> Contacter mon conseiller
        </Link>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl"
          style={{ background: "rgba(14,19,32,0.05)", fontSize: "0.85rem", fontWeight: 700, color: "#555" }}
        >
          <RefreshCw className="w-3.5 h-3.5" /> Actualiser
        </button>
      </div>
    </div>
  );
}

export function SouscriptionGate() {
  const { loading, cardActive, hasActiveContract, isActivated } = useActivationGate();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <RefreshCw className="w-6 h-6 animate-spin text-[#FF3B57]" />
      </div>
    );
  }

  if (!isActivated) {
    return <ActivationGate cardActive={cardActive} hasActiveContract={hasActiveContract} />;
  }

  return <SouscriptionPage />;
}
