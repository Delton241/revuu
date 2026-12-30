-- Supabase, base neuve. La synchronisation du catalogue est réservée au serveur.
begin;
create table public.channels (
 id text primary key check (id ~ '^UC[A-Za-z0-9_-]{22}$'),
 name text not null, synced_at timestamptz
);
create table public.videos (
 id text primary key check (id ~ '^[A-Za-z0-9_-]{11}$'),
 channel_id text not null references public.channels,
 title text not null, seconds integer check(seconds>=0),
 position integer not null, visible boolean not null default true,
 search tsvector generated always as (to_tsvector('simple',title)) stored
);
create index videos_channel on public.videos(channel_id,position);
create index videos_search on public.videos using gin(search);
create table public.profiles (
 id uuid primary key references auth.users on delete cascade,
 handle text unique not null check(handle ~ '^[a-z0-9_]{3,30}$'),
 bio text not null default '' check(length(bio)<=180)
);
create table public.diary (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 video_id text not null references public.videos,
 watched_on date not null, rating smallint check(rating between 1 and 10),
 tags text[] not null default '{}', created_at timestamptz default now()
);
create index diary_owner on public.diary(owner, watched_on desc);
create table public.shelf (
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 video_id text not null references public.videos,
 watched boolean not null default false, watch_later boolean not null default false,
 liked boolean not null default false, favorite smallint check(favorite between 1 and 4),
 primary key(owner,video_id),unique(owner,favorite)
);
create table public.reviews (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 video_id text not null references public.videos,
 body text not null check(length(body)<=4000),
 rating smallint check(rating between 1 and 10),
 spoiler boolean not null default false, created_at timestamptz not null default now()
);
create index reviews_video on public.reviews(video_id,created_at desc);
create table public.lists (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 title text not null check(length(title) between 1 and 80),
 video_ids text[] not null default '{}',created_at timestamptz not null default now()
);
create table public.follows (
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 following uuid not null references public.profiles on delete cascade,
 primary key(owner,following),check(owner<>following)
);
create table public.subscriptions (
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 channel_id text not null references public.channels,primary key(owner,channel_id)
);
create table public.comments (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 review_id uuid references public.reviews on delete cascade,
 list_id uuid references public.lists on delete cascade,
 check(num_nonnulls(review_id,list_id)=1),
 body text not null check(length(body) between 1 and 2000),
 created_at timestamptz not null default now()
);
create table public.hearts (
 owner uuid not null default auth.uid() references public.profiles on delete cascade,
 review_id uuid references public.reviews on delete cascade,
 list_id uuid references public.lists on delete cascade,
 check(num_nonnulls(review_id,list_id)=1),
 unique(owner,review_id),unique(owner,list_id)
);
do $$
declare t text; author text;
begin
 foreach t in array array['channels','videos','profiles','diary','shelf','reviews','lists','follows','subscriptions','comments','hearts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public, anon, authenticated',t);
  if t not in ('diary','shelf','subscriptions') then
   execute format('grant select on public.%I to anon,authenticated',t);
   execute format('create policy readable on public.%I for select using (%s)',t,case when t='videos' then 'visible' else 'true' end);
  end if;
  if t not in ('channels','videos') then
   author:=case when t='profiles' then 'id' else 'owner' end;
   execute format('grant select,insert,update,delete on public.%I to authenticated',t);
   execute format('create policy mine on public.%I for all to authenticated using (%I=(select auth.uid())) with check (%I=(select auth.uid()))',t,author,author);
  end if;
 end loop;
end $$;
commit;
