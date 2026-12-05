import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  User, Briefcase, Shield, Users, Upload, KeyRound, Check, ArrowRight, ArrowLeft,
  CheckCircle, UserCheck, Paperclip, Info, FileText,
  Sparkles, ChevronDown, Loader2, MapPin, Heart, Wallet,
  GraduationCap, Building2, Wheat, Factory, Truck, ShoppingBag, Wrench, type LucideIcon,
  Store,
} from "lucide-react";
import { usePageMeta } from "../lib/usePageMeta";
import { useLang } from "../lib/LanguageContext";
import { markRegistered } from "../lib/auth";
import { PhoneInput } from "../espace-client/PhoneInput";
import { DEFAULT_COUNTRY, isValidPhone, fullPhone, type AfricanCountry } from "../espace-client/africanCountries";
import { apiFetch, getSupabase } from "../espace-client/supabaseClient";
import { api } from "../espace-client/api";
import { SalaryRangeDropdown, ContributionSummary } from "./SalaryRangeSelector";
import { getRuleById, fmtXOF } from "../data/salaryContribution";
import { CONSENT_VERSION } from "../lib/consents";
import inscriptionHeroBg from "../../imports/photo_6_2026-05-25_15-34-44-1.jpg";

type ProfileKey = "informel" | "particulier" | "salarie";

interface FormState {
  profile: ProfileKey | "";
  classView: "secteurs" | "flux";
  selectedSector: string;
  selectedGroup: string;
  sousProfil: string[];
  prenom: string; nom: string; dateNaissance: string; genre: string;
  nationalite: string; maritalStatus: string; idType: string; idNumber: string;
  telephone: string; email: string; ville: string; region: string;
  quartier: string; adresse: string; preferredContact: string;
  hasSpouse: boolean; spouseName: string; numberOfChildren: string; dependents: string;
  activite: string; secteur: string; entreprise: string; statutPro: string;
  incomeLevel: string; incomeFrequency: string; incomeSource: string; secondaryIncomeSource: string;
  salary_range_id: string;
  salaryJustifMethod: "upload" | "pending" | "";
  salaryJustifFileName: string;
  couverture: string[]; couvertureAutre: string; formule: string;
  documents: string[]; documentAutre: string;
  loginEmail: string; password: string; passwordConfirm: string;
  consentCGU: boolean; consentConfid: boolean; consentTraitement: boolean;
  referralCode: string;
}

const initial: FormState = {
  profile: "", classView: "secteurs", selectedSector: "", selectedGroup: "", sousProfil: [],
  prenom: "", nom: "", dateNaissance: "", genre: "", nationalite: "Béninoise",
  maritalStatus: "", idType: "", idNumber: "",
  telephone: "", email: "", ville: "", region: "", quartier: "", adresse: "", preferredContact: "",
  hasSpouse: false, spouseName: "", numberOfChildren: "0", dependents: "",
  activite: "", secteur: "", entreprise: "", statutPro: "",
  incomeLevel: "", incomeFrequency: "", incomeSource: "", secondaryIncomeSource: "",
  salary_range_id: "", salaryJustifMethod: "", salaryJustifFileName: "",
  couverture: [], couvertureAutre: "", formule: "Individuelle",
  documents: [], documentAutre: "",
  loginEmail: "", password: "", passwordConfirm: "",
  consentCGU: false, consentConfid: false, consentTraitement: false,
  referralCode: "",
};

interface SectorGroup { label: string; icon?: LucideIcon; items: string[] }
interface Sector { key: string; label: string; Icon: LucideIcon; tagline: string; color: string; groups: SectorGroup[] }
interface ProfileDef {
  key: ProfileKey; title: string; short: string; desc: string; icon: LucideIcon;
  color: string; soft: string; sectionTitle: string; groups: SectorGroup[];
  sectors?: Sector[]; flux?: Sector[];
}

const informelSectors: Sector[] = [
  {
    key: "primaire", label: "Secteur primaire", Icon: Wheat, tagline: "Agriculture, élevage, pêche", color: "#16B26A",
    groups: [
      { label: "Cultures vivrières", items: ["Cultivateur de maïs","Cultivateur de riz","Cultivateur de manioc","Producteur d'igname","Maraîcher"] },
      { label: "Élevage & Pêche", items: ["Éleveur bovin","Aviculteur","Pêcheur artisanal","Apiculteur"] },
      { label: "Cultures industrielles", items: ["Producteur de coton","Producteur de noix de cajou","Producteur de palmier à huile"] },
    ],
  },
  {
    key: "secondaire", label: "Secteur secondaire", Icon: Factory, tagline: "Transformation, artisanat", color: "#2A6BFF",
    groups: [
      { label: "Agroalimentaire", items: ["Meunier","Transformateur de gari","Boulanger artisanal","Pâtissier artisanal"] },
      { label: "Artisanat & Mode", items: ["Couturier","Cordonnier","Menuisier bois","Soudeur","Forgeron"] },
    ],
  },
  {
    key: "tertiaire", label: "Secteur tertiaire", Icon: Store, tagline: "Commerce, distribution, services", color: "#FF7A00",
    groups: [
      { label: "Commerce alimentaire", items: ["Revendeur vivriers","Revendeur légumes","Revendeur poissons","Marchand de beignets"] },
      { label: "Commerce & Services", items: ["Vendeur de vêtements","Conducteur taxi-moto","Coiffeuse","Réparateur téléphone","Agent mobile money"] },
    ],
  },
];

const informelFlux: Sector[] = [
  {
    key: "producteurs", label: "Producteurs", Icon: Wheat, tagline: "Cultivent, élèvent, fabriquent", color: "#16B26A",
    groups: [
      { label: "Agriculteurs", items: ["Producteur de maïs","Producteur de riz","Producteur de manioc","Producteur de légumes","Producteur de noix de cajou"] },
      { label: "Éleveurs & Pêche", items: ["Éleveur bovin","Aviculteur","Pêcheur artisanal","Apiculteur"] },
    ],
  },
  {
    key: "transformateurs", label: "Transformateurs", Icon: Factory, tagline: "Transforment un produit brut", color: "#FF7A00",
    groups: [
      { label: "Agroalimentaires", items: ["Meunier","Transformateur de gari","Boulanger artisanal","Fumeur de poisson"] },
      { label: "Non alimentaires", items: ["Savonnier","Couturier","Menuisier","Forgeron"] },
    ],
  },
  {
    key: "distributeurs", label: "Distributeurs", Icon: Truck, tagline: "Transportent vers les marchés", color: "#2A6BFF",
    groups: [
      { label: "Grossistes & Collecteurs", items: ["Grossiste céréales","Grossiste tubercules","Mareyeur","Collecteur de maïs"] },
      { label: "Transporteurs", items: ["Transporteur routier","Chauffeur-livreur"] },
    ],
  },
  {
    key: "detaillants", label: "Détaillants", Icon: ShoppingBag, tagline: "Vendent au consommateur final", color: "#FF4FAE",
    groups: [
      { label: "Commerce de détail", items: ["Revendeur de céréales","Revendeur de légumes","Vendeur ambulant","Cantinière"] },
      { label: "Restaurants & Boissons", items: ["Restauratrice de rue","Maquisier","Gérant de buvette"] },
    ],
  },
  {
    key: "services", label: "Services", Icon: Wrench, tagline: "Métiers transversaux", color: "#8A4BFF",
    groups: [
      { label: "Services techniques", items: ["Mécanicien","Électricien","Plombier","Réparateur téléphone"] },
      { label: "Services commerciaux", items: ["Agent mobile money","Intermédiaire","Agent digital"] },
    ],
  },
];

const profiles: ProfileDef[] = [
  {
    key: "informel", title: "Informel", short: "Travailleurs indépendants",
    desc: "Commerçants, artisans, conducteurs, vendeurs, prestataires sans statut formel.",
    icon: Store, color: "#FF7A00", soft: "#FFE8D1", sectionTitle: "Votre secteur d'activité",
    groups: [], sectors: informelSectors, flux: informelFlux,
  },
  {
    key: "particulier", title: "Particulier", short: "Couverture personnelle & familiale",
    desc: "Personne physique recherchant une couverture personnelle, familiale ou patrimoniale.",
    icon: Heart, color: "#FF4FAE", soft: "#FFDCEE", sectionTitle: "Votre situation",
    groups: [
      { label: "Statut social", items: ["Étudiant","Jeune actif","Parent / famille","Personne âgée","Couple sans enfants"] },
      { label: "Niveau économique", items: ["Bas revenu","Revenu intermédiaire","Revenu élevé"] },
      { label: "Mode de vie", items: ["Urbain","Semi-urbain","Rural"] },
    ],
  },
  {
    key: "salarie", title: "Salarié", short: "Public ou privé, revenu stable",
    desc: "Employé du secteur public ou privé bénéficiant d'un revenu stable.",
    icon: GraduationCap, color: "#2A6BFF", soft: "#DDE7FF", sectionTitle: "Votre statut",
    groups: [
      { label: "Secteur privé", items: ["Employé administratif","Technicien","Cadre moyen","Cadre supérieur"] },
      { label: "Secteur public", items: ["Fonctionnaire","Contractuel de l'État","Agent communautaire","Policier / militaire"] },
      { label: "Type de contrat", items: ["CDI","CDD","Stagiaire rémunéré"] },
    ],
  },
];

const statutsPro = ["Indépendant","Salarié","Entrepreneur","Commerçant","Artisan","Étudiant","Travailleur informel","Autre"];
const INCOME_SOURCES = ["Commerce / vente","Salaire","Agriculture","Artisanat / fabrication","Transport","Services / prestation","Transferts / aide familiale","Loyers / patrimoine","Autre"];
const INCOME_FREQUENCIES = ["Journalière","Hebdomadaire","Mensuelle","Irrégulière / variable"];
const INCOME_LEVELS = ["Moins de 20 000 FCFA/mois","20 000 – 39 000 FCFA/mois","40 000 – 59 000 FCFA/mois","60 000 – 79 000 FCFA/mois","80 000 – 99 000 FCFA/mois","100 000 – 149 000 FCFA/mois","150 000 – 199 000 FCFA/mois","200 000 FCFA/mois et plus"];
const MARITAL_STATUSES = ["Célibataire","Marié(e)","Union libre","Divorcé(e)","Veuf / Veuve"];
const ID_TYPES = ["Carte nationale d'identité (CNI)","Passeport","Permis de conduire","Acte de naissance","Autre"];
const PREFERRED_CONTACTS = ["Téléphone","WhatsApp","Email","Visite en agence"];
const BENIN_REGIONS = ["Alibori","Atacora","Atlantique","Borgou","Collines","Couffo","Donga","Littoral","Mono","Ouémé","Plateau","Zou"];
const DOCUMENTS_LIST = ["Copie de la pièce d'identité","Photo du bénéficiaire principal","Justificatif d'activité (si exigé)"];

/* 8 étapes au lieu de 12 — regroupement logique */
const steps = [
  { key: "profil",      label: "Profil",      icon: Sparkles   },
  { key: "activite",    label: "Activité",    icon: Briefcase  },
  { key: "identite",    label: "Identité",    icon: User       },
  { key: "contact",     label: "Contact",     icon: MapPin     },
  { key: "pro",         label: "Pro & revenus", icon: Wallet   },
  { key: "cotisation",  label: "Cotisation",  icon: Shield     },
  { key: "compte",      label: "Compte",      icon: KeyRound   },
  { key: "validation",  label: "Validation",  icon: Check      },
];

export function InscriptionPage() {
  const { t } = useLang();
  usePageMeta({
    title: "Inscription — Souscrire à IPPOO ASSURANCE",
    description: "Créez votre dossier numérique IPPOO et souscrivez à une couverture adaptée à votre profil.",
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const stepKeyToIndex = useMemo(() => Object.fromEntries(steps.map((s, i) => [s.key, i])) as Record<string, number>, []);
  const urlEtape = searchParams.get("etape") ?? "profil";
  const step = Math.max(0, Math.min(steps.length - 1, stepKeyToIndex[urlEtape] ?? 0));

  const setStep = (next: number | ((s: number) => number)) => {
    const n = typeof next === "function" ? (next as (s: number) => number)(step) : next;
    const clamped = Math.max(0, Math.min(steps.length - 1, n));
    const params = new URLSearchParams(searchParams);
    params.set("etape", steps[clamped].key);
    setSearchParams(params, { replace: false });
  };

  useEffect(() => {
    if (!searchParams.get("etape")) {
      const params = new URLSearchParams(searchParams);
      params.set("etape", "profil");
      setSearchParams(params, { replace: true });
    }
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [urlEtape]);

  const [form, setForm] = useState<FormState>(() => {
    const ref = searchParams.get("ref")?.toUpperCase().trim() ?? "";
    return ref ? { ...initial, referralCode: ref } : initial;
  });
  const [submitted, setSubmitted] = useState(false);
  const [country, setCountry] = useState<AfricanCountry>(DEFAULT_COUNTRY);
  const [phoneDigits, setPhoneDigits] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const navigate = useNavigate();

  const currentProfile = useMemo(() => profiles.find((p) => p.key === form.profile), [form.profile]);
  const accent = currentProfile?.color || "#0B6E4F";
  const phoneValid = isValidPhone(country, phoneDigits);

  const update = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));
  const toggleArray = (k: "sousProfil" | "couverture" | "documents", v: string) => {
    setForm((f) => { const arr = f[k]; return { ...f, [k]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] }; });
  };

  const canNext = (): boolean => {
    switch (steps[step].key) {
      case "profil":     return !!form.profile;
      case "activite":   return true;
      case "identite":   return !!(form.prenom && form.nom && form.dateNaissance);
      case "contact":    return !!(phoneValid && form.email);
      case "pro":        return true;
      case "cotisation": return !!form.salary_range_id && !!form.salaryJustifMethod;
      case "compte":     return !!(form.loginEmail && form.password && form.password === form.passwordConfirm && form.password.length >= 8);
      case "validation": return form.consentCGU && form.consentConfid && form.consentTraitement;
      default:           return false;
    }
  };

  const next = () => setStep((s) => Math.min(s + 1, steps.length - 1));
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const submit = async () => {
    if (submitting) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const phoneE164 = fullPhone(country, phoneDigits);
      const email = (form.loginEmail || form.email).trim();
      const enrollerMatricule = (searchParams.get("ref") ?? "").toUpperCase().trim() || undefined;
      await apiFetch("/signup", {
        method: "POST",
        body: {
          email,
          password: form.password,
          name: `${form.prenom.trim()} ${form.nom.trim()}`.trim(),
          phone: phoneE164,
          referralCode: form.referralCode.trim() || undefined,
          enrollerMatricule,
          profile: {
            type: form.profile, sousProfil: form.sousProfil,
            firstName: form.prenom.trim(), lastName: form.nom.trim(),
            birthDate: form.dateNaissance, gender: form.genre,
            nationality: form.nationalite, maritalStatus: form.maritalStatus,
            idType: form.idType, idNumber: form.idNumber,
            address: form.adresse, country: country.code, countryDial: country.dial,
            region: form.region, city: form.ville, quartier: form.quartier,
            preferredContact: form.preferredContact,
            hasSpouse: form.hasSpouse, spouseName: form.spouseName.trim() || undefined,
            numberOfChildren: parseInt(form.numberOfChildren, 10) || 0,
            dependents: form.dependents.trim() || undefined,
            activite: form.activite, secteur: form.secteur,
            entreprise: form.entreprise, statutPro: form.statutPro,
            incomeLevel: form.incomeLevel, incomeFrequency: form.incomeFrequency,
            incomeSource: form.incomeSource,
            secondaryIncomeSource: form.secondaryIncomeSource || undefined,
            salary_range_id: form.salary_range_id || undefined,
            salaryJustifMethod: form.salaryJustifMethod || undefined,
            salaryJustifFileName: form.salaryJustifFileName || undefined,
            couverture: form.couverture, couvertureAutre: form.couvertureAutre,
            formule: form.formule,
            documents: form.documents, documentAutre: form.documentAutre,
          },
        },
      });

      const sb = getSupabase();
      const { data: signInData, error } = await sb.auth.signInWithPassword({ email, password: form.password });
      if (error) throw new Error(error.message);

      try {
        const token = signInData.session?.access_token;
        if (token) {
          await api.recordConsents(token, [
            { type: "cgu", version: CONSENT_VERSION, granted: !!form.consentCGU },
            { type: "confidentialite", version: CONSENT_VERSION, granted: !!form.consentConfid },
            { type: "traitement", version: CONSENT_VERSION, granted: !!form.consentTraitement },
          ]);
        }
      } catch (e) {
        console.warn("Consents recording failed:", e);
      }

      markRegistered();
      setSubmitted(true);
      setTimeout(() => navigate("/espace-client"), 1800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur lors de l'inscription";
      setSubmitError(/already been registered|already registered|user already exists|email_taken/i.test(msg)
        ? "Cet email est déjà associé à un compte IPPOO. Connectez-vous."
        : msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) return <SuccessScreen accent={accent} />;

  return (
    <div className="overflow-hidden bg-[#FFF8F2] min-h-[80vh]">
      {/* HERO */}
      <section className="relative pt-6 sm:pt-14 pb-4 sm:pb-8 px-3 sm:px-6 lg:px-8 overflow-hidden">
        <div className="absolute inset-0" style={{ backgroundImage: `url(${inscriptionHeroBg})`, backgroundSize: "cover", backgroundPosition: "center" }} aria-hidden />
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg,rgba(255,255,255,0.82) 0%,rgba(255,255,255,0.9) 100%)" }} aria-hidden />
        <div className="absolute -top-10 -left-10 w-72 h-72 rounded-full bg-[#FF4FAE]/25 blur-3xl" aria-hidden />
        <div className="absolute top-20 -right-10 w-80 h-80 rounded-full bg-[#FFC419]/35 blur-3xl" aria-hidden />
        <div className="relative max-w-4xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-white" style={{ background: "linear-gradient(90deg,#FF3B57,#FF7A00)", fontSize: "0.7rem", fontWeight: 800, letterSpacing: "0.1em" }}>
            {t.inscription.badge.toUpperCase()}
          </span>
          <h1 className="mt-5 text-[#0E1320]" style={{ fontSize: "clamp(2rem,6vw,3.4rem)", fontWeight: 900, lineHeight: 1.05, letterSpacing: "-0.02em" }}>
            {t.inscription.titleA}<br />
            <span className="bg-gradient-to-r from-[#FF3B57] via-[#FF7A00] to-[#FFC419] bg-clip-text text-transparent">
              {t.inscription.titleAccent}
            </span>
          </h1>
          <p className="mt-4 max-w-2xl mx-auto text-[#3a3a3a]" style={{ fontSize: "1rem", lineHeight: 1.6 }}>{t.inscription.lead}</p>
          {/^IPPOO-A-/i.test(searchParams.get("ref") ?? "") && (
            <div className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-full" style={{ background: "rgba(255,59,87,0.10)", color: "#FF3B57", fontSize: "0.85rem", fontWeight: 800 }}>
              <span aria-hidden>🎯</span> Invité par le conseiller <strong>{(searchParams.get("ref") ?? "").toUpperCase()}</strong>
            </div>
          )}
        </div>
      </section>

      {/* STEPPER */}
      <section className="px-2 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="sm:bg-white sm:rounded-3xl sm:p-5 sm:shadow-[0_18px_40px_-22px_rgba(0,0,0,0.18)] sm:border sm:border-black/[0.04]">
            <div className="flex items-center gap-1 overflow-x-auto pb-1">
              {steps.map((s, i) => {
                const Icon = s.icon;
                const done = i < step; const active = i === step;
                return (
                  <div key={s.key} className="flex items-center gap-1 shrink-0">
                    <button type="button" onClick={() => i < step && setStep(i)} disabled={i > step}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-all ${active ? "text-white" : done ? "text-[#0B6E4F]" : "text-[#9a9489]"}`}
                      style={{ background: active ? accent : done ? "#E8F8EF" : "transparent", fontSize: "0.7rem", fontWeight: 700 }}
                    >
                      <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0" style={{ background: active ? "rgba(255,255,255,0.2)" : done ? "#0B6E4F" : "#F4F2EE", color: active ? "#fff" : done ? "#fff" : "#9a9489" }}>
                        {done ? <Check className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
                      </span>
                      <span className="hidden lg:inline whitespace-nowrap">{s.label}</span>
                    </button>
                    {i < steps.length - 1 && <span className={`w-2 h-px ${i < step ? "bg-[#0B6E4F]" : "bg-[#E8E4DC]"}`} />}
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-[#9a9489] text-right" style={{ fontSize: "0.65rem", fontWeight: 700 }}>
              Étape {step + 1} / {steps.length}
            </p>
          </div>
        </div>
      </section>

      {/* STEP CONTENT */}
      <section className="px-3 sm:px-6 lg:px-8 py-5 sm:py-10">
        <div className="max-w-3xl mx-auto">
          <AnimatePresence mode="wait">
            <motion.div key={step}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.22 }}
              className="sm:bg-white sm:rounded-3xl sm:p-8 sm:shadow-[0_22px_50px_-22px_rgba(0,0,0,0.18)] sm:border sm:border-black/[0.04]"
            >
              {steps[step].key === "profil"     && <ProfilStep form={form} setProfile={(p) => { update("profile", p); update("sousProfil", []); update("selectedSector", ""); update("selectedGroup", ""); update("classView", "secteurs"); }} />}
              {steps[step].key === "activite"   && <ActiviteStep form={form} update={update} toggleSousProfil={(v) => toggleArray("sousProfil", v)} accent={accent} />}
              {steps[step].key === "identite"   && <IdentiteStep form={form} update={update} />}
              {steps[step].key === "contact"    && <ContactFamilleStep form={form} update={update} country={country} setCountry={setCountry} phoneDigits={phoneDigits} setPhoneDigits={setPhoneDigits} phoneValid={phoneValid} accent={accent} />}
              {steps[step].key === "pro"        && <ProRevenusStep form={form} update={update} accent={accent} />}
              {steps[step].key === "cotisation" && (
                <CotisationStep
                  value={form.salary_range_id}
                  onChange={(v) => { update("salary_range_id", v); update("salaryJustifMethod", ""); update("salaryJustifFileName", ""); }}
                  justifMethod={form.salaryJustifMethod}
                  onJustifMethod={(m) => update("salaryJustifMethod", m)}
                  justifFileName={form.salaryJustifFileName}
                  onJustifFileName={(n) => update("salaryJustifFileName", n)}
                />
              )}
              {steps[step].key === "compte"     && <CompteStep form={form} update={update} />}
              {steps[step].key === "validation" && <ValidationStep form={form} update={update} toggleDoc={(v) => toggleArray("documents", v)} accent={accent} currentProfile={currentProfile} phoneDisplay={phoneValid ? fullPhone(country, phoneDigits) : ""} submitError={submitError} />}
            </motion.div>
          </AnimatePresence>

          {/* NAV */}
          <div className="mt-6 flex items-center justify-between gap-3">
            <button type="button" onClick={prev} disabled={step === 0}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white border-2 border-black/10 hover:border-black/30 disabled:opacity-40 transition-colors"
              style={{ fontSize: "0.875rem", fontWeight: 700 }}
            >
              <ArrowLeft className="w-4 h-4" /> Précédent
            </button>
            {step < steps.length - 1 ? (
              <button type="button" onClick={next} disabled={!canNext()}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-white shadow-[0_14px_30px_-12px_rgba(0,0,0,0.3)] hover:scale-[1.02] active:scale-95 disabled:opacity-40 transition-transform"
                style={{ background: `linear-gradient(90deg,${accent},${accent}dd)`, fontSize: "0.875rem", fontWeight: 800 }}
              >
                Continuer <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={!canNext() || submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-white shadow-[0_14px_30px_-12px_rgba(11,110,79,0.55)] hover:scale-[1.02] active:scale-95 disabled:opacity-40 transition-transform"
                style={{ background: "linear-gradient(90deg,#0B6E4F,#0a5f45)", fontSize: "0.875rem", fontWeight: 800 }}
              >
                {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Création…</> : <>Finaliser mon inscription <Check className="w-4 h-4" /></>}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ══════════════════════════════ UTILITIES ══════════════════════════════════ */

function StepTitle({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <p className="text-[#FF7A00]" style={{ fontSize: "0.6875rem", fontWeight: 800, letterSpacing: "0.12em" }}>{eyebrow}</p>
      <h2 className="mt-1.5" style={{ fontSize: "1.5rem", fontWeight: 900, letterSpacing: "-0.01em", lineHeight: 1.15 }}>{title}</h2>
      {subtitle && <p className="mt-2 text-[#5a544c]" style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>{subtitle}</p>}
    </div>
  );
}

function Field({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block">
      <span className="block mb-1.5 text-[#1a1a1a]" style={{ fontSize: "0.8125rem", fontWeight: 700 }}>
        {label} {required && <span className="text-[#FF3B57]">*</span>}
      </span>
      {children}
    </label>
  );
}

function inp(extra = "") {
  return `w-full px-4 py-3 bg-[#FAF7F2] border-2 border-transparent rounded-xl focus:outline-none focus:border-[#0B6E4F] focus:bg-white transition-all ${extra}`;
}

function SelectField({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: string[]; placeholder?: string }) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} className={inp("appearance-none pr-10 cursor-pointer")}>
        <option value="">{placeholder ?? "Choisir…"}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-[#5a544c] pointer-events-none" />
    </div>
  );
}

function TagGrid({ items, selected, onToggle, color }: { items: string[]; selected: string[]; onToggle: (v: string) => void; color: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => {
        const active = selected.includes(it);
        return (
          <button key={it} type="button" onClick={() => onToggle(it)}
            className="px-3 py-1.5 rounded-full border-2 transition-all text-sm font-semibold"
            style={{ borderColor: active ? color : "rgba(0,0,0,0.1)", background: active ? `${color}15` : "white", color: active ? color : "#333" }}
          >
            {active && <Check className="inline w-3 h-3 mr-1" />}{it}
          </button>
        );
      })}
    </div>
  );
}

function CbRow({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: React.ReactNode }) {
  return (
    <button type="button" onClick={onChange}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-left ${checked ? "bg-[#0B6E4F]/8 border-[#0B6E4F]" : "bg-[#FAF7F2] border-transparent hover:border-black/15"}`}
    >
      <span className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${checked ? "bg-[#0B6E4F]" : "bg-white border-2 border-black/15"}`}>
        {checked && <Check className="w-3 h-3 text-white" />}
      </span>
      <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>{label}</span>
    </button>
  );
}

/* ══════════════════════════════ STEPS ══════════════════════════════════════ */

function ProfilStep({ form, setProfile }: { form: FormState; setProfile: (p: ProfileKey) => void }) {
  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 1 / 8" title="Quel est votre profil ?" subtitle="Choisissez la catégorie qui vous correspond le mieux pour adapter votre parcours." />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {profiles.map((p) => {
          const Icon = p.icon; const active = form.profile === p.key;
          return (
            <button key={p.key} type="button" onClick={() => setProfile(p.key)}
              className={`relative text-left p-4 rounded-2xl border-2 transition-all overflow-hidden ${active ? "shadow-[0_18px_40px_-18px_rgba(0,0,0,0.25)]" : "hover:-translate-y-0.5"}`}
              style={{ borderColor: active ? p.color : "rgba(0,0,0,0.06)", background: active ? `linear-gradient(160deg,${p.soft} 0%,#fff 70%)` : "#fff" }}
            >
              <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-3" style={{ background: p.soft, color: p.color }}><Icon className="w-5 h-5" /></div>
              <p style={{ fontSize: "1rem", fontWeight: 900 }}>{p.title}</p>
              <p className="mt-0.5" style={{ fontSize: "0.75rem", fontWeight: 700, color: p.color }}>{p.short}</p>
              <p className="mt-2 text-[#5a544c]" style={{ fontSize: "0.8125rem", lineHeight: 1.55 }}>{p.desc}</p>
              {active && <span className="absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center" style={{ background: p.color }}><Check className="w-3.5 h-3.5 text-white" /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* Étape 2 — Secteur/catégorie + métiers sur le même écran */
function ActiviteStep({ form, update, toggleSousProfil, accent }: {
  form: FormState;
  update: <K extends keyof FormState>(k: K, v: FormState[K]) => void;
  toggleSousProfil: (v: string) => void;
  accent: string;
}) {
  const current = profiles.find((p) => p.key === form.profile);
  if (!current) return <div><StepTitle eyebrow="ÉTAPE 2 / 8" title="Activité" /></div>;

  const showFlux = !!(current.sectors && current.flux);
  const sectorList = (form.classView === "flux" && current.flux) ? current.flux : (current.sectors ?? []);
  const useSectors = sectorList.length > 0;

  const selectedSectorObj = sectorList.find((s) => s.label === form.selectedSector);
  const jobGroups: { label: string; items: string[]; color: string }[] = selectedSectorObj
    ? selectedSectorObj.groups.map((g) => ({ ...g, color: selectedSectorObj.color }))
    : !useSectors && form.selectedGroup
      ? (() => { const g = current.groups.find((x) => x.label === form.selectedGroup); return g ? [{ label: g.label, items: g.items, color: accent }] : []; })()
      : [];

  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 2 / 8" title="Votre activité" subtitle="Sélectionnez votre domaine, puis vos métiers en un seul écran." />

      {/* Toggle secteurs / flux (informel uniquement) */}
      {showFlux && (
        <div className="mb-4 inline-flex p-1 rounded-full bg-[#FAF7F2]" style={{ border: `1px solid ${current.color}30` }}>
          {([{ key: "secteurs" as const, label: "Par secteur" }, { key: "flux" as const, label: "Par flux" }]).map((t) => {
            const isActive = form.classView === t.key;
            return (
              <button key={t.key} type="button"
                onClick={() => { update("classView", t.key); update("selectedSector", ""); update("selectedGroup", ""); update("sousProfil", []); }}
                className="px-4 py-2 rounded-full transition-all"
                style={{ background: isActive ? current.color : "transparent", color: isActive ? "#fff" : current.color, fontSize: "0.75rem", fontWeight: 800 }}
              >{t.label}</button>
            );
          })}
        </div>
      )}

      {/* Sélection secteur / catégorie */}
      <div className="mb-5">
        {useSectors ? (
          <Field label="Secteur d'activité">
            <SelectField value={form.selectedSector} onChange={(v) => { update("selectedSector", v); update("sousProfil", []); }}
              options={sectorList.map((s) => s.label)} placeholder="Choisir votre secteur" />
          </Field>
        ) : (
          <Field label="Catégorie">
            <SelectField value={form.selectedGroup} onChange={(v) => { update("selectedGroup", v); update("sousProfil", []); }}
              options={current.groups.map((g) => g.label)} placeholder="Choisir votre catégorie" />
          </Field>
        )}
      </div>

      {/* Métiers — s'affichent dès qu'un secteur est choisi */}
      {jobGroups.length > 0 && (
        <div className="space-y-4">
          <p style={{ fontSize: "0.75rem", fontWeight: 800, letterSpacing: "0.08em", color: "#5a544c", textTransform: "uppercase" }}>
            Vos métiers <span className="normal-case font-normal text-[#9a9489]">(optionnel — sélectionnez ceux qui vous correspondent)</span>
          </p>
          {jobGroups.map((g) => (
            <div key={g.label}>
              <p className="mb-2 text-[#1a1a1a]" style={{ fontSize: "0.75rem", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>{g.label}</p>
              <TagGrid items={g.items} selected={form.sousProfil} onToggle={toggleSousProfil} color={g.color} />
            </div>
          ))}
        </div>
      )}

      {(form.sousProfil.length > 0) && (
        <p className="mt-3 text-[#0B6E4F]" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
          {form.sousProfil.length} métier{form.sousProfil.length > 1 ? "s" : ""} sélectionné{form.sousProfil.length > 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}

function IdentiteStep({ form, update }: { form: FormState; update: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 3 / 8" title="Informations personnelles" subtitle="Votre identité telle qu'elle figurera dans votre dossier IPPOO." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Prénom" required>
          <input className={inp()} value={form.prenom} onChange={(e) => update("prenom", e.target.value)} placeholder="Aïcha" />
        </Field>
        <Field label="Nom" required>
          <input className={inp()} value={form.nom} onChange={(e) => update("nom", e.target.value)} placeholder="N'Dah" />
        </Field>
        <Field label="Date de naissance" required>
          <input type="date" className={inp()} value={form.dateNaissance} onChange={(e) => update("dateNaissance", e.target.value)} />
        </Field>
        <Field label="Genre">
          <SelectField value={form.genre} onChange={(v) => update("genre", v)} options={["Homme","Femme","Autre"]} placeholder="Choisir" />
        </Field>
        <Field label="Nationalité">
          <input className={inp()} value={form.nationalite} onChange={(e) => update("nationalite", e.target.value)} placeholder="Béninoise" />
        </Field>
        <Field label="Situation matrimoniale">
          <SelectField value={form.maritalStatus} onChange={(v) => update("maritalStatus", v)} options={MARITAL_STATUSES} placeholder="Choisir" />
        </Field>
        <Field label="Type de pièce d'identité">
          <SelectField value={form.idType} onChange={(v) => update("idType", v)} options={ID_TYPES} placeholder="Choisir" />
        </Field>
        <Field label="Numéro de pièce">
          <input className={inp()} value={form.idNumber} onChange={(e) => update("idNumber", e.target.value)} placeholder="Ex. BJ1234567" />
        </Field>
      </div>
    </div>
  );
}

/* Étape 4 — Contact + Famille fusionnés */
function ContactFamilleStep({ form, update, country, setCountry, phoneDigits, setPhoneDigits, phoneValid, accent }: {
  form: FormState;
  update: <K extends keyof FormState>(k: K, v: FormState[K]) => void;
  country: AfricanCountry; setCountry: (c: AfricanCountry) => void;
  phoneDigits: string; setPhoneDigits: (d: string) => void;
  phoneValid: boolean; accent: string;
}) {
  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 4 / 8" title="Contact & Famille" subtitle="Vos coordonnées et votre situation familiale pour constituer votre dossier." />

      {/* Contact */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <PhoneInput label="Numéro de téléphone" required country={country} onCountryChange={setCountry} digits={phoneDigits} onDigitsChange={setPhoneDigits} />
        </div>
        <Field label="Adresse e-mail" required>
          <input type="email" className={inp()} value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="vous@exemple.com" />
        </Field>
        <Field label="Moyen de contact privilégié">
          <SelectField value={form.preferredContact} onChange={(v) => update("preferredContact", v)} options={PREFERRED_CONTACTS} placeholder="Choisir" />
        </Field>
        <Field label="Région / Département">
          <SelectField value={form.region} onChange={(v) => update("region", v)} options={BENIN_REGIONS} placeholder="Choisir votre région" />
        </Field>
        <Field label="Ville / Commune">
          <input className={inp()} value={form.ville} onChange={(e) => update("ville", e.target.value)} placeholder="Cotonou, Porto-Novo…" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Quartier (optionnel)">
            <input className={inp()} value={form.quartier} onChange={(e) => update("quartier", e.target.value)} placeholder="Votre quartier" />
          </Field>
        </div>
      </div>

      {/* Séparateur */}
      <div className="my-6 flex items-center gap-3">
        <div className="flex-1 h-px bg-black/8" />
        <span className="flex items-center gap-1.5 text-[#5a544c]" style={{ fontSize: "0.75rem", fontWeight: 700 }}>
          <Users className="w-3.5 h-3.5" /> Situation familiale
        </span>
        <div className="flex-1 h-px bg-black/8" />
      </div>

      <div className="space-y-4">
        <div>
          <p className="mb-2 text-[#1a1a1a]" style={{ fontSize: "0.8125rem", fontWeight: 700 }}>Avez-vous un(e) conjoint(e) ?</p>
          <div className="grid grid-cols-2 gap-2">
            {[{ val: true, label: "Oui" }, { val: false, label: "Non" }].map(({ val, label }) => (
              <button key={String(val)} type="button" onClick={() => update("hasSpouse", val)}
                className="px-4 py-3 rounded-xl border-2 font-bold transition-all"
                style={{ borderColor: form.hasSpouse === val ? accent : "rgba(0,0,0,0.1)", background: form.hasSpouse === val ? `${accent}12` : "white", color: form.hasSpouse === val ? accent : "#333", fontSize: "0.875rem" }}
              >{label}</button>
            ))}
          </div>
          {form.hasSpouse && (
            <div className="mt-3">
              <Field label="Nom et prénom du / de la conjoint(e)">
                <input className={inp()} value={form.spouseName} onChange={(e) => update("spouseName", e.target.value)} placeholder="Nom Prénom" />
              </Field>
            </div>
          )}
        </div>
        <Field label="Nombre d'enfants">
          <SelectField value={form.numberOfChildren} onChange={(v) => update("numberOfChildren", v)} options={["0","1","2","3","4","5 et plus"]} placeholder="0" />
        </Field>
        <Field label="Autres personnes à charge (optionnel)">
          <textarea className={inp("resize-none")} rows={2} value={form.dependents}
            onChange={(e) => update("dependents", e.target.value)} placeholder="Ex. parent âgé, frère, personne handicapée…" />
        </Field>
        <div className="p-4 rounded-2xl bg-[#E8F8EF] border border-[#0B6E4F]/20 flex gap-3">
          <Shield className="w-5 h-5 text-[#0B6E4F] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#0B6E4F]" style={{ fontSize: "0.8rem" }}>Couverture familiale de base incluse</p>
            <p className="mt-0.5 text-[#3a3a3a]" style={{ fontSize: "0.75rem", lineHeight: 1.5 }}>
              Votre cotisation couvre : vous + votre conjoint(e) + 2 enfants (ou 1 enfant + 1 membre éligible). Sans supplément.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Étape 5 — Profil professionnel + revenus fusionnés */
function ProRevenusStep({ form, update, accent }: { form: FormState; update: <K extends keyof FormState>(k: K, v: FormState[K]) => void; accent: string }) {
  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 5 / 8" title="Profil pro & revenus" subtitle="Ces informations sont confidentielles et servent à personnaliser votre couverture." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Statut professionnel">
          <SelectField value={form.statutPro} onChange={(v) => update("statutPro", v)} options={statutsPro} placeholder="Choisir" />
        </Field>
        <Field label="Activité principale">
          <input className={inp()} value={form.activite} onChange={(e) => update("activite", e.target.value)} placeholder="Commerçant, mécanicien, éleveur…" />
        </Field>
        <Field label="Secteur d'activité">
          <input className={inp()} value={form.secteur} onChange={(e) => update("secteur", e.target.value)} placeholder="Agriculture, commerce, transport…" />
        </Field>
        <Field label="Entreprise / Employeur">
          <input className={inp()} value={form.entreprise} onChange={(e) => update("entreprise", e.target.value)} placeholder="Nom de l'employeur (si applicable)" />
        </Field>
      </div>

      <div className="my-5 flex items-center gap-3">
        <div className="flex-1 h-px bg-black/8" />
        <span className="flex items-center gap-1.5 text-[#5a544c]" style={{ fontSize: "0.75rem", fontWeight: 700 }}>
          <Wallet className="w-3.5 h-3.5" /> Revenus
        </span>
        <div className="flex-1 h-px bg-black/8" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Field label="Niveau de revenus déclaré">
            <SelectField value={form.incomeLevel} onChange={(v) => update("incomeLevel", v)} options={INCOME_LEVELS} placeholder="Choisir une tranche approximative" />
          </Field>
        </div>
        <Field label="Fréquence des revenus">
          <SelectField value={form.incomeFrequency} onChange={(v) => update("incomeFrequency", v)} options={INCOME_FREQUENCIES} placeholder="Choisir" />
        </Field>
        <Field label="Source principale de revenus">
          <SelectField value={form.incomeSource} onChange={(v) => update("incomeSource", v)} options={INCOME_SOURCES} placeholder="Choisir" />
        </Field>
      </div>
    </div>
  );
}

/* Étape 6 — Grille salariale (cotisation) */
function CotisationStep({
  value, onChange,
  justifMethod, onJustifMethod,
  justifFileName, onJustifFileName,
}: {
  value: string; onChange: (id: string) => void;
  justifMethod: "upload" | "pending" | ""; onJustifMethod: (m: "upload" | "pending") => void;
  justifFileName: string; onJustifFileName: (n: string) => void;
}) {
  const rule = getRuleById(value);
  return (
    <div className="space-y-5">
      <StepTitle eyebrow="ÉTAPE 6 / 8" title="Votre cotisation" subtitle="Choisissez votre tranche de revenus. Votre cotisation est calculée automatiquement." />

      {/* Dropdown tranche */}
      <Field label="Tranche de revenus mensuels" required>
        <SalaryRangeDropdown value={value} onChange={onChange} required id="salary_range_id" />
      </Field>

      {/* Aperçu cotisation */}
      {rule && (
        <div className="rounded-2xl border-2 border-[#0B6E4F]/30 bg-[#E8F8EF] p-5 space-y-2">
          <p className="text-[#0B6E4F] font-bold" style={{ fontSize: "0.72rem", letterSpacing: "0.1em" }}>VOTRE COTISATION IPPOO</p>
          <div className="flex items-end gap-2">
            <p style={{ fontSize: "2rem", fontWeight: 900, color: "#0B6E4F", letterSpacing: "-0.02em" }}>{fmtXOF(rule.daily_contribution)}</p>
            <p className="pb-1 text-[#0B6E4F]/70 font-bold" style={{ fontSize: "0.85rem" }}>/jour</p>
          </div>
          <p className="text-[#0B6E4F]/80" style={{ fontSize: "0.8rem" }}>
            Soit <strong>{fmtXOF(rule.cycle_amount)}</strong> / 31 jours · Tranche : <strong>{rule.label}</strong>
          </p>
        </div>
      )}

      {/* Justification obligatoire après sélection d'une tranche */}
      {value && (
        <div className="rounded-2xl border border-black/10 bg-white p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <p style={{ fontSize: "0.92rem", fontWeight: 800 }}>Justificatif de revenus requis</p>
              <p className="text-[#666] mt-0.5" style={{ fontSize: "0.78rem", lineHeight: 1.5 }}>
                Pour valider votre tranche, fournissez une fiche de paie, une facture ou demandez une validation par un conseiller.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {/* Option A — Upload */}
            <button
              type="button"
              onClick={() => onJustifMethod("upload")}
              className="flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 text-left transition-all"
              style={{
                borderColor: justifMethod === "upload" ? "#0B6E4F" : "rgba(0,0,0,0.1)",
                background: justifMethod === "upload" ? "#E8F8EF" : "white",
              }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: justifMethod === "upload" ? "#0B6E4F" : "rgba(0,0,0,0.06)" }}>
                <Upload className="w-4 h-4" style={{ color: justifMethod === "upload" ? "white" : "#555" }} />
              </div>
              <div className="min-w-0 flex-1">
                <p style={{ fontSize: "0.88rem", fontWeight: 800, color: justifMethod === "upload" ? "#0B6E4F" : "#0E1320" }}>Uploader un justificatif</p>
                <p style={{ fontSize: "0.73rem", color: "#666" }}>Fiche de paie, contrat, facture, relevé…</p>
              </div>
              {justifMethod === "upload" && <CheckCircle className="w-5 h-5 text-[#0B6E4F] shrink-0" />}
            </button>

            {/* File input conditionnel */}
            {justifMethod === "upload" && (
              <div className="ml-11">
                <label
                  htmlFor="justif-file"
                  className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed cursor-pointer transition-colors"
                  style={{ borderColor: justifFileName ? "#0B6E4F" : "rgba(0,0,0,0.18)", background: justifFileName ? "#F0FBF5" : "#FAFAFA" }}
                >
                  <Paperclip className="w-4 h-4 shrink-0" style={{ color: justifFileName ? "#0B6E4F" : "#888" }} />
                  <span style={{ fontSize: "0.8rem", fontWeight: 600, color: justifFileName ? "#0B6E4F" : "#555" }}>
                    {justifFileName || "Choisir un fichier (PDF, JPG, PNG — max 5 Mo)"}
                  </span>
                </label>
                <input
                  id="justif-file"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    onJustifFileName(f ? f.name : "");
                  }}
                />
              </div>
            )}

            {/* Option B — Validation admin */}
            <button
              type="button"
              onClick={() => onJustifMethod("pending")}
              className="flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 text-left transition-all"
              style={{
                borderColor: justifMethod === "pending" ? "#2A6BFF" : "rgba(0,0,0,0.1)",
                background: justifMethod === "pending" ? "#EEF3FF" : "white",
              }}
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: justifMethod === "pending" ? "#2A6BFF" : "rgba(0,0,0,0.06)" }}>
                <UserCheck className="w-4 h-4" style={{ color: justifMethod === "pending" ? "white" : "#555" }} />
              </div>
              <div className="min-w-0 flex-1">
                <p style={{ fontSize: "0.88rem", fontWeight: 800, color: justifMethod === "pending" ? "#2A6BFF" : "#0E1320" }}>Validation par un conseiller</p>
                <p style={{ fontSize: "0.73rem", color: "#666" }}>Un agent ou l'administration confirmera votre tranche</p>
              </div>
              {justifMethod === "pending" && <CheckCircle className="w-5 h-5 text-[#2A6BFF] shrink-0" />}
            </button>
          </div>

          {justifMethod === "pending" && (
            <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-200">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-blue-800" style={{ fontSize: "0.75rem", lineHeight: 1.5 }}>
                Votre compte sera créé. Un conseiller examinera et validera votre tranche dans les 48h. Vos cotisations démarreront après confirmation.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* Étape 7 — Compte */
function CompteStep({ form, update }: { form: FormState; update: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  const mismatch = form.passwordConfirm.length > 0 && form.password !== form.passwordConfirm;
  const tooShort = form.password.length > 0 && form.password.length < 8;
  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 7 / 8" title="Vos identifiants de connexion" subtitle="Vous pourrez ensuite accéder à votre Espace assuré IPPOO." />
      <div className="grid grid-cols-1 gap-4">
        <Field label="E-mail (identifiant de connexion)" required>
          <input type="email" className={inp()} value={form.loginEmail} onChange={(e) => update("loginEmail", e.target.value)} placeholder="vous@exemple.com" />
        </Field>
        <Field label="Mot de passe" required>
          <input type="password" className={inp()} value={form.password} onChange={(e) => update("password", e.target.value)} placeholder="8 caractères minimum" />
        </Field>
        <Field label="Confirmer le mot de passe" required>
          <input type="password" className={inp()} value={form.passwordConfirm} onChange={(e) => update("passwordConfirm", e.target.value)} />
        </Field>
        {tooShort && <p className="text-[#FF3B57]" style={{ fontSize: "0.75rem" }}>Le mot de passe doit comporter au moins 8 caractères.</p>}
        {mismatch && <p className="text-[#FF3B57]" style={{ fontSize: "0.75rem" }}>Les mots de passe ne correspondent pas.</p>}
      </div>
    </div>
  );
}

/* Étape 8 — Validation (+ documents légers intégrés) */
function ValidationStep({ form, update, toggleDoc, accent, currentProfile, phoneDisplay, submitError }: {
  form: FormState; update: <K extends keyof FormState>(k: K, v: FormState[K]) => void;
  toggleDoc: (v: string) => void;
  accent: string; currentProfile: ProfileDef | undefined; phoneDisplay: string; submitError: string | null;
}) {
  const rule = getRuleById(form.salary_range_id);
  return (
    <div>
      <StepTitle eyebrow="ÉTAPE 8 / 8" title="Validation de votre dossier" subtitle="Vérifiez, cochez les consentements et soumettez." />

      {/* Récap */}
      <div className="rounded-2xl p-5 mb-5 grid grid-cols-2 gap-3" style={{ background: `${accent}0d`, border: `1px solid ${accent}25` }}>
        <SummaryRow label="Profil" value={currentProfile?.title || "—"} />
        <SummaryRow label="Prénom & Nom" value={[form.prenom, form.nom].filter(Boolean).join(" ") || "—"} />
        <SummaryRow label="Naissance" value={form.dateNaissance || "—"} />
        <SummaryRow label="Téléphone" value={phoneDisplay || "—"} />
        <SummaryRow label="E-mail" value={form.email || "—"} />
        <SummaryRow label="Ville" value={[form.ville, form.region].filter(Boolean).join(", ") || "—"} />
        <SummaryRow label="Conjoint(e)" value={form.hasSpouse ? (form.spouseName || "Oui") : "Non"} />
        <SummaryRow label="Enfants" value={form.numberOfChildren || "0"} />
        <SummaryRow label="Activité" value={form.activite || form.sousProfil[0] || "—"} />
        {rule && <SummaryRow label="Cotisation" value={`${fmtXOF(rule.daily_contribution)}/jour`} />}
      </div>

      {/* Documents (légers) */}
      <div className="mb-5">
        <p className="mb-2 text-[#1a1a1a]" style={{ fontSize: "0.8125rem", fontWeight: 700 }}>Documents à fournir <span className="text-[#9a9489] font-normal">(optionnel)</span></p>
        <div className="space-y-2">
          {DOCUMENTS_LIST.map((d) => <CbRow key={d} checked={form.documents.includes(d)} onChange={() => toggleDoc(d)} label={d} />)}
        </div>
        <p className="mt-2 text-[#7a7468] flex items-center gap-1.5" style={{ fontSize: "0.75rem" }}>
          <Upload className="w-3.5 h-3.5" /> Vous pourrez transmettre ces documents via votre Espace assuré ou en agence.
        </p>
      </div>

      {/* Code parrain */}
      <div className="mb-5">
        <Field label="Code parrain (optionnel)">
          <input className={inp()} value={form.referralCode} onChange={(e) => update("referralCode", e.target.value.toUpperCase())} placeholder="Ex. AICH-XK29" style={{ letterSpacing: "0.08em", fontFamily: "ui-monospace, monospace" }} />
        </Field>
      </div>

      {/* Consentements */}
      <div className="space-y-2">
        <CbRow checked={form.consentCGU} onChange={() => update("consentCGU", !form.consentCGU)} label={<>J'accepte les <Link to="/conditions-generales" className="underline" style={{ color: accent }}>conditions générales d'utilisation</Link>.</>} />
        <CbRow checked={form.consentConfid} onChange={() => update("consentConfid", !form.consentConfid)} label={<>J'accepte la <Link to="/confidentialite" className="underline" style={{ color: accent }}>politique de confidentialité</Link>.</>} />
        <CbRow checked={form.consentTraitement} onChange={() => update("consentTraitement", !form.consentTraitement)} label="J'autorise IPPOO ASSURANCE à traiter mes données dans le cadre de ses services d'assurance." />
      </div>

      {submitError && (
        <div className="mt-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700" style={{ fontSize: "0.85rem" }}>{submitError}</div>
      )}
      <p className="mt-5 text-[#5a544c]" style={{ fontSize: "0.75rem", lineHeight: 1.6 }}>
        La validation de ce formulaire vaut consentement éclairé conformément à la loi béninoise n° 2017-20 portant Code du Numérique.
      </p>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[#7a7468]" style={{ fontSize: "0.6875rem", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>{label}</p>
      <p className="mt-0.5 text-[#1a1a1a]" style={{ fontSize: "0.875rem", fontWeight: 700 }}>{value}</p>
    </div>
  );
}

function SuccessScreen({ accent }: { accent: string }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-[#FFF8F2]">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full text-center bg-white rounded-3xl p-8 sm:p-10 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.2)]"
      >
        <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center" style={{ background: `${accent}15` }}>
          <Check className="w-8 h-8" style={{ color: accent }} />
        </div>
        <h2 className="mt-5" style={{ fontSize: "1.6rem", fontWeight: 900, letterSpacing: "-0.01em" }}>Bienvenue chez IPPOO !</h2>
        <p className="mt-3 text-[#5a544c]" style={{ fontSize: "0.9375rem", lineHeight: 1.6 }}>
          Votre dossier numérique a été créé. Votre conseiller IPPOO prend contact avec vous sous 48 h pour finaliser votre couverture.
        </p>
        <div className="mt-7 flex flex-col gap-2">
          <Link to="/espace-client" className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl text-white"
            style={{ background: `linear-gradient(90deg,${accent},${accent}cc)`, fontSize: "0.875rem", fontWeight: 800 }}
          >
            Accéder à mon Espace assuré <ArrowRight className="w-4 h-4" />
          </Link>
          <Link to="/" className="inline-flex items-center justify-center px-5 py-3 rounded-2xl border-2 border-black/10 hover:border-black/30 transition-colors"
            style={{ fontSize: "0.875rem", fontWeight: 700 }}
          >
            Retour à l'accueil
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
