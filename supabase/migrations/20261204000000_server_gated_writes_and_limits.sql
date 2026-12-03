-- Public writes move behind functions that only the web server can call.
-- The server proves itself with a token; only the token's hash is stored here.
create table public.app_secrets (
  name text primary key,
  hash text not null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

-- Counters for rate limits that hold across every server instance.
create table public.rate_buckets (
  key text not null,
  bucket timestamptz not null,
  count integer not null default 0,
  primary key (key, bucket)
);
alter table public.rate_buckets enable row level security;
revoke all on public.rate_buckets from anon, authenticated;

-- Counts one use of p_key in the current window; false once over the limit.
create function public.rate_take(p_key text, p_limit integer, p_secs integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  b timestamptz := to_timestamp(floor(extract(epoch from now()) / p_secs) * p_secs);
  n integer;
begin
  insert into public.rate_buckets as r (key, bucket, count) values (p_key, b, 1)
    on conflict (key, bucket) do update set count = r.count + 1
    returning r.count into n;
  if random() < 0.01 then
    delete from public.rate_buckets where bucket < now() - interval '2 days';
  end if;
  return n <= p_limit;
end;
$$;
revoke execute on function public.rate_take(text, integer, integer) from public, anon, authenticated;

create function public.server_ok(p_token text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(length(p_token) >= 32, false) and exists (
    select 1 from public.app_secrets
    where name = 'server' and hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  );
$$;
revoke execute on function public.server_ok(text) from public, anon, authenticated;

-- One visitor message to a published site's assistant.
-- 'ok', or why not: 'denied' (not the server), 'none' (not published),
-- 'ip' (this visitor is sending too many), 'limit' (the site's day is used up).
-- The platform-wide ceiling is now a distant backstop, so one visitor cannot
-- switch every site's assistant off by using it up.
create function public.guest_chat_take(p_token text, p_slug text, p_ip text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Singapore')::date;
  site_n integer;
  total_n integer;
begin
  if not public.server_ok(p_token) then return 'denied'; end if;
  if not exists (select 1 from public.published_sites where slug = p_slug) then return 'none'; end if;
  if not public.rate_take('chat-m:' || p_ip, 8, 60) then return 'ip'; end if;
  if not public.rate_take('chat-d:' || p_ip, 80, 86400) then return 'ip'; end if;
  insert into public.chat_usage as u (slug, day, count) values (p_slug, today, 1)
    on conflict (slug, day) do update set count = u.count + 1
    returning u.count into site_n;
  if site_n > 300 then return 'limit'; end if;
  insert into public.chat_usage as u (slug, day, count) values ('*', today, 1)
    on conflict (slug, day) do update set count = u.count + 1
    returning u.count into total_n;
  if total_n > 30000 then return 'limit'; end if;
  return 'ok';
end;
$$;
revoke execute on function public.guest_chat_take(text, text, text) from public;
grant execute on function public.guest_chat_take(text, text, text) to anon, authenticated;

create function public.guest_log_chat(p_token text, p_slug text, p_question text, p_answer text, p_answered boolean, p_lang text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.server_ok(p_token) then return false; end if;
  if not exists (select 1 from public.published_sites where slug = p_slug) then return false; end if;
  insert into public.chat_logs (slug, question, answer, answered, lang)
    values (p_slug, left(p_question, 1000), left(p_answer, 4000), p_answered, case when p_lang = 'zh' then 'zh' else 'en' end);
  return true;
end;
$$;
revoke execute on function public.guest_log_chat(text, text, text, text, boolean, text) from public;
grant execute on function public.guest_log_chat(text, text, text, text, boolean, text) to anon, authenticated;

-- An enquiry from the form or the assistant. 'ok', 'denied', 'none', or
-- 'ip' / 'limit' when one visitor or one site has received too many.
create function public.guest_add_lead(p_token text, p_slug text, p_name text, p_contact text, p_message text, p_lang text, p_ip text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.server_ok(p_token) then return 'denied'; end if;
  if not exists (select 1 from public.published_sites where slug = p_slug) then return 'none'; end if;
  if not public.rate_take('lead-m:' || p_ip, 3, 60) then return 'ip'; end if;
  if not public.rate_take('lead-d:' || p_ip, 20, 86400) then return 'ip'; end if;
  if not public.rate_take('lead-site:' || p_slug, 300, 86400) then return 'limit'; end if;
  insert into public.leads (slug, name, contact, message, lang)
    values (p_slug, left(p_name, 120), left(p_contact, 160), left(coalesce(p_message, ''), 2000), case when p_lang = 'zh' then 'zh' else 'en' end);
  return 'ok';
end;
$$;
revoke execute on function public.guest_add_lead(text, text, text, text, text, text, text) from public;
grant execute on function public.guest_add_lead(text, text, text, text, text, text, text) to anon, authenticated;

-- One AI request by the signed-in owner (AI builder, rewrite, publish check,
-- reply draft, first draft, testing the assistant): 12 a minute, 200 a day.
create function public.ai_take() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  if not public.rate_take('ai-m:' || uid::text, 12, 60) then return false; end if;
  return public.rate_take('ai-d:' || uid::text, 200, 86400);
end;
$$;
revoke execute on function public.ai_take() from public, anon;
grant execute on function public.ai_take() to authenticated;
