-- =====================================================================
-- IPPOO — Grille salariale, compléments santé, cartes
-- Exécuter après 0003_realtime_rls_all_tables.sql
-- =====================================================================

-- ---------- TABLE PRINCIPALE : salary_contribution_rules ----------
create table if not exists public.salary_contribution_rules (
  id                  text        primary key,
  label               text        not null,
  tranche_min         integer     not null,
  tranche_max         integer,              -- null = 300 000+
  reference_salary    integer     not null,
  employee_rate       numeric(5,2) not null default 3.6,
  employer_rate       numeric(5,2) not null default 15.4,
  base_contribution   integer     not null,
  fixed_complement    integer     not null default 0,
  daily_contribution  integer     not null,
  cycle_days          integer     not null default 31,
  cycle_amount        integer     not null,
  active              boolean     not null default true,
  effective_from      date        not null default current_date,
  effective_until     date,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint chk_daily_coherence check (daily_contribution = base_contribution + fixed_complement),
  constraint chk_cycle_coherence check (cycle_amount = daily_contribution * cycle_days)
);

-- trigger updated_at
drop trigger if exists salary_rules_updated_at on public.salary_contribution_rules;
create trigger salary_rules_updated_at
  before update on public.salary_contribution_rules
  for each row execute function public.set_updated_at();

-- RLS
alter table public.salary_contribution_rules enable row level security;
alter table public.salary_contribution_rules force row level security;
drop policy if exists "public_read_salary_rules" on public.salary_contribution_rules;
create policy "public_read_salary_rules"
  on public.salary_contribution_rules for select
  using (true);

-- Realtime
alter publication supabase_realtime add table public.salary_contribution_rules;
alter table public.salary_contribution_rules replica identity full;

-- ---------- TABLE : health_addons ----------
create table if not exists public.health_addons (
  type          text        primary key,    -- 'enfant' | 'adulte' | 'senior'
  label         text        not null,
  daily_rate    integer     not null,
  cycle_days    integer     not null default 31,
  cycle_amount  integer     not null,
  active        boolean     not null default true,
  updated_at    timestamptz not null default now(),
  constraint chk_addon_coherence check (cycle_amount = daily_rate * cycle_days)
);

drop trigger if exists health_addons_updated_at on public.health_addons;
create trigger health_addons_updated_at
  before update on public.health_addons
  for each row execute function public.set_updated_at();

alter table public.health_addons enable row level security;
alter table public.health_addons force row level security;
drop policy if exists "public_read_health_addons" on public.health_addons;
create policy "public_read_health_addons" on public.health_addons for select using (true);

-- ---------- TABLE : card_tiers ----------
create table if not exists public.card_tiers (
  id          text    primary key,
  name        text    not null,
  min_price   integer not null,
  description text    not null default '',
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);

drop trigger if exists card_tiers_updated_at on public.card_tiers;
create trigger card_tiers_updated_at
  before update on public.card_tiers
  for each row execute function public.set_updated_at();

alter table public.card_tiers enable row level security;
alter table public.card_tiers force row level security;
drop policy if exists "public_read_card_tiers" on public.card_tiers;
create policy "public_read_card_tiers" on public.card_tiers for select using (true);

-- ---------- COLONNES SUPPLÉMENTAIRES sur profiles ----------
alter table public.profiles
  add column if not exists salary_range_id      text references public.salary_contribution_rules(id),
  add column if not exists daily_contribution   integer,
  add column if not exists cycle_amount         integer,
  add column if not exists card_tier_id         text references public.card_tiers(id);

-- ---------- COLONNES SUPPLÉMENTAIRES sur contracts ----------
alter table public.contracts
  add column if not exists salary_range_id     text,
  add column if not exists daily_contribution  integer,
  add column if not exists cycle_days          integer default 31,
  add column if not exists base_contribution   integer,
  add column if not exists fixed_complement    integer,
  -- snapshot tarifaire au moment de la souscription (§21 versionning)
  add column if not exists tariff_snapshot     jsonb;

-- ---------- TABLE : health_addon_subscriptions ----------
-- Enregistre les compléments sanitaires actifs par utilisateur.
create table if not exists public.health_addon_subscriptions (
  id            text        primary key default gen_random_uuid()::text,
  user_id       uuid        not null references auth.users(id) on delete cascade,
  beneficiary_id text,
  addon_type    text        not null references public.health_addons(type),
  daily_rate    integer     not null,
  cycle_days    integer     not null default 31,
  cycle_amount  integer     not null,
  status        text        not null default 'active',
  start_date    timestamptz not null default now(),
  expiration_date timestamptz,
  tariff_snapshot jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists health_addon_sub_updated_at on public.health_addon_subscriptions;
create trigger health_addon_sub_updated_at
  before update on public.health_addon_subscriptions
  for each row execute function public.set_updated_at();

alter table public.health_addon_subscriptions enable row level security;
alter table public.health_addon_subscriptions force row level security;
drop policy if exists "user_select_own_addons" on public.health_addon_subscriptions;
create policy "user_select_own_addons"
  on public.health_addon_subscriptions for select
  using (auth.uid() = user_id);
alter publication supabase_realtime add table public.health_addon_subscriptions;
alter table public.health_addon_subscriptions replica identity full;

-- =====================================================================
-- SEED : Grille salariale initiale (15 tranches — §7)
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

-- SEED : Compléments sanitaires (§16)
insert into public.health_addons (type, label, daily_rate, cycle_amount)
values
  ('enfant', 'Enfant',  350, 10850),
  ('adulte', 'Adulte',  550, 17050),
  ('senior', 'Senior',  750, 23250)
on conflict (type) do nothing;

-- SEED : Cartes IPPOO (§13)
insert into public.card_tiers (id, name, min_price, description)
values
  ('FIRST', 'FIRST CARD',  1500,  'Carte d''accès essentiel'),
  ('JUMP',  'JUMP CARD',   3000,  'Carte accès étendu'),
  ('DREAM', 'DREAM CARD',  5000,  'Carte premium'),
  ('BIZZ',  'BIZZ CARD',   7500,  'Carte business'),
  ('WIN',   'WIN CARD',    10000, 'Carte excellence')
on conflict (id) do nothing;

do $$ begin
  raise notice '0005_salary_contribution_rules : grille salariale, compléments santé et cartes créées.';
end $$;
