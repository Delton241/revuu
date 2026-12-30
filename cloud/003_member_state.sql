-- Migration 003 : persistance bêta des profils/journaux par compte Supabase Auth (RLS strict).
begin;

create table if not exists public.member_state (
 id uuid primary key references auth.users on delete cascade,
 data jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);

create or replace function public.guard_member_state() returns trigger language plpgsql set search_path = '' as $$
begin
 -- Empêche l'exposition de l'email dans data public et l'auto-attribution de plus
 new.data := new.data - 'email';
 if current_user in ('authenticated','anon') then
  if tg_op = 'INSERT' then
   new.data := jsonb_set(new.data, '{plus}', 'false'::jsonb, true);
  else
   new.data := jsonb_set(new.data, '{plus}', coalesce(old.data->'plus', 'false'::jsonb), true);
  end if;
 end if;
 new.updated_at := now();
 return new;
end $$;

drop trigger if exists member_state_guard on public.member_state;
create trigger member_state_guard
 before insert or update on public.member_state
 for each row execute function public.guard_member_state();

alter table public.member_state enable row level security;
revoke all on public.member_state from public, anon, authenticated;
grant select on public.member_state to anon, authenticated;
grant insert, update, delete on public.member_state to authenticated;

create policy member_state_read on public.member_state
 for select to anon, authenticated
 using (true);

create policy member_state_write on public.member_state
 for all to authenticated
 using (id = (select auth.uid()))
 with check (id = (select auth.uid()));

commit;
