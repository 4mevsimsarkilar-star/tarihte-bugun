-- Tarihte Bugün | Yalnızca ziyaretçi analizleri
-- Reklam tabloları veya reklam arayüzleri bu dosyanın kapsamı dışındadır.
create table if not exists public.site_analytics_events (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  site_host text,
  page_path text not null check (char_length(page_path) <= 500),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 255),
  device_type text not null default 'unknown' check (device_type in ('mobile','tablet','desktop','unknown')),
  created_at timestamptz not null default now()
);
alter table public.site_analytics_events add column if not exists site_host text;
create index if not exists site_analytics_events_site_host_created_idx on public.site_analytics_events (site_host, created_at desc);
create index if not exists site_analytics_events_created_at_idx on public.site_analytics_events (created_at desc);
create index if not exists site_analytics_events_visitor_created_idx on public.site_analytics_events (visitor_id, created_at desc);
alter table public.site_analytics_events enable row level security;
drop policy if exists "analytics anonymous insert" on public.site_analytics_events;
create policy "analytics anonymous insert" on public.site_analytics_events
  for insert to anon, authenticated
  with check (visitor_id is not null and char_length(page_path) <= 500);
drop policy if exists "analytics admin read" on public.site_analytics_events;
create policy "analytics admin read" on public.site_analytics_events
  for select to authenticated
  using ((select private.has_role('admin'::text)));
grant insert on public.site_analytics_events to anon, authenticated;
grant select on public.site_analytics_events to authenticated;

create or replace function public.get_site_analytics(days integer default 30)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'pageviews', count(*),
    'visitors', count(distinct visitor_id),
    'top_pages', (
      select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb)
      from (
        select page_path, count(*) as views
        from public.site_analytics_events
        where site_host = '4mevsimsarkilar-star.github.io'
          and created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by page_path order by views desc limit 10
      ) p
    ),
    'daily_views', (
      select coalesce(jsonb_agg(to_jsonb(d) order by d.day), '[]'::jsonb)
      from (
        select (created_at at time zone 'Europe/Istanbul')::date as day,
               count(*) as views, count(distinct visitor_id) as visitors
        from public.site_analytics_events
        where site_host = '4mevsimsarkilar-star.github.io'
          and created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by (created_at at time zone 'Europe/Istanbul')::date
      ) d
    ),
    'top_sources', (
      select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (
        select coalesce(referrer_host, 'Doğrudan / bilinmiyor') as source, count(*) as visits
        from public.site_analytics_events
        where site_host = '4mevsimsarkilar-star.github.io'
          and created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by coalesce(referrer_host, 'Doğrudan / bilinmiyor')
        order by visits desc limit 10
      ) s
    ),
    'devices', (
      select coalesce(jsonb_agg(to_jsonb(v)), '[]'::jsonb)
      from (
        select device_type, count(*) as visits
        from public.site_analytics_events
        where site_host = '4mevsimsarkilar-star.github.io'
          and created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by device_type order by visits desc
      ) v
    )
  )
  from public.site_analytics_events
  where site_host = '4mevsimsarkilar-star.github.io'
    and created_at >= now() - make_interval(days => greatest(1, least(days, 365)));
$$;
revoke all on function public.get_site_analytics(integer) from public, anon;
grant execute on function public.get_site_analytics(integer) to authenticated;
