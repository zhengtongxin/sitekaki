-- Questions visitors asked a site's AI assistant, and whether it could answer.
-- Owners read these to spot gaps in their site's information.
create table public.chat_logs (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.sites(slug) on delete cascade,
  question text not null check (char_length(question) between 1 and 1000),
  answer text not null check (char_length(answer) <= 4000),
  answered boolean not null,
  lang text not null default 'en' check (lang in ('en', 'zh')),
  created_at timestamptz not null default now()
);
create index chat_logs_slug_created_idx on public.chat_logs (slug, created_at desc);

alter table public.chat_logs enable row level security;
revoke all on public.chat_logs from anon, authenticated;
grant insert on public.chat_logs to anon, authenticated;
grant select, delete on public.chat_logs to authenticated;

create policy "assistant logs chats for published sites" on public.chat_logs for insert to anon, authenticated
  with check (exists (select 1 from public.published_sites p where p.slug = chat_logs.slug));
create policy "owners read their chat logs" on public.chat_logs for select to authenticated
  using (exists (select 1 from public.sites s where s.slug = chat_logs.slug and s.owner_id = (select auth.uid())));
create policy "owners delete their chat logs" on public.chat_logs for delete to authenticated
  using (exists (select 1 from public.sites s where s.slug = chat_logs.slug and s.owner_id = (select auth.uid())));

-- Daily message counters: a hard ceiling on AI spend. Nobody reads or writes
-- this table directly; chat_take() below is the only way in.
create table public.chat_usage (
  slug text not null,
  day date not null,
  count integer not null default 0,
  primary key (slug, day)
);
alter table public.chat_usage enable row level security;
revoke all on public.chat_usage from anon, authenticated;

-- Counts one assistant message against a published site's daily allowance
-- (300 per site, 3000 across the platform, Singapore time). Returns false when
-- the site is not published or an allowance is used up.
create function public.chat_take(p_slug text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Singapore')::date;
  site_n integer;
  total_n integer;
begin
  if not exists (select 1 from public.published_sites where slug = p_slug) then
    return false;
  end if;
  insert into public.chat_usage as u (slug, day, count) values (p_slug, today, 1)
    on conflict (slug, day) do update set count = u.count + 1
    returning u.count into site_n;
  insert into public.chat_usage as u (slug, day, count) values ('*', today, 1)
    on conflict (slug, day) do update set count = u.count + 1
    returning u.count into total_n;
  return site_n <= 300 and total_n <= 3000;
end;
$$;
revoke execute on function public.chat_take(text) from public;
grant execute on function public.chat_take(text) to anon, authenticated;
