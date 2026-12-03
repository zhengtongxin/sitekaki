-- A site's working copy. Only its owner can see or change it.
create table public.sites (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'),
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  draft jsonb not null check (pg_column_size(draft) < 600000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sites_owner_idx on public.sites (owner_id);

-- The copy the public sees. Written only when the owner presses Publish.
create table public.published_sites (
  slug text primary key references public.sites(slug) on delete cascade,
  doc jsonb not null check (pg_column_size(doc) < 600000),
  published_at timestamptz not null default now()
);

-- Messages from a published site's enquiry form.
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.sites(slug) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  contact text not null check (char_length(contact) between 1 and 160),
  message text not null default '' check (char_length(message) <= 2000),
  lang text not null default 'en' check (lang in ('en', 'zh')),
  created_at timestamptz not null default now()
);
create index leads_slug_created_idx on public.leads (slug, created_at desc);

alter table public.sites enable row level security;
alter table public.published_sites enable row level security;
alter table public.leads enable row level security;

revoke all on public.sites, public.published_sites, public.leads from anon, authenticated;
grant select, insert, update, delete on public.sites to authenticated;
grant select on public.published_sites to anon, authenticated;
grant insert, update, delete on public.published_sites to authenticated;
grant insert on public.leads to anon, authenticated;
grant select, delete on public.leads to authenticated;

create policy "owners read their sites" on public.sites for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "owners create their sites" on public.sites for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "owners update their sites" on public.sites for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owners delete their sites" on public.sites for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "anyone reads published sites" on public.published_sites for select to anon, authenticated
  using (true);
create policy "owners publish" on public.published_sites for insert to authenticated
  with check (exists (select 1 from public.sites s where s.slug = published_sites.slug and s.owner_id = (select auth.uid())));
create policy "owners republish" on public.published_sites for update to authenticated
  using (exists (select 1 from public.sites s where s.slug = published_sites.slug and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.sites s where s.slug = published_sites.slug and s.owner_id = (select auth.uid())));
create policy "owners unpublish" on public.published_sites for delete to authenticated
  using (exists (select 1 from public.sites s where s.slug = published_sites.slug and s.owner_id = (select auth.uid())));

create policy "visitors send enquiries to published sites" on public.leads for insert to anon, authenticated
  with check (exists (select 1 from public.published_sites p where p.slug = leads.slug));
create policy "owners read their enquiries" on public.leads for select to authenticated
  using (exists (select 1 from public.sites s where s.slug = leads.slug and s.owner_id = (select auth.uid())));
create policy "owners delete their enquiries" on public.leads for delete to authenticated
  using (exists (select 1 from public.sites s where s.slug = leads.slug and s.owner_id = (select auth.uid())));
