-- CHRONIA's "Investigate this location" (8 December 2026): the conversations the edge function chronia-investigate keeps, and
-- each reader's count and spending for the day. A reader is a hash (of the network address and the day, or of a Premium
-- account's id); a conversation is reached only with its id and the hash of its secret ticket. Nothing here is open to the page
-- itself: the function reads and writes it with the project's secret key. Conversations are deleted after two days, and the
-- counts after the day they count. Safe to run twice.
create table if not exists public.chronia_investigations (
  id uuid primary key default gen_random_uuid(),
  who text not null,
  ticket text not null,
  made timestamptz not null default now(),
  context jsonb not null default '{}'::jsonb,
  messages jsonb not null default '[]'::jsonb,
  usd numeric not null default 0
);
create index if not exists chronia_investigations_made on public.chronia_investigations (made);
alter table public.chronia_investigations enable row level security;
revoke all on public.chronia_investigations from public, anon, authenticated;
grant select, insert, update, delete on public.chronia_investigations to service_role;

-- One row per reader per day (UTC): investigations begun, and dollars spent on the model and on searching. The row '*' is the
-- whole site's.
create table if not exists public.chronia_investigate_usage (
  day date not null,
  who text not null,
  n integer not null default 0,
  usd numeric not null default 0,
  primary key (day, who)
);
alter table public.chronia_investigate_usage enable row level security;
revoke all on public.chronia_investigate_usage from public, anon, authenticated;
grant select, insert, update, delete on public.chronia_investigate_usage to service_role;

create or replace function public.chronia_investigate_status(p_who text)
returns table (n integer, usd numeric)
language sql
security definer
set search_path = ''
as $$
  select coalesce(max(u.n), 0)::integer, coalesce(max(u.usd), 0)
  from public.chronia_investigate_usage u
  where u.day = (now() at time zone 'utc')::date and u.who = p_who;
$$;

-- Begins an investigation: 'ok' with its id, the reader's count after it, and what they had spent before it; or 'limit' (the
-- day's investigations used), 'spent' (the day's dollars), or 'site' (the whole site's dollars for the day).
create or replace function public.chronia_investigate_start(p_who text, p_cap integer, p_usd_cap numeric, p_site_usd numeric, p_ticket text, p_context jsonb)
returns table (status text, id uuid, n integer, usd numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'utc')::date;
  site numeric;
  mine_n integer;
  mine_usd numeric;
  new_id uuid;
begin
  insert into public.chronia_investigate_usage (day, who) values (d, '*') on conflict do nothing;
  if found then
    delete from public.chronia_investigate_usage where day < d;
    delete from public.chronia_investigations where made < now() - interval '2 days';
  end if;
  select u.usd into site from public.chronia_investigate_usage u where u.day = d and u.who = '*' for update;
  if site >= p_site_usd then
    return query select 'site'::text, null::uuid, 0, 0::numeric;
    return;
  end if;
  insert into public.chronia_investigate_usage (day, who) values (d, p_who) on conflict do nothing;
  select u.n, u.usd into mine_n, mine_usd from public.chronia_investigate_usage u where u.day = d and u.who = p_who for update;
  if mine_usd >= p_usd_cap then
    return query select 'spent'::text, null::uuid, mine_n, mine_usd;
    return;
  end if;
  if mine_n >= p_cap then
    return query select 'limit'::text, null::uuid, mine_n, mine_usd;
    return;
  end if;
  update public.chronia_investigate_usage u set n = u.n + 1 where u.day = d and u.who in ('*', p_who);
  insert into public.chronia_investigations (who, ticket, context) values (p_who, p_ticket, p_context) returning chronia_investigations.id into new_id;
  return query select 'ok'::text, new_id, mine_n + 1, mine_usd;
end;
$$;

-- An investigation that failed before its first answer: the count is given back and the conversation deleted.
create or replace function public.chronia_investigate_undo(p_id uuid, p_who text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.chronia_investigations where id = p_id and who = p_who and messages = '[]'::jsonb;
  if found then
    update public.chronia_investigate_usage set n = greatest(n - 1, 0)
    where day = (now() at time zone 'utc')::date and who in ('*', p_who);
  end if;
end;
$$;

-- A conversation to go on with, by its id and ticket: 'ok' with its messages and what the reader has spent today, or 'spent' or
-- 'site'. No row when the id and ticket don't match (or it has been deleted).
create or replace function public.chronia_investigate_open(p_id uuid, p_ticket text, p_who text, p_usd_cap numeric, p_site_usd numeric)
returns table (status text, messages jsonb, usd numeric)
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'utc')::date;
  msgs jsonb;
  site numeric;
  mine numeric;
begin
  select i.messages into msgs from public.chronia_investigations i where i.id = p_id and i.ticket = p_ticket;
  if not found then
    return;
  end if;
  select coalesce(max(u.usd), 0) into site from public.chronia_investigate_usage u where u.day = d and u.who = '*';
  select coalesce(max(u.usd), 0) into mine from public.chronia_investigate_usage u where u.day = d and u.who = p_who;
  if site >= p_site_usd then
    return query select 'site'::text, null::jsonb, mine;
  elsif mine >= p_usd_cap then
    return query select 'spent'::text, null::jsonb, mine;
  else
    return query select 'ok'::text, msgs, mine;
  end if;
end;
$$;

-- After a turn: the conversation's messages, and what the turn cost, added to the reader's day and the site's.
create or replace function public.chronia_investigate_save(p_id uuid, p_who text, p_messages jsonb, p_usd numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'utc')::date;
begin
  update public.chronia_investigations set messages = p_messages, usd = usd + greatest(p_usd, 0) where id = p_id;
  insert into public.chronia_investigate_usage (day, who) values (d, p_who) on conflict do nothing;
  insert into public.chronia_investigate_usage (day, who) values (d, '*') on conflict do nothing;
  update public.chronia_investigate_usage set usd = usd + greatest(p_usd, 0) where day = d and who in ('*', p_who);
end;
$$;

revoke all on function public.chronia_investigate_status(text) from public, anon, authenticated;
revoke all on function public.chronia_investigate_start(text, integer, numeric, numeric, text, jsonb) from public, anon, authenticated;
revoke all on function public.chronia_investigate_undo(uuid, text) from public, anon, authenticated;
revoke all on function public.chronia_investigate_open(uuid, text, text, numeric, numeric) from public, anon, authenticated;
revoke all on function public.chronia_investigate_save(uuid, text, jsonb, numeric) from public, anon, authenticated;
grant execute on function public.chronia_investigate_status(text) to service_role;
grant execute on function public.chronia_investigate_start(text, integer, numeric, numeric, text, jsonb) to service_role;
grant execute on function public.chronia_investigate_undo(uuid, text) to service_role;
grant execute on function public.chronia_investigate_open(uuid, text, text, numeric, numeric) to service_role;
grant execute on function public.chronia_investigate_save(uuid, text, jsonb, numeric) to service_role;
