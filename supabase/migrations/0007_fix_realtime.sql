-- =====================================================================
-- IPPOO — Migration 0007 : Activer Realtime sur les 9 tables manquantes
-- IDEMPOTENT : vérifie pg_publication_tables avant chaque ALTER.
-- À coller en entier dans Supabase Dashboard → SQL Editor → Run
-- =====================================================================

-- Replica identity FULL sur toutes les tables concernées
-- (silencieux si déjà positionné)
alter table public.contracts       replica identity full;
alter table public.claims          replica identity full;
alter table public.payments        replica identity full;
alter table public.notifications   replica identity full;
alter table public.messages        replica identity full;
alter table public.pricing         replica identity full;
alter table public.promos          replica identity full;
alter table public.partners        replica identity full;
alter table public.site_config     replica identity full;

-- Ajout à la publication uniquement si pas encore membre
-- (évite l'erreur 42710 "already member of publication")

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='contracts') then
    alter publication supabase_realtime add table public.contracts;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='claims') then
    alter publication supabase_realtime add table public.claims;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='payments') then
    alter publication supabase_realtime add table public.payments;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='pricing') then
    alter publication supabase_realtime add table public.pricing;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='promos') then
    alter publication supabase_realtime add table public.promos;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='partners') then
    alter publication supabase_realtime add table public.partners;
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and tablename='site_config') then
    alter publication supabase_realtime add table public.site_config;
  end if;
end $$;

-- =====================================================================
-- VÉRIFICATION — doit retourner 9+ tables pour le schéma public
-- =====================================================================
select tablename, pubname
from pg_publication_tables
where pubname = 'supabase_realtime'
  and schemaname = 'public'
order by tablename;
