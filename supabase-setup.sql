-- Supabase SQL Editor: run this script once.
create table if not exists public.actors (id text primary key, data jsonb not null);
create table if not exists public.categories (id text primary key, data jsonb not null);
create table if not exists public.votes (id text primary key, data jsonb not null);

alter table public.actors enable row level security;
alter table public.categories enable row level security;
alter table public.votes enable row level security;

drop policy if exists "signed in team can manage actors" on public.actors;
create policy "signed in team can manage actors" on public.actors
 for all to authenticated using (true) with check (true);
drop policy if exists "signed in team can manage categories" on public.categories;
create policy "signed in team can manage categories" on public.categories
 for all to authenticated using (true) with check (true);
drop policy if exists "signed in team can manage votes" on public.votes;
create policy "signed in team can manage votes" on public.votes
 for all to authenticated using (true) with check (true);

do $$ begin alter publication supabase_realtime add table public.actors;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.categories;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.votes;
exception when duplicate_object then null; end $$;
