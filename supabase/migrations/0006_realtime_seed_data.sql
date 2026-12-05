-- =====================================================================
-- IPPOO — Migration 0006 : Realtime + données initiales
-- IDEMPOTENT : peut être exécuté plusieurs fois sans erreur.
-- À exécuter dans : Supabase Dashboard → SQL Editor
-- =====================================================================

-- =====================================================================
-- 1. COLONNES MANQUANTES — ajouter extra sur pricing si absente
-- =====================================================================
alter table public.pricing
  add column if not exists extra jsonb not null default '{}'::jsonb;

-- =====================================================================
-- 2. REALTIME — activer la publication sur toutes les tables pertinentes
--    On entoure chaque alter publication d'un bloc exception pour
--    absorber l'erreur "already member of publication" (code 42710).
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'notifications','messages','claims','contracts','payments',
    'pricing','promos','partners','site_config',
    'salary_contribution_rules','health_addons','card_tiers'
  ] loop
    -- replica identity FULL : payloads complets sur UPDATE/DELETE
    execute format('alter table public.%I replica identity full;', t);
    -- Publication — silencieux si déjà membre
    begin
      execute format(
        'alter publication supabase_realtime add table public.%I;', t);
    exception when others then null;
    end;
  end loop;
end$$;

-- =====================================================================
-- 3. SEED : pricing — 11 produits du catalogue IPPOO
-- =====================================================================
insert into public.pricing (product_id, premium, frequency, formules, garanties, extra) values
  ('sante',          15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Consultations & médicaments","Hospitalisation courante","Suivi prévention & bien-être"]'::jsonb,
   '{"name":"Micro-Assurance Santé et Maladie","color":"#FF3B57","soft":"#FFDDE2","category":"assurance","icon":"Heart","desc":"Consultations, médicaments essentiels, hospitalisation et accompagnement préventif au quotidien."}'::jsonb),

  ('marchandises',   15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Vol sur le lieu de vente","Incendie & inondation","Reprise rapide d''activité"]'::jsonb,
   '{"name":"Micro-Assurance Marchandises","color":"#FF7A00","soft":"#FFE8D1","category":"assurance","icon":"Package","desc":"Vol, incendie, inondations saisonnières et détérioration naturelle de votre stock."}'::jsonb),

  ('equipement',     15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Vol & casse accidentelle","Usure prématurée","Réparation ou remplacement"]'::jsonb,
   '{"name":"Micro-Assurance Équipement et Outillage","color":"#2A6BFF","soft":"#DDE7FF","category":"assurance","icon":"Wrench","desc":"Protégez vos outils contre le vol, la casse accidentelle et l''usure liée à un usage intensif."}'::jsonb),

  ('transport',      15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Accident & collision","Vol & vandalisme","Assistance dépannage 24/7"]'::jsonb,
   '{"name":"Micro-Assurance Automobile","color":"#2A6BFF","soft":"#DDE7FF","category":"assurance","icon":"Truck","desc":"Voitures particulières et utilitaires : accidents, vol, pannes mécaniques et assistance routière."}'::jsonb),

  ('maternite',      15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Consultations prénatales","Accouchement en centre partenaire","Kit bébé inclus"]'::jsonb,
   '{"name":"Micro-Assurance Maternité","color":"#FF3B57","soft":"#FFDDE2","category":"assurance","icon":"Baby","desc":"Suivi prénatal, accouchement sécurisé et accompagnement post-partum, kit bébé inclus."}'::jsonb),

  ('education',      15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Fournitures scolaires","Uniformes","Frais d''inscription"]'::jsonb,
   '{"name":"Micro-Assurance Éducation","color":"#FF7A00","soft":"#FFE8D1","category":"assurance","icon":"GraduationCap","desc":"Fournitures, uniformes et frais d''inscription pour sécuriser la scolarité de vos enfants."}'::jsonb),

  ('retraite',       15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Épargne longue durée","Capital évolutif","Rente régulière"]'::jsonb,
   '{"name":"Micro-Assurance Retraite et Prévoyance","color":"#16B26A","soft":"#DBFBE7","category":"assurance","icon":"Landmark","desc":"Constituez un capital à votre rythme, transformé en revenu régulier au moment de la retraite."}'::jsonb),

  ('sociale',        15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Indemnité funéraire","Invalidité","Responsabilité civile"]'::jsonb,
   '{"name":"Micro-Assurance Sociale et Responsabilité Civile","color":"#16B26A","soft":"#DBFBE7","category":"assurance","icon":"Shield","desc":"Indemnité funéraire mobilisable rapidement et responsabilité civile pour vos activités."}'::jsonb),

  ('juridique',      15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Conseil avocat partenaire","Médiation locale","Frais juridiques essentiels"]'::jsonb,
   '{"name":"Micro-Assurance Juridique","color":"#2A6BFF","soft":"#DDE7FF","category":"assistance","icon":"Scale","desc":"Conseil juridique clair, orientation rapide et prise en charge des frais essentiels."}'::jsonb),

  ('comptable',      15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Suivi recettes & dépenses","Conseil fiscal","Assistance déclarations"]'::jsonb,
   '{"name":"Micro-Assurance Comptable et Fiscale","color":"#FF7A00","soft":"#FFE8D1","category":"assistance","icon":"Calculator","desc":"Suivi recettes/dépenses, conseils personnalisés et appui aux déclarations locales."}'::jsonb),

  ('administrative', 15500, 'mensuel',
   '[{"id":"base","name":"Base","price":15500}]'::jsonb,
   '["Dossiers administratifs","Démarches sociales","Accompagnement personnalisé"]'::jsonb,
   '{"name":"Micro-Assurance Administrative","color":"#16B26A","soft":"#DBFBE7","category":"assistance","icon":"FileText","desc":"Appui pour vos démarches administratives, dossiers sociaux et formalités officielles."}'::jsonb)

on conflict (product_id) do nothing;

-- =====================================================================
-- 4. SEED : promos — carrousel d'accueil
-- =====================================================================
insert into public.promos (id, image, alt, to_url, title, description, cta_label, theme, active, position) values
  ('promo_bouquet', 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&q=80',
   'Bouquet Global IPPOO', '/produits', 'Bouquet Global IPPOO',
   '11 garanties · à partir de 250 FCFA/jour', 'Découvrir', 'dark', true, 0),
  ('promo_sante', 'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?w=800&q=80',
   'Micro-Assurance Santé', '/produits/sante', 'Protégez votre santé',
   'Consultations, médicaments et hospitalisation', 'En savoir plus', 'dark', true, 1),
  ('promo_carte', 'https://images.unsplash.com/photo-1559526324-593bc073d938?w=800&q=80',
   'Carte IPPOO', '/carte-ippoo', 'La Carte IPPOO',
   'Votre accès à tous les avantages IPPOO', 'Obtenir ma carte', 'dark', true, 2)
on conflict (id) do nothing;

-- =====================================================================
-- 5. SEED : site_config — configuration par défaut du site
-- =====================================================================
insert into public.site_config (id, data) values (
  1,
  '{"hero":{"title":"IPPOO ASSURANCE","subtitle":"La micro-assurance accessible à tous les travailleurs de Côte d''Ivoire","cta":"Souscrire maintenant","cta_url":"/inscription"},"contact":{"phone":"+225 07 07 07 07 07","email":"contact@ippoo.ci","address":"Abidjan, Côte d''Ivoire","whatsapp":"+225 07 07 07 07 07"},"social":{"facebook":"","instagram":"","linkedin":""},"about":{"tagline":"Assurance pour tous, partout en Côte d''Ivoire","mission":"Rendre l''assurance accessible aux travailleurs informels et formels à faibles revenus."}}'::jsonb
) on conflict (id) do update
  set data = excluded.data,
      updated_at = now()
  where public.site_config.data = '{}'::jsonb;

-- =====================================================================
-- 6. SEED : salary_contribution_rules — 15 tranches salariales
-- =====================================================================
insert into public.salary_contribution_rules
  (id, label, tranche_min, tranche_max, reference_salary,
   employee_rate, employer_rate, base_contribution, fixed_complement,
   daily_contribution, cycle_days, cycle_amount, active, effective_from)
values
  ('SR_020_039', '20 000 – 39 000 FCFA',    20000,  39999,  29500,  3.6, 15.4,  250, 0,    250,  31,  7750, true, current_date),
  ('SR_040_059', '40 000 – 59 000 FCFA',    40000,  59999,  49500,  3.6, 15.4,  450, 0,    450,  31, 13950, true, current_date),
  ('SR_060_079', '60 000 – 79 000 FCFA',    60000,  79999,  69500,  3.6, 15.4,  550, 0,    550,  31, 17050, true, current_date),
  ('SR_080_099', '80 000 – 99 000 FCFA',    80000,  99999,  89500,  3.6, 15.4,  600, 0,    600,  31, 18600, true, current_date),
  ('SR_100_119', '100 000 – 119 000 FCFA', 100000, 119999, 109500,  3.6, 15.4,  700, 250,  950,  31, 29450, true, current_date),
  ('SR_120_139', '120 000 – 139 000 FCFA', 120000, 139999, 129500,  3.6, 15.4,  800, 250, 1050,  31, 32550, true, current_date),
  ('SR_140_159', '140 000 – 159 000 FCFA', 140000, 159999, 149500,  3.6, 15.4,  950, 250, 1200,  31, 37200, true, current_date),
  ('SR_160_179', '160 000 – 179 000 FCFA', 160000, 179999, 169500,  3.6, 15.4, 1050, 250, 1300,  31, 40300, true, current_date),
  ('SR_180_199', '180 000 – 199 000 FCFA', 180000, 199999, 189500,  3.6, 15.4, 1200, 250, 1450,  31, 44950, true, current_date),
  ('SR_200_219', '200 000 – 219 000 FCFA', 200000, 219999, 209500,  3.6, 15.4, 1300, 250, 1550,  31, 48050, true, current_date),
  ('SR_220_239', '220 000 – 239 000 FCFA', 220000, 239999, 229500,  3.6, 15.4, 1450, 250, 1700,  31, 52700, true, current_date),
  ('SR_240_259', '240 000 – 259 000 FCFA', 240000, 259999, 249500,  3.6, 15.4, 1650, 250, 1900,  31, 58900, true, current_date),
  ('SR_260_279', '260 000 – 279 000 FCFA', 260000, 279999, 269500,  3.6, 15.4, 1750, 250, 2000,  31, 62000, true, current_date),
  ('SR_280_299', '280 000 – 299 000 FCFA', 280000, 299999, 289500,  3.6, 15.4, 1850, 250, 2100,  31, 65100, true, current_date),
  ('SR_300_PLUS','300 000 FCFA et plus',   300000, null,   300000,  3.6, 15.4, 2000, 250, 2250,  31, 69750, true, current_date)
on conflict (id) do nothing;

-- =====================================================================
-- 7. SEED : health_addons — compléments sanitaires
-- =====================================================================
insert into public.health_addons (type, label, daily_rate, cycle_days, cycle_amount, active) values
  ('enfant', 'Enfant', 350, 31, 10850, true),
  ('adulte', 'Adulte', 550, 31, 17050, true),
  ('senior', 'Senior', 750, 31, 23250, true)
on conflict (type) do nothing;

-- =====================================================================
-- 8. SEED : card_tiers — cartes IPPOO
-- =====================================================================
insert into public.card_tiers (id, name, min_price, description, active) values
  ('FIRST', 'FIRST CARD',  1500, 'Carte d''accès essentiel', true),
  ('JUMP',  'JUMP CARD',   3000, 'Carte accès étendu',       true),
  ('DREAM', 'DREAM CARD',  5000, 'Carte premium',            true),
  ('BIZZ',  'BIZZ CARD',   7500, 'Carte business',           true),
  ('WIN',   'WIN CARD',   10000, 'Carte excellence',         true)
on conflict (id) do nothing;

-- =====================================================================
-- 9. VÉRIFICATION — résumé final
-- =====================================================================
do $$
declare cnt integer;
begin
  select count(*) into cnt from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public';
  raise notice 'Tables publiées en Realtime : %', cnt;

  select count(*) into cnt from public.pricing;
  raise notice 'Produits pricing : %', cnt;

  select count(*) into cnt from public.salary_contribution_rules;
  raise notice 'Tranches salariales : %', cnt;

  select count(*) into cnt from public.promos;
  raise notice 'Promos carrousel : %', cnt;

  select count(*) into cnt from public.site_config;
  raise notice 'Site config rows : %', cnt;
end$$;
