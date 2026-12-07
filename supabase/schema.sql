-- Toastmasters: one public read-only Christmas meeting, authenticated admin writes.
-- Run ONCE in Supabase Dashboard -> SQL Editor. Do not put secrets in this file.

create table if not exists public.meeting_state (
  id text primary key default 'christmas-2026' check (id = 'christmas-2026'),
  word_of_the_day text not null default 'Culminate' check (char_length(word_of_the_day) between 1 and 80),
  word_meaning text not null default 'to reach the highest point; to end in a climax' check (char_length(word_meaning) <= 300),
  word_count integer not null default 0 check (word_count between 0 and max_words),
  max_words integer not null default 20 check (max_words between 1 and 100),
  last_action text not null default 'initial' check (last_action in ('initial', 'increment', 'decrement', 'reset', 'word_changed')),
  updated_at timestamptz not null default now()
);

insert into public.meeting_state (id) values ('christmas-2026')
on conflict (id) do nothing;

create table if not exists public.meeting_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.meeting_state enable row level security;
alter table public.meeting_admins enable row level security;

-- Revoke broad default API grants; explicitly allow reading but not public writes.
revoke all on public.meeting_state from anon, authenticated;
grant select on public.meeting_state to anon, authenticated;
grant update on public.meeting_state to authenticated;
revoke all on public.meeting_admins from anon, authenticated;
grant select on public.meeting_admins to authenticated;

drop policy if exists "Anyone can see Christmas meeting state" on public.meeting_state;
create policy "Anyone can see Christmas meeting state"
on public.meeting_state for select to anon, authenticated using (true);

drop policy if exists "Admins may edit Christmas meeting state" on public.meeting_state;
create policy "Admins may edit Christmas meeting state"
on public.meeting_state for update to authenticated
using (exists (
  select 1 from public.meeting_admins a where a.user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.meeting_admins a where a.user_id = (select auth.uid())
));

drop policy if exists "Admins may see their own access" on public.meeting_admins;
create policy "Admins may see their own access"
on public.meeting_admins for select to authenticated
using (user_id = (select auth.uid()));

-- Atomic increment/decrement, so two rapid clicks never overwrite one another.
create or replace function public.adjust_word_count(p_delta integer)
returns public.meeting_state
language plpgsql security invoker set search_path = '' as $$
declare updated_row public.meeting_state;
begin
  if p_delta not in (-1, 1) then
    raise exception 'Only +1 and -1 are allowed';
  end if;
  update public.meeting_state
     set word_count = greatest(0, least(max_words, word_count + p_delta)),
         last_action = case when p_delta = 1 then 'increment' else 'decrement' end,
         updated_at = now()
   where id = 'christmas-2026'
   returning * into updated_row;
  if updated_row.id is null then
    raise exception 'Meeting not found or user not authorized';
  end if;
  return updated_row;
end;
$$;
revoke all on function public.adjust_word_count(integer) from public;
grant execute on function public.adjust_word_count(integer) to authenticated;

-- Enable streaming UPDATE events for public observers.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'meeting_state'
  ) then
    alter publication supabase_realtime add table public.meeting_state;
  end if;
end $$;

-- NEXT: In Authentication -> Users, create the admin email/password account.
-- Then in SQL Editor, replace the UUID below with that user's actual UUID:
-- insert into public.meeting_admins(user_id)
-- values ('YOUR-ADMIN-USER-UUID') on conflict do nothing;
