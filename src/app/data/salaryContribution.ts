// =============================================================================
// IPPOO — Source unique de vérité pour la grille salariale et les cotisations.
//
// RÈGLE ABSOLUE : Aucun autre fichier du projet ne doit définir des montants
// de cotisation ou des tranches salariales. Tout calcul passe par ce module.
// =============================================================================

export interface SalaryRule {
  id: string;           // ex. "SR_020_039"
  label: string;        // ex. "20 000 – 39 000 FCFA"
  tranche_min: number;  // FCFA
  tranche_max: number;  // null = illimité (300 000+)
  reference_salary: number;      // salaire de référence (mi-tranche arrondi)
  employee_rate: number;         // 3.6 %
  employer_rate: number;         // 15.4 %
  base_contribution: number;     // cotisation de référence (FCFA/jour)
  fixed_complement: number;      // 0 ou 250 FCFA/jour
  daily_contribution: number;    // = base + complement (FCFA/jour)
  cycle_days: number;            // toujours 31
  cycle_amount: number;          // = daily_contribution × 31
}

export interface HealthAddonRule {
  type: "enfant" | "adulte" | "senior";
  label: string;
  daily_rate: number;
  cycle_days: 31;
  cycle_amount: number;
}

export interface CardTier {
  id: string;
  name: string;
  min_price: number;   // FCFA — prix minimum (peut être au-delà pour cards "à partir de")
  description: string;
}

// ---------------------------------------------------------------------------
// 1. GRILLE SALARIALE — 15 tranches (§7 du document de référence)
// ---------------------------------------------------------------------------
export const SALARY_RULES: SalaryRule[] = [
  { id: "SR_020_039", label: "20 000 – 39 000 FCFA",  tranche_min: 20000,  tranche_max: 39999,  reference_salary: 29500,  employee_rate: 3.6, employer_rate: 15.4, base_contribution: 250,  fixed_complement: 0,   daily_contribution: 250,  cycle_days: 31, cycle_amount: 7750  },
  { id: "SR_040_059", label: "40 000 – 59 000 FCFA",  tranche_min: 40000,  tranche_max: 59999,  reference_salary: 49500,  employee_rate: 3.6, employer_rate: 15.4, base_contribution: 450,  fixed_complement: 0,   daily_contribution: 450,  cycle_days: 31, cycle_amount: 13950 },
  { id: "SR_060_079", label: "60 000 – 79 000 FCFA",  tranche_min: 60000,  tranche_max: 79999,  reference_salary: 69500,  employee_rate: 3.6, employer_rate: 15.4, base_contribution: 550,  fixed_complement: 0,   daily_contribution: 550,  cycle_days: 31, cycle_amount: 17050 },
  { id: "SR_080_099", label: "80 000 – 99 000 FCFA",  tranche_min: 80000,  tranche_max: 99999,  reference_salary: 89500,  employee_rate: 3.6, employer_rate: 15.4, base_contribution: 600,  fixed_complement: 0,   daily_contribution: 600,  cycle_days: 31, cycle_amount: 18600 },
  { id: "SR_100_119", label: "100 000 – 119 000 FCFA",tranche_min: 100000, tranche_max: 119999, reference_salary: 109500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 700,  fixed_complement: 250, daily_contribution: 950,  cycle_days: 31, cycle_amount: 29450 },
  { id: "SR_120_139", label: "120 000 – 139 000 FCFA",tranche_min: 120000, tranche_max: 139999, reference_salary: 129500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 800,  fixed_complement: 250, daily_contribution: 1050, cycle_days: 31, cycle_amount: 32550 },
  { id: "SR_140_159", label: "140 000 – 159 000 FCFA",tranche_min: 140000, tranche_max: 159999, reference_salary: 149500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 950,  fixed_complement: 250, daily_contribution: 1200, cycle_days: 31, cycle_amount: 37200 },
  { id: "SR_160_179", label: "160 000 – 179 000 FCFA",tranche_min: 160000, tranche_max: 179999, reference_salary: 169500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1050, fixed_complement: 250, daily_contribution: 1300, cycle_days: 31, cycle_amount: 40300 },
  { id: "SR_180_199", label: "180 000 – 199 000 FCFA",tranche_min: 180000, tranche_max: 199999, reference_salary: 189500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1200, fixed_complement: 250, daily_contribution: 1450, cycle_days: 31, cycle_amount: 44950 },
  { id: "SR_200_219", label: "200 000 – 219 000 FCFA",tranche_min: 200000, tranche_max: 219999, reference_salary: 209500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1300, fixed_complement: 250, daily_contribution: 1550, cycle_days: 31, cycle_amount: 48050 },
  { id: "SR_220_239", label: "220 000 – 239 000 FCFA",tranche_min: 220000, tranche_max: 239999, reference_salary: 229500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1450, fixed_complement: 250, daily_contribution: 1700, cycle_days: 31, cycle_amount: 52700 },
  { id: "SR_240_259", label: "240 000 – 259 000 FCFA",tranche_min: 240000, tranche_max: 259999, reference_salary: 249500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1650, fixed_complement: 250, daily_contribution: 1900, cycle_days: 31, cycle_amount: 58900 },
  { id: "SR_260_279", label: "260 000 – 279 000 FCFA",tranche_min: 260000, tranche_max: 279999, reference_salary: 269500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1750, fixed_complement: 250, daily_contribution: 2000, cycle_days: 31, cycle_amount: 62000 },
  { id: "SR_280_299", label: "280 000 – 299 000 FCFA",tranche_min: 280000, tranche_max: 299999, reference_salary: 289500, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 1850, fixed_complement: 250, daily_contribution: 2100, cycle_days: 31, cycle_amount: 65100 },
  { id: "SR_300_PLUS", label: "300 000 FCFA et plus",  tranche_min: 300000, tranche_max: Infinity,reference_salary: 300000, employee_rate: 3.6, employer_rate: 15.4, base_contribution: 2000, fixed_complement: 250, daily_contribution: 2250, cycle_days: 31, cycle_amount: 69750 },
];

// ---------------------------------------------------------------------------
// 2. COMPLÉMENTS SANITAIRES (§16)
// ---------------------------------------------------------------------------
export const HEALTH_ADDONS: HealthAddonRule[] = [
  { type: "enfant",  label: "Enfant",  daily_rate: 350, cycle_days: 31, cycle_amount: 10850 },
  { type: "adulte",  label: "Adulte",  daily_rate: 550, cycle_days: 31, cycle_amount: 17050 },
  { type: "senior",  label: "Senior",  daily_rate: 750, cycle_days: 31, cycle_amount: 23250 },
];

// ---------------------------------------------------------------------------
// 3. CARTES IPPOO (§13)
// ---------------------------------------------------------------------------
export const CARD_TIERS: CardTier[] = [
  { id: "FIRST",  name: "FIRST CARD",  min_price: 1500,  description: "Carte d'accès essentiel" },
  { id: "JUMP",   name: "JUMP CARD",   min_price: 3000,  description: "Carte accès étendu" },
  { id: "DREAM",  name: "DREAM CARD",  min_price: 5000,  description: "Carte premium" },
  { id: "BIZZ",   name: "BIZZ CARD",   min_price: 7500,  description: "Carte business" },
  { id: "WIN",    name: "WIN CARD",    min_price: 10000, description: "Carte excellence" },
];

// ---------------------------------------------------------------------------
// 4. HELPERS DE CALCUL — Utilisés côté frontend uniquement pour affichage.
//    Le backend RECALCULE toujours de son côté (security §28).
// ---------------------------------------------------------------------------

export function getRuleById(id: string): SalaryRule | undefined {
  return SALARY_RULES.find((r) => r.id === id);
}

export function getAddonByType(type: string): HealthAddonRule | undefined {
  return HEALTH_ADDONS.find((a) => a.type === type);
}

/** Calcule le total quotidien + mensuel avec N compléments. */
export function computeTotal(
  rule: SalaryRule,
  addons: { type: string; count: number }[] = [],
): { daily: number; cycleAmount: number } {
  let daily = rule.daily_contribution;
  for (const a of addons) {
    const addon = getAddonByType(a.type);
    if (addon) daily += addon.daily_rate * a.count;
  }
  return { daily, cycleAmount: daily * 31 };
}

/** Formate un montant en FCFA avec séparateur de milliers. */
export function fmtXOF(n: number): string {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n) + " FCFA";
}

// ---------------------------------------------------------------------------
// 5. VALIDATION DES COHÉRENCES (§23) — utilisé côté serveur ET côté client.
// ---------------------------------------------------------------------------
export function validateRule(r: {
  base_contribution: number;
  fixed_complement: number;
  daily_contribution: number;
  cycle_days: number;
  cycle_amount: number;
}): string[] {
  const errors: string[] = [];
  const expectedDaily = r.base_contribution + r.fixed_complement;
  if (r.daily_contribution !== expectedDaily) {
    errors.push(`daily_contribution attendu ${expectedDaily}, reçu ${r.daily_contribution}`);
  }
  const expectedCycle = r.daily_contribution * r.cycle_days;
  if (r.cycle_amount !== expectedCycle) {
    errors.push(`cycle_amount attendu ${expectedCycle}, reçu ${r.cycle_amount}`);
  }
  return errors;
}

// Validation intégrée : garantir que la grille statique est cohérente.
if (typeof window === "undefined") {
  for (const r of SALARY_RULES) {
    const errs = validateRule(r);
    if (errs.length) console.error("[salaryContribution] Incohérence :", r.id, errs);
  }
}
