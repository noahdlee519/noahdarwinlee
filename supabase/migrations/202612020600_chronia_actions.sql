-- CHRONIA's daily totals of what readers do (Noah, 2 December 2026), kept as site_visits is: a day, an action, and a
-- number, and nothing about who. A browser adds one to an action at most once a day (chronia/app.js, tally()), so each
-- total is about how many readers did it that day. The actions are a fixed list; anything else is ignored.
create table if not exists public.chronia_actions (
  day date not null,
  action text not null,
  n integer not null default 0,
  primary key (day, action)
);
alter table public.chronia_actions enable row level security;
revoke all on public.chronia_actions from anon, authenticated;

create or replace function public.count_action(a text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.chronia_actions (day, action, n)
    select (now() at time zone 'America/New_York')::date, a, 1
    where a in ('card', 'play', 'search', 'video', 'image', 'signin', 'premium_page', 'checkout')
    on conflict (day, action) do update set n = public.chronia_actions.n + 1;
$$;

revoke all on function public.count_action(text) from public;
grant execute on function public.count_action(text) to anon, authenticated;
