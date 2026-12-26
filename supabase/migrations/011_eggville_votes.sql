begin;
create table public.eggville_decisions (
  episode smallint not null check (episode between 1 and 3),
  voter uuid not null,
  pick text not null check (pick in ('a','b')),
  created_at timestamptz not null default now(),
  primary key (episode,voter)
);
alter table public.eggville_decisions enable row level security;
revoke all on public.eggville_decisions from public, anon, authenticated;
create index eggville_poll on public.eggville_decisions(episode,pick);
create function public.eggville_vote(episode_id int,device uuid,option_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if device is null or episode_id not between 1 and 3 or option_id not in ('a','b') then
    raise exception 'Invalid choice';
  end if;
  insert into public.eggville_decisions(episode,voter,pick)
  values (episode_id,device,option_id) on conflict (episode,voter) do nothing;
  select jsonb_build_object('a',count(*) filter (where pick='a'),
     'b',count(*) filter (where pick='b'),'mine',max(pick) filter (where voter=device))
  into result from public.eggville_decisions where episode=episode_id;
  return result;
end $$;
revoke all on function public.eggville_vote(int,uuid,text) from public;
grant execute on function public.eggville_vote(int,uuid,text) to anon,authenticated;
commit;
