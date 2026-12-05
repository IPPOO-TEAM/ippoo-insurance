-- =====================================================================
-- IPPOO ASSURANCE — Setup complet Supabase cloud
-- Projet : fjxflzkqgyriebzegyyn.supabase.co
--
-- INSTRUCTIONS :
-- 1. Ouvre https://supabase.com/dashboard/project/fjxflzkqgyriebzegyyn/sql/new
-- 2. Colle CE fichier entier dans l'éditeur SQL
-- 3. Clique sur "Run" (ou F5)
-- Ce script est IDEMPOTENT — ré-exécutable sans casser les données.
-- =====================================================================

-- ─── EXTENSIONS ──────────────────────────────────────────────────────
create extension if not exists "pgcrypto";

-- ─── HELPER updated_at ───────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql security definer as $$
begin new.updated_at = now(); return new; end;$$;

-- =====================================================================
-- 1. KV STORE (compatibilité Figma Make)
-- =====================================================================
create table if not exists public.kv_store_752d1a39 (
  key   text not null primary key,
  value jsonb not null
);
alter table public.kv_store_752d1a39 enable row level security;
alter table public.kv_store_752d1a39 force row level security;

-- =====================================================================
-- 2. GRILLE SALARIALE
-- =====================================================================
create table if not exists public.salary_contribution_rules (
  id                  text         primary key,
  label               text         not null,
  tranche_min         integer      not null,
  tranche_max         integer,
  reference_salary    integer      not null,
  employee_rate       numeric(5,2) not null default 3.6,
  employer_rate       numeric(5,2) not null default 15.4,
  base_contribution   integer      not null,
  fixed_complement    integer      not null default 0,
  daily_contribution  integer      not null,
  cycle_days          integer      not null default 31,
  cycle_amount        integer      not null,
  active              boolean      not null default true,
  effective_from      date         not null default current_date,
  effective_until     date,
  created_at          timestamptz  not null default now(),
  updated_at          timestamptz  not null default now(),
  constraint chk_daily_coherence check (daily_contribution = base_contribution + fixed_complement),
  constraint chk_cycle_coherence check (cycle_amount = daily_contribution * cycle_days)
);
drop trigger if exists salary_rules_updated_at on public.salary_contribution_rules;
create trigger salary_rules_updated_at before update on public.salary_contribution_rules
  for each row execute function public.set_updated_at();
alter table public.salary_contribution_rules enable row level security;
alter table public.salary_contribution_rules force row level security;
drop policy if exists "public_read_salary_rules" on public.salary_contribution_rules;
create policy "public_read_salary_rules" on public.salary_contribution_rules for select using (true);

-- =====================================================================
-- 3. COMPLÉMENTS SANTÉ & CARTES
-- =====================================================================
create table if not exists public.health_addons (
  type          text        primary key,
  label         text        not null,
  daily_rate    integer     not null,
  cycle_days    integer     not null default 31,
  cycle_amount  integer     not null,
  active        boolean     not null default true,
  updated_at    timestamptz not null default now(),
  constraint chk_addon_coherence check (cycle_amount = daily_rate * cycle_days)
);
drop trigger if exists health_addons_updated_at on public.health_addons;
create trigger health_addons_updated_at before update on public.health_addons
  for each row execute function public.set_updated_at();
alter table public.health_addons enable row level security;
alter table public.health_addons force row level security;
drop policy if exists "public_read_health_addons" on public.health_addons;
create policy "public_read_health_addons" on public.health_addons for select using (true);

create table if not exists public.card_tiers (
  id          text    primary key,
  name        text    not null,
  min_price   integer not null,
  description text    not null default '',
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);
drop trigger if exists card_tiers_updated_at on public.card_tiers;
create trigger card_tiers_updated_at before update on public.card_tiers
  for each row execute function public.set_updated_at();
alter table public.card_tiers enable row level security;
alter table public.card_tiers force row level security;
drop policy if exists "public_read_card_tiers" on public.card_tiers;
create policy "public_read_card_tiers" on public.card_tiers for select using (true);

-- =====================================================================
-- 4. PROFILS & PRÉFÉRENCES
-- =====================================================================
create table if not exists public.profiles (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  name              text,
  email             text,
  phone             text,
  member_number     text unique,
  ville             text,
  profile_type      text,
  secteur           text,
  flux              text,
  suspended         boolean not null default false,
  card_active       boolean not null default false,
  card_issued_at    timestamptz,
  card_tier_id      text references public.card_tiers(id),
  enrolled_by       text,
  enrolled_at       timestamptz,
  enrolled_source   text,
  referral_code     text,
  salary_range_id   text references public.salary_contribution_rules(id),
  daily_contribution integer,
  cycle_amount      integer,
  extra             jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
alter table public.profiles enable row level security;
drop policy if exists "owner_select" on public.profiles;
create policy "owner_select" on public.profiles for select to authenticated using (auth.uid() = user_id);

create table if not exists public.user_settings (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  prefs      jsonb not null default '{}'::jsonb,
  locale     text,
  theme      text,
  updated_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
drop policy if exists "owner_select" on public.user_settings;
create policy "owner_select" on public.user_settings for select to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 5. CONTRATS / SINISTRES / PAIEMENTS
-- =====================================================================
create table if not exists public.contracts (
  id                  text primary key,
  user_id             uuid not null references auth.users(id) on delete cascade,
  product             text not null,
  status              text not null default 'active',
  start_date          timestamptz,
  end_date            timestamptz,
  premium             numeric not null default 0,
  currency            text not null default 'XOF',
  frequency           text not null default 'mensuel',
  auto_debit          boolean not null default true,
  next_billing_date   timestamptz,
  last_paid_at        timestamptz,
  suspended_at        timestamptz,
  salary_range_id     text,
  daily_contribution  integer,
  cycle_days          integer default 31,
  base_contribution   integer,
  fixed_complement    integer,
  tariff_snapshot     jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists idx_contracts_user on public.contracts(user_id);
drop trigger if exists trg_contracts_updated on public.contracts;
create trigger trg_contracts_updated before update on public.contracts
  for each row execute function public.set_updated_at();
alter table public.contracts enable row level security;
drop policy if exists "owner_select" on public.contracts;
create policy "owner_select" on public.contracts for select to authenticated using (auth.uid() = user_id);

create table if not exists public.claims (
  id              text primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  contract_id     text references public.contracts(id) on delete set null,
  type            text not null,
  description     text,
  amount          numeric not null default 0,
  status          text not null default 'en_cours',
  assigned_to     text,
  assigned_at     timestamptz,
  assigned_by     text,
  beneficiary_id  text,
  beneficiary     jsonb,
  admin_note      text,
  decided_at      timestamptz,
  decided_by      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists idx_claims_user on public.claims(user_id);
create index if not exists idx_claims_status on public.claims(status);
drop trigger if exists trg_claims_updated on public.claims;
create trigger trg_claims_updated before update on public.claims
  for each row execute function public.set_updated_at();
alter table public.claims enable row level security;
drop policy if exists "owner_select" on public.claims;
create policy "owner_select" on public.claims for select to authenticated using (auth.uid() = user_id);

create table if not exists public.payments (
  id              text primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  contract_id     text references public.contracts(id) on delete set null,
  amount          numeric not null default 0,
  currency        text not null default 'XOF',
  method          text,
  status          text not null default 'en_attente',
  purpose         text,
  label           text,
  confirmed_at    timestamptz,
  refunded_at     timestamptz,
  refund_reason   text,
  refunded_by     text,
  created_at      timestamptz not null default now()
);
create index if not exists idx_payments_user on public.payments(user_id);
alter table public.payments enable row level security;
drop policy if exists "owner_select" on public.payments;
create policy "owner_select" on public.payments for select to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 6. BÉNÉFICIAIRES / DOCUMENTS / KYC
-- =====================================================================
create table if not exists public.beneficiaries (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  first_name  text,
  sex         text,
  relation    text,
  birth_date  text,
  beneficiary_type text default 'base',
  health_category  text,
  activated_at     timestamptz,
  expires_at       timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_benef_user on public.beneficiaries(user_id);
alter table public.beneficiaries enable row level security;
drop policy if exists "owner_select" on public.beneficiaries;
create policy "owner_select" on public.beneficiaries for select to authenticated using (auth.uid() = user_id);

create table if not exists public.documents (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  type        text,
  category    text,
  size        integer,
  path        text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_documents_user on public.documents(user_id);
alter table public.documents enable row level security;
drop policy if exists "owner_select" on public.documents;
create policy "owner_select" on public.documents for select to authenticated using (auth.uid() = user_id);

create table if not exists public.kyc_documents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  path        text not null,
  name        text,
  size        integer,
  status      text not null default 'pending',
  decided_by  text,
  decided_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists idx_kyc_user on public.kyc_documents(user_id);
alter table public.kyc_documents enable row level security;
drop policy if exists "owner_select" on public.kyc_documents;
create policy "owner_select" on public.kyc_documents for select to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 7. NOTIFICATIONS / MESSAGES / PUSH
-- =====================================================================
create table if not exists public.notifications (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  body        text,
  type        text not null default 'info',
  read        boolean not null default false,
  to_url      text,
  tag         text,
  created_at  timestamptz not null default now()
);
create index if not exists idx_notif_user on public.notifications(user_id, read);
alter table public.notifications enable row level security;
drop policy if exists "owner_select" on public.notifications;
create policy "owner_select" on public.notifications for select to authenticated using (auth.uid() = user_id);

create table if not exists public.messages (
  id           text primary key,
  user_id      uuid not null references auth.users(id) on delete cascade,
  from_role    text not null,
  author       text,
  body         text,
  attachment   jsonb,
  reply_to_id  text,
  read         boolean not null default false,
  edited_at    timestamptz,
  deleted_at   timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists idx_messages_user on public.messages(user_id, created_at);
alter table public.messages enable row level security;
drop policy if exists "owner_select" on public.messages;
create policy "owner_select" on public.messages for select to authenticated using (auth.uid() = user_id);

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  endpoint    text not null unique,
  keys        jsonb,
  created_at  timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "owner_select" on public.push_subscriptions;
create policy "owner_select" on public.push_subscriptions for select to authenticated using (auth.uid() = user_id);

-- =====================================================================
-- 8. CONFIG PUBLIQUE
-- =====================================================================
create table if not exists public.pricing (
  product_id     text primary key,
  premium        numeric,
  frequency      text,
  delai_carence  text,
  formules       jsonb not null default '[]'::jsonb,
  garanties      jsonb not null default '[]'::jsonb,
  updated_at     timestamptz not null default now()
);
alter table public.pricing enable row level security;
drop policy if exists "public_select" on public.pricing;
create policy "public_select" on public.pricing for select to anon, authenticated using (true);

create table if not exists public.promos (
  id           text primary key,
  image        text not null,
  alt          text, to_url text, title text, description text, cta_label text,
  theme        text not null default 'dark',
  active       boolean not null default true,
  position     integer not null default 0,
  updated_at   timestamptz not null default now()
);
alter table public.promos enable row level security;
drop policy if exists "public_select" on public.promos;
create policy "public_select" on public.promos for select to anon, authenticated using (true);

create table if not exists public.partners (
  id       text primary key,
  name     text not null, type text, city text, address text, phone text,
  lat      double precision, lng double precision,
  active   boolean not null default true,
  position integer not null default 0,
  extra    jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.partners enable row level security;
drop policy if exists "public_select" on public.partners;
create policy "public_select" on public.partners for select to anon, authenticated using (true);

create table if not exists public.site_config (
  id         integer primary key default 1,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint site_config_singleton check (id = 1)
);
alter table public.site_config enable row level security;
drop policy if exists "public_select" on public.site_config;
create policy "public_select" on public.site_config for select to anon, authenticated using (true);

-- =====================================================================
-- 9. AGENTS & AUDIT
-- =====================================================================
create table if not exists public.agents (
  matricule     text primary key,
  auth_user_id  uuid references auth.users(id) on delete set null,
  name text, email text, phone text,
  role          text not null default 'conseiller',
  status        text not null default 'actif',
  profile       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.agents enable row level security;

create table if not exists public.audit_log (
  id         bigserial primary key,
  actor      text, action text not null,
  meta       jsonb not null default '{}'::jsonb,
  prev_hash  text, hash text,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on public.audit_log(created_at desc);
alter table public.audit_log enable row level security;

create table if not exists public.admin_sessions (
  jti        text primary key,
  username   text, role text, expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.admin_sessions enable row level security;

-- =====================================================================
-- 10. HEALTH ADDON SUBSCRIPTIONS
-- =====================================================================
create table if not exists public.health_addon_subscriptions (
  id               text        primary key default gen_random_uuid()::text,
  user_id          uuid        not null references auth.users(id) on delete cascade,
  beneficiary_id   text,
  addon_type       text        not null references public.health_addons(type),
  daily_rate       integer     not null,
  cycle_days       integer     not null default 31,
  cycle_amount     integer     not null,
  status           text        not null default 'active',
  start_date       timestamptz not null default now(),
  expiration_date  timestamptz,
  tariff_snapshot  jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
drop trigger if exists health_addon_sub_updated_at on public.health_addon_subscriptions;
create trigger health_addon_sub_updated_at before update on public.health_addon_subscriptions
  for each row execute function public.set_updated_at();
alter table public.health_addon_subscriptions enable row level security;
drop policy if exists "user_select_own_addons" on public.health_addon_subscriptions;
create policy "user_select_own_addons" on public.health_addon_subscriptions for select using (auth.uid() = user_id);

-- =====================================================================
-- 11. REALTIME
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'notifications','messages','claims','contracts','payments',
    'beneficiaries','pricing','promos','partners','site_config',
    'salary_contribution_rules','health_addons','health_addon_subscriptions'
  ] loop
    execute format('alter table public.%I replica identity full;', t);
    begin
      execute format('alter publication supabase_realtime add table public.%I;', t);
    exception when duplicate_object then null;
    end;
  end loop;
end$$;

-- =====================================================================
-- 12. SEED : Grille salariale (15 tranches)
-- =====================================================================
insert into public.salary_contribution_rules
  (id, label, tranche_min, tranche_max, reference_salary, base_contribution, fixed_complement, daily_contribution, cycle_amount)
values
  ('SR_020_039', '20 000 – 39 000 FCFA',   20000,  39999,  29500,  250,  0,   250,  7750),
  ('SR_040_059', '40 000 – 59 000 FCFA',   40000,  59999,  49500,  450,  0,   450,  13950),
  ('SR_060_079', '60 000 – 79 000 FCFA',   60000,  79999,  69500,  550,  0,   550,  17050),
  ('SR_080_099', '80 000 – 99 000 FCFA',   80000,  99999,  89500,  600,  0,   600,  18600),
  ('SR_100_119', '100 000 – 119 000 FCFA', 100000, 119999, 109500, 700,  250, 950,  29450),
  ('SR_120_139', '120 000 – 139 000 FCFA', 120000, 139999, 129500, 800,  250, 1050, 32550),
  ('SR_140_159', '140 000 – 159 000 FCFA', 140000, 159999, 149500, 950,  250, 1200, 37200),
  ('SR_160_179', '160 000 – 179 000 FCFA', 160000, 179999, 169500, 1050, 250, 1300, 40300),
  ('SR_180_199', '180 000 – 199 000 FCFA', 180000, 199999, 189500, 1200, 250, 1450, 44950),
  ('SR_200_219', '200 000 – 219 000 FCFA', 200000, 219999, 209500, 1300, 250, 1550, 48050),
  ('SR_220_239', '220 000 – 239 000 FCFA', 220000, 239999, 229500, 1450, 250, 1700, 52700),
  ('SR_240_259', '240 000 – 259 000 FCFA', 240000, 259999, 249500, 1650, 250, 1900, 58900),
  ('SR_260_279', '260 000 – 279 000 FCFA', 260000, 279999, 269500, 1750, 250, 2000, 62000),
  ('SR_280_299', '280 000 – 299 000 FCFA', 280000, 299999, 289500, 1850, 250, 2100, 65100),
  ('SR_300_PLUS', '300 000 FCFA et plus',  300000, null,   300000, 2000, 250, 2250, 69750)
on conflict (id) do nothing;

-- SEED : Compléments sanitaires
insert into public.health_addons (type, label, daily_rate, cycle_amount)
values
  ('enfant', 'Enfant',  350, 10850),
  ('adulte', 'Adulte',  550, 17050),
  ('senior', 'Senior',  750, 23250)
on conflict (type) do nothing;

-- SEED : Cartes IPPOO
insert into public.card_tiers (id, name, min_price, description)
values
  ('FIRST', 'FIRST CARD',  1500,  'Carte d''accès essentiel'),
  ('JUMP',  'JUMP CARD',   3000,  'Carte accès étendu'),
  ('DREAM', 'DREAM CARD',  5000,  'Carte premium'),
  ('BIZZ',  'BIZZ CARD',   7500,  'Carte business'),
  ('WIN',   'WIN CARD',    10000, 'Carte excellence')
on conflict (id) do nothing;

-- =====================================================================
-- FIN — Setup complet terminé.
-- =====================================================================
select 'IPPOO Assurance — Setup Supabase cloud OK' as status;

-- =====================================================================
-- SECTION 6 (0006) : Realtime + données tables pricing/promos/site_config
-- =====================================================================

-- Realtime sur toutes les tables pertinentes
do $$
declare t text;
begin
  foreach t in array array[
    'notifications','messages','claims','contracts','payments',
    'pricing','promos','partners','site_config',
    'salary_contribution_rules','health_addons','card_tiers'
  ] loop
    execute format('alter table public.%I replica identity full;', t);
    begin
      execute format(
        'alter publication supabase_realtime add table public.%I;', t);
    exception when duplicate_object then null;
    end;
  end loop;
end$$;

-- Seed pricing
insert into public.pricing (product_id, premium, frequency, formules, garanties, extra) values
  ('sante',          15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Consultations & médicaments","Hospitalisation courante","Suivi prévention & bien-être"]'::jsonb, '{"name":"Micro-Assurance Santé et Maladie","color":"#FF3B57","soft":"#FFDDE2","category":"assurance","icon":"Heart","desc":"Consultations, médicaments essentiels, hospitalisation et accompagnement préventif au quotidien."}'::jsonb),
  ('marchandises',   15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Vol sur le lieu de vente","Incendie & inondation","Reprise rapide d''activité"]'::jsonb, '{"name":"Micro-Assurance Marchandises","color":"#FF7A00","soft":"#FFE8D1","category":"assurance","icon":"Package","desc":"Vol, incendie, inondations saisonnières et détérioration naturelle de votre stock."}'::jsonb),
  ('equipement',     15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Vol & casse accidentelle","Usure prématurée","Réparation ou remplacement"]'::jsonb, '{"name":"Micro-Assurance Équipement et Outillage","color":"#2A6BFF","soft":"#DDE7FF","category":"assurance","icon":"Wrench","desc":"Protégez vos outils contre le vol, la casse accidentelle et l''usure liée à un usage intensif."}'::jsonb),
  ('transport',      15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Accident & collision","Vol & vandalisme","Assistance dépannage 24/7"]'::jsonb, '{"name":"Micro-Assurance Automobile","color":"#2A6BFF","soft":"#DDE7FF","category":"assurance","icon":"Truck","desc":"Voitures particulières et utilitaires : accidents, vol, pannes mécaniques et assistance routière."}'::jsonb),
  ('maternite',      15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Consultations prénatales","Accouchement en centre partenaire","Kit bébé inclus"]'::jsonb, '{"name":"Micro-Assurance Maternité","color":"#FF3B57","soft":"#FFDDE2","category":"assurance","icon":"Baby","desc":"Suivi prénatal, accouchement sécurisé et accompagnement post-partum, kit bébé inclus."}'::jsonb),
  ('education',      15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Fournitures scolaires","Uniformes","Frais d''inscription"]'::jsonb, '{"name":"Micro-Assurance Éducation","color":"#FF7A00","soft":"#FFE8D1","category":"assurance","icon":"GraduationCap","desc":"Fournitures, uniformes et frais d''inscription pour sécuriser la scolarité de vos enfants."}'::jsonb),
  ('retraite',       15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Épargne longue durée","Capital évolutif","Rente régulière"]'::jsonb, '{"name":"Micro-Assurance Retraite et Prévoyance","color":"#16B26A","soft":"#DBFBE7","category":"assurance","icon":"Landmark","desc":"Constituez un capital à votre rythme, transformé en revenu régulier au moment de la retraite."}'::jsonb),
  ('sociale',        15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Indemnité funéraire","Invalidité","Responsabilité civile"]'::jsonb, '{"name":"Micro-Assurance Sociale et Responsabilité Civile","color":"#16B26A","soft":"#DBFBE7","category":"assurance","icon":"Shield","desc":"Indemnité funéraire mobilisable rapidement et responsabilité civile pour vos activités."}'::jsonb),
  ('juridique',      15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Conseil avocat partenaire","Médiation locale","Frais juridiques essentiels"]'::jsonb, '{"name":"Micro-Assurance Juridique","color":"#2A6BFF","soft":"#DDE7FF","category":"assistance","icon":"Scale","desc":"Conseil juridique clair, orientation rapide et prise en charge des frais essentiels."}'::jsonb),
  ('comptable',      15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Suivi recettes & dépenses","Conseil fiscal","Assistance déclarations"]'::jsonb, '{"name":"Micro-Assurance Comptable et Fiscale","color":"#FF7A00","soft":"#FFE8D1","category":"assistance","icon":"Calculator","desc":"Suivi recettes/dépenses, conseils personnalisés et appui aux déclarations locales."}'::jsonb),
  ('administrative', 15500, 'mensuel', '[{"id":"base","name":"Base","price":15500}]'::jsonb, '["Dossiers administratifs","Démarches sociales","Accompagnement personnalisé"]'::jsonb, '{"name":"Micro-Assurance Administrative","color":"#16B26A","soft":"#DBFBE7","category":"assistance","icon":"FileText","desc":"Appui pour vos démarches administratives, dossiers sociaux et formalités officielles."}'::jsonb)
on conflict (product_id) do nothing;

-- Seed promos
insert into public.promos (id, image, alt, to_url, title, description, cta_label, theme, active, position) values
  ('promo_bouquet', 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&q=80', 'Bouquet Global IPPOO', '/produits', 'Bouquet Global IPPOO', '11 garanties · à partir de 250 FCFA/jour', 'Découvrir', 'dark', true, 0),
  ('promo_sante',   'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?w=800&q=80', 'Micro-Assurance Santé', '/produits/sante', 'Protégez votre santé', 'Consultations, médicaments et hospitalisation', 'En savoir plus', 'dark', true, 1),
  ('promo_carte',   'https://images.unsplash.com/photo-1559526324-593bc073d938?w=800&q=80', 'Carte IPPOO', '/carte-ippoo', 'La Carte IPPOO', 'Votre accès à tous les avantages IPPOO', 'Obtenir ma carte', 'dark', true, 2)
on conflict (id) do nothing;

-- Seed site_config
insert into public.site_config (id, data) values (
  1,
  '{"hero":{"title":"IPPOO ASSURANCE","subtitle":"La micro-assurance accessible à tous les travailleurs de Côte d''Ivoire","cta":"Souscrire maintenant","cta_url":"/inscription"},"contact":{"phone":"+225 07 07 07 07 07","email":"contact@ippoo.ci","address":"Abidjan, Côte d''Ivoire","whatsapp":"+225 07 07 07 07 07"},"social":{"facebook":"","instagram":"","linkedin":""},"about":{"tagline":"Assurance pour tous, partout en Côte d''Ivoire","mission":"Rendre l''assurance accessible aux travailleurs informels et formels à faibles revenus."}}'::jsonb
) on conflict (id) do update
  set data = excluded.data, updated_at = now()
  where public.site_config.data = '{}'::jsonb;

select 'IPPOO 0006 — Realtime + seed data OK' as status;


-- =====================================================================
-- 0008 — Firebase Cloud Messaging (voir 0008_fcm_push.sql)
-- =====================================================================
-- =====================================================================
-- 0008 — Firebase Cloud Messaging
-- push_subscriptions accueille désormais deux fournisseurs :
--   • 'webpush' : abonnements VAPID historiques (endpoint = URL du push service)
--   • 'fcm'     : tokens Firebase (endpoint = 'fcm:<token>')
-- Idempotent : peut être rejoué sans risque dans le SQL Editor.
-- =====================================================================

alter table public.push_subscriptions
  add column if not exists provider     text not null default 'webpush',
  add column if not exists platform     text,
  add column if not exists last_seen_at timestamptz not null default now();

-- Rétro-remplissage : tout endpoint préfixé 'fcm:' est un token FCM.
update public.push_subscriptions
   set provider = 'fcm'
 where endpoint like 'fcm:%' and provider <> 'fcm';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'push_subscriptions_provider_chk'
  ) then
    alter table public.push_subscriptions
      add constraint push_subscriptions_provider_chk
      check (provider in ('webpush', 'fcm'));
  end if;
end $$;

create index if not exists idx_push_provider  on public.push_subscriptions(provider);
create index if not exists idx_push_last_seen on public.push_subscriptions(last_seen_at desc);

-- RLS déjà activée en 0003 (lecture de ses propres lignes uniquement). Les
-- écritures passent exclusivement par l'Edge Function (service role).

select 'IPPOO 0008 — FCM push OK' as status;
