import { z } from "npm:zod@3.23.8";

// Sous-objet profil collecté à l'inscription. Tous les champs sont optionnels :
// le wizard peut être interrompu sans bloquer la création du compte. La
// validation stricte (`.strict()`) refuse les champs inconnus pour éviter les
// fuites silencieuses comme avant.
const SignupProfileSchema = z
  .object({
    // ── Profil type ──────────────────────────────────────────────────────────
    type: z.enum(["particulier", "informel", "salarie"]).optional(),
    sousProfil: z.array(z.string().max(80)).max(20).optional(),
    // ── Identité personnelle ─────────────────────────────────────────────────
    firstName: z.string().max(80).optional(),
    lastName: z.string().max(80).optional(),
    birthDate: z.string().max(40).optional(),
    birthPlace: z.string().max(120).optional(),
    gender: z.string().max(20).optional(),
    nationality: z.string().max(60).optional(),
    maritalStatus: z.string().max(40).optional(),   // célibataire/marié/veuf/divorcé/union libre
    idType: z.string().max(40).optional(),           // CIN / Passeport / Permis / Autre
    idNumber: z.string().max(60).optional(),
    // ── Contact & adresse ────────────────────────────────────────────────────
    address: z.string().max(240).optional(),
    country: z.string().max(8).optional(),
    countryDial: z.string().max(8).optional(),
    region: z.string().max(80).optional(),
    city: z.string().max(80).optional(),
    quartier: z.string().max(120).optional(),
    additionalAddress: z.string().max(240).optional(),
    preferredContact: z.string().max(40).optional(), // téléphone/WhatsApp/email
    // ── Situation familiale ──────────────────────────────────────────────────
    hasSpouse: z.boolean().optional(),
    spouseName: z.string().max(120).optional(),
    numberOfChildren: z.number().int().min(0).max(20).optional(),
    dependents: z.string().max(500).optional(),
    // ── Profil professionnel ─────────────────────────────────────────────────
    activite: z.string().max(160).optional(),
    secteur: z.string().max(160).optional(),
    entreprise: z.string().max(160).optional(),
    statutPro: z.string().max(80).optional(),
    profession: z.string().max(120).optional(),
    mainActivity: z.string().max(160).optional(),
    secondaryActivity: z.string().max(160).optional(),
    // ── Profil économique ────────────────────────────────────────────────────
    incomeLevel: z.string().max(80).optional(),      // tranche déclarée libre
    incomeFrequency: z.string().max(40).optional(),  // journalier/hebdomadaire/mensuel
    incomeSource: z.string().max(120).optional(),    // commerce/salaire/agriculture/…
    secondaryIncomeSource: z.string().max(120).optional(),
    // ── Grille salariale sélectionnée ────────────────────────────────────────
    salary_range_id: z.string().max(60).optional(),
    // ── Couvertures déclarées ────────────────────────────────────────────────
    couverture: z.array(z.string().max(80)).max(20).optional(),
    couvertureAutre: z.string().max(240).optional(),
    formule: z.string().max(40).optional(),
    beneficiaires: z
      .array(
        z
          .object({
            name: z.string().max(120).optional(),
            relation: z.string().max(60).optional(),
            birthDate: z.string().max(40).optional(),
          })
          .strict(),
      )
      .max(20)
      .optional(),
    // ── Documents ────────────────────────────────────────────────────────────
    documents: z.array(z.string().max(80)).max(20).optional(),
    documentAutre: z.string().max(240).optional(),
  })
  .strict();

export const SignupSchema = z.object({
  email: z.string().email("Email invalide"),
  password: z.string().min(8, "Mot de passe trop court (8 caractères min.)"),
  name: z.string().min(2, "Nom requis").max(120),
  phone: z.string().max(40).optional(),
  referralCode: z.string().max(40).optional(),
  // Lien d'invitation conseiller : matricule format IPPOO-A-XXXX
  enrollerMatricule: z.string().max(40).optional(),
  profile: SignupProfileSchema.optional(),
});

const nullableStr = (max: number) => z.string().max(max).nullable().optional();
export const ProfileUpdateSchema = z
  .object({
    name: z.string().min(2).max(120).optional(),
    phone: z.string().max(40).optional(),
    email: z.string().email().optional(),
    firstName: nullableStr(80),
    lastName: nullableStr(80),
    gender: nullableStr(20),
    birthDate: nullableStr(40),
    birthPlace: nullableStr(120),
    profession: nullableStr(120),
    companyName: nullableStr(160),
    ifu: nullableStr(40),
    idType: nullableStr(40),
    idNumber: nullableStr(60),
    country: nullableStr(60),
    countryDial: nullableStr(8),
    department: nullableStr(80),
    city: nullableStr(80),
    quartier: nullableStr(120),
    // Rich signup fields — éditables après inscription pour permettre la mise
    // à jour de l'identité métier (changement d'activité, sous-profil, etc.).
    type: z.enum(["particulier", "informel", "salarie"]).nullable().optional(),
    sousProfil: z.array(z.string().max(80)).max(20).nullable().optional(),
    nationality: nullableStr(60),
    address: nullableStr(240),
    activite: nullableStr(160),
    secteur: nullableStr(160),
    entreprise: nullableStr(160),
    statutPro: nullableStr(80),
    couverture: z.array(z.string().max(80)).max(20).nullable().optional(),
    couvertureAutre: nullableStr(240),
    formule: nullableStr(40),
    documents: z.array(z.string().max(80)).max(20).nullable().optional(),
    documentAutre: nullableStr(240),
  })
  .strict();

export const ClaimCreateSchema = z.object({
  contractId: z.string().max(80).optional(),
  type: z.string().min(2).max(80),
  description: z.string().min(5).max(4000),
  amount: z.number().nonnegative().max(50_000_000).optional(),
  beneficiaryId: z.string().max(80).optional(),
});

export const PaymentLegacySchema = z.object({
  contractId: z.string().max(80).optional(),
  amount: z.number().positive().max(5_000_000),
  method: z.string().max(40).optional(),
});

export const PaymentInitiateSchema = z.object({
  contractId: z.string().max(80).optional(),
  amount: z.number().positive().max(5_000_000),
  phone: z.string().max(40).optional(),
  purpose: z.enum(["cotisation", "renewal", "card_activation", "monthly_premium"]).optional(),
  paymentId: z.string().max(80).optional(),
});

export const BeneficiaryCreateSchema = z.object({
  name: z.string().min(1).max(120),
  firstName: z.string().max(80).optional(),
  relation: z.string().min(2).max(40),
  sex: z.enum(["M", "F"]).optional(),
  birthDate: z.string().max(40).optional(),
  beneficiary_type: z.enum(["base", "supplementaire"]).optional(),
  health_category: z.enum(["Enfant", "Adulte", "Senior"]).optional(),
});

export const MessageCreateSchema = z.object({
  content: z.string().min(1, "Message vide").max(4000),
  replyToId: z.string().max(80).optional(),
});

export const MessageEditSchema = z.object({
  content: z.string().min(1, "Message vide").max(4000),
});

export const SubscribeSchema = z.object({
  product: z.string().min(2).max(120),
  premium: z.number().positive().max(5_000_000).optional(),
  frequency: z.string().max(20).optional(),
});

export const SettingsUpdateSchema = z
  .object({
    lang: z.enum(["fr", "en", "fon"]).optional(),
    notifySms: z.boolean().optional(),
    notifyEmail: z.boolean().optional(),
  })
  .strict();

export const ChangePasswordSchema = z.object({
  newPassword: z.string().min(8, "Mot de passe trop court (8 caractères min.)"),
});

export const RenewContractSchema = z.object({
  method: z.string().max(40).optional(),
});

// Helper: parses a JSON body against a schema and returns either the parsed
// value or a tuple [errorMessage, 400] that the route can return directly.
export async function parseBody<S extends z.ZodTypeAny>(
  c: { req: { json: () => Promise<unknown> } },
  schema: S,
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; status: 400; message: string }> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return { ok: false, status: 400, message: "JSON invalide" };
  }
  const r = schema.safeParse(raw);
  if (!r.success) {
    const first = r.error.issues[0];
    const path = first.path.length ? first.path.join(".") : "body";
    return { ok: false, status: 400, message: `${path}: ${first.message}` };
  }
  return { ok: true, data: r.data };
}
