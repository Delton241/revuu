-- Migration 002 : métadonnées créateurs, Revuu+ protégé et suggestions de chaînes.
begin;

alter table public.channels
 add column if not exists subscribers integer check(subscribers>=0),
 add column if not exists as_of date,
 add column if not exists themes text[] not null default '{}',
 add column if not exists description text not null default '',
 add column if not exists handle text not null default '',
 add column if not exists independent boolean not null default false;

create index if not exists channels_themes on public.channels using gin(themes);

alter table public.profiles
 add column if not exists is_plus boolean not null default false,
 add column if not exists plus_until timestamptz,
 add column if not exists stripe_customer_id text;

-- Empêche un utilisateur connecté de s'auto-attribuer Revuu+ côté client
create or replace function public.guard_plus_fields() returns trigger language plpgsql set search_path = '' as $$
begin
 if current_user in ('authenticated','anon') then
  if tg_op = 'INSERT' then
   new.is_plus := false;
   new.plus_until := null;
   new.stripe_customer_id := null;
  elsif new.is_plus is distinct from old.is_plus
     or new.plus_until is distinct from old.plus_until
     or new.stripe_customer_id is distinct from old.stripe_customer_id then
   raise exception 'Modification du statut Revuu+ réservée au serveur';
  end if;
 end if;
 return new;
end $$;

drop trigger if exists profiles_guard_plus on public.profiles;
create trigger profiles_guard_plus
 before insert or update on public.profiles
 for each row execute function public.guard_plus_fields();

create table if not exists public.proposals (
 handle text primary key check(handle ~ '^[a-z0-9][a-z0-9_.-]{1,39}$'),
 proposed_by uuid default auth.uid() references public.profiles on delete set null,
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);

alter table public.proposals enable row level security;
revoke all on public.proposals from public, anon, authenticated;
grant insert on public.proposals to authenticated;
create policy propose_channel on public.proposals
 for insert to authenticated
 with check (state = 'pending' and proposed_by = (select auth.uid()));

commit;
