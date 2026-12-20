alter table public.historical_events
  add column if not exists source_count integer not null default 0,
  add column if not exists independent_source_count integer not null default 0,
  add column if not exists quality_score integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.historical_events'::regclass
      and conname = 'historical_events_source_count_nonnegative'
  ) then
    alter table public.historical_events
      add constraint historical_events_source_count_nonnegative
      check (source_count >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.historical_events'::regclass
      and conname = 'historical_events_independent_source_count_nonnegative'
  ) then
    alter table public.historical_events
      add constraint historical_events_independent_source_count_nonnegative
      check (independent_source_count >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.historical_events'::regclass
      and conname = 'historical_events_quality_score_range'
  ) then
    alter table public.historical_events
      add constraint historical_events_quality_score_range
      check (quality_score between 0 and 100);
  end if;
end $$;

update public.historical_events e
set source_count = (
  select count(*)::integer
  from public.event_sources es
  where es.event_id = e.id
)
where source_count = 0;

create index if not exists historical_events_quality_order_idx
  on public.historical_events (event_date, quality_score desc, created_at asc)
  where is_published = true and is_suppressed = false;
