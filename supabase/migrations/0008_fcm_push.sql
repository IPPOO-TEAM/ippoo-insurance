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
