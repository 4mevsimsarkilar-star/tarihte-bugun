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
        where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online')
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
        where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online')
          and created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by (created_at at time zone 'Europe/Istanbul')::date
      ) d
    ),
    'top_sources', (
      select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (
        select coalesce(referrer_host, 'Doğrudan / bilinmiyor') as source, count(*) as visits
        from public.site_analytics_events
        where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online')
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
        where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online')
          and created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by device_type order by visits desc
      ) v
    )
  )
  from public.site_analytics_events
  where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online')
    and created_at >= now() - make_interval(days => greatest(1, least(days, 365)));
$$;
revoke all on function public.get_site_analytics(integer) from public, anon;
grant execute on function public.get_site_analytics(integer) to authenticated;


-- Genişletilmiş anonim ölçümler
alter table public.site_analytics_events
  add column if not exists event_type text not null default 'pageview',
  add column if not exists session_id uuid,
  add column if not exists is_new_visitor boolean not null default false,
  add column if not exists duration_ms integer not null default 0,
  add column if not exists scroll_percent integer not null default 0,
  add column if not exists download_label text;

alter table public.site_analytics_events drop constraint if exists site_analytics_events_event_type_check;
alter table public.site_analytics_events add constraint site_analytics_events_event_type_check
  check (event_type in ('pageview','heartbeat','engagement','page_exit','download'));
alter table public.site_analytics_events drop constraint if exists site_analytics_events_duration_ms_check;
alter table public.site_analytics_events add constraint site_analytics_events_duration_ms_check check (duration_ms between 0 and 60000);
alter table public.site_analytics_events drop constraint if exists site_analytics_events_scroll_percent_check;
alter table public.site_analytics_events add constraint site_analytics_events_scroll_percent_check check (scroll_percent between 0 and 100);
create index if not exists site_analytics_events_type_created_idx on public.site_analytics_events (event_type, created_at desc);
create index if not exists site_analytics_events_session_idx on public.site_analytics_events (session_id, created_at desc);
create index if not exists site_analytics_events_visitor_type_idx on public.site_analytics_events (visitor_id, event_type, created_at desc);

create or replace function public.get_site_analytics(days integer default 30)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
with bounds as (
  select greatest(1, least(coalesce(days,30),365))::integer as days,
    now() - make_interval(days => greatest(1, least(coalesce(days,30),365))) as start_at,
    now() - make_interval(days => 2 * greatest(1, least(coalesce(days,30),365))) as previous_start
),
scoped as (
  select e.* from public.site_analytics_events e, bounds b
  where e.site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and e.created_at>=b.start_at
),
previous as (
  select e.* from public.site_analytics_events e, bounds b
  where e.site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and e.created_at>=b.previous_start and e.created_at<b.start_at
)
select jsonb_build_object(
  'pageviews',(select count(*) from scoped where event_type='pageview'),
  'visitors',(select count(distinct visitor_id) from scoped where event_type='pageview'),
  'new_visitors',(select count(distinct visitor_id) from scoped where event_type='pageview' and is_new_visitor),
  'returning_visitors',(select count(distinct visitor_id) from scoped where event_type='pageview' and not is_new_visitor),
  'sessions',(select count(distinct session_id) from scoped where event_type='pageview' and session_id is not null),
  'current_visitors',(select count(distinct visitor_id) from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='heartbeat' and created_at>=now()-interval '60 seconds'),
  'last_30m_visitors',(select count(distinct visitor_id) from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='pageview' and created_at>=now()-interval '30 minutes'),
  'live_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select page_path,count(distinct visitor_id) as visitors from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='heartbeat' and created_at>=now()-interval '60 seconds' group by page_path order by visitors desc limit 8) x),
  'daily_views',(select coalesce(jsonb_agg(to_jsonb(d) order by d.day),'[]'::jsonb) from (select (created_at at time zone 'Europe/Istanbul')::date as day,count(*) filter(where event_type='pageview') as views,count(distinct visitor_id) filter(where event_type='pageview') as visitors from scoped group by (created_at at time zone 'Europe/Istanbul')::date) d),
  'top_pages',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from (select page_path,count(*) as views from scoped where event_type='pageview' group by page_path order by views desc limit 10) p),
  'top_sources',(select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) from (select coalesce(referrer_host,'Doğrudan / bilinmiyor') as source,count(*) as visits from scoped where event_type='pageview' group by coalesce(referrer_host,'Doğrudan / bilinmiyor') order by visits desc limit 10) s),
  'devices',(select coalesce(jsonb_agg(to_jsonb(v)),'[]'::jsonb) from (select device_type,count(*) as visits from scoped where event_type='pageview' group by device_type order by visits desc) v),
  'hourly_visitors',(select coalesce(jsonb_agg(to_jsonb(h) order by h.hour),'[]'::jsonb) from (select extract(hour from created_at at time zone 'Europe/Istanbul')::integer as hour,count(distinct visitor_id) as visitors from scoped where event_type='pageview' group by 1) h),
  'weekday_visitors',(select coalesce(jsonb_agg(to_jsonb(w) order by w.weekday),'[]'::jsonb) from (select extract(isodow from created_at at time zone 'Europe/Istanbul')::integer as weekday,count(distinct visitor_id) as visitors from scoped where event_type='pageview' group by 1) w),
  'avg_reading_seconds',coalesce((select round(sum(duration_ms)::numeric/1000/nullif(count(distinct session_id),0),1) from scoped where event_type='engagement'),0),
  'avg_scroll_percent',coalesce((select round(avg(scroll_percent)::numeric,1) from scoped where event_type='engagement' and scroll_percent>0),0),
  'exit_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select page_path,count(*) as exits from scoped where event_type='page_exit' group by page_path order by exits desc limit 10) x),
  'downloads',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select coalesce(download_label,'Dosya') as file,count(*) as downloads from scoped where event_type='download' group by coalesce(download_label,'Dosya') order by downloads desc limit 10) x),
  'previous_pageviews',(select count(*) from previous where event_type='pageview'),
  'previous_visitors',(select count(distinct visitor_id) from previous where event_type='pageview'),
  'growth_pageviews',case when (select count(*) from previous where event_type='pageview')=0 then null else round(100.0*((select count(*) from scoped where event_type='pageview')-(select count(*) from previous where event_type='pageview'))/nullif((select count(*) from previous where event_type='pageview'),0),1) end,
  'growth_visitors',case when (select count(distinct visitor_id) from previous where event_type='pageview')=0 then null else round(100.0*((select count(distinct visitor_id) from scoped where event_type='pageview')-(select count(distinct visitor_id) from previous where event_type='pageview'))/nullif((select count(distinct visitor_id) from previous where event_type='pageview'),0),1) end
);
$$;

revoke all on function public.get_site_analytics(integer) from anon;
grant execute on function public.get_site_analytics(integer) to authenticated;


-- Tarayıcı dili ve canlı kaynak dağılımı
alter table public.site_analytics_events add column if not exists language text not null default 'und';
alter table public.site_analytics_events drop constraint if exists site_analytics_events_language_check;
alter table public.site_analytics_events add constraint site_analytics_events_language_check check (char_length(language) <= 35);
create index if not exists site_analytics_events_language_idx on public.site_analytics_events (language, created_at desc);

-- Not: Üretimdeki get_site_analytics fonksiyonu bu alanları da döndürür.
-- languages: event_type='pageview' kayıtlarının language alanına göre gruplanması.
-- live_sources: son 30 dakikadaki pageview kayıtlarının referrer_host alanına göre gruplanması.


-- Son sürüm: canlı kaynaklar ve tarayıcı dili raporları
create or replace function public.get_site_analytics(days integer default 30)
returns jsonb language sql stable security invoker set search_path = ''
as $$
with b as (
 select greatest(1,least(coalesce(days,30),365))::integer n,
 now()-make_interval(days=>greatest(1,least(coalesce(days,30),365))) s,
 now()-make_interval(days=>2*greatest(1,least(coalesce(days,30),365))) p
),
a as (select e.* from public.site_analytics_events e,b where e.site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and e.created_at>=b.s),
old as (select e.* from public.site_analytics_events e,b where e.site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and e.created_at>=b.p and e.created_at<b.s)
select jsonb_build_object(
 'pageviews',(select count(*) from a where event_type='pageview'),
 'visitors',(select count(distinct visitor_id) from a where event_type='pageview'),
 'new_visitors',(select count(distinct visitor_id) from a where event_type='pageview' and is_new_visitor),
 'returning_visitors',(select count(distinct visitor_id) from a where event_type='pageview' and not is_new_visitor),
 'sessions',(select count(distinct session_id) from a where event_type='pageview' and session_id is not null),
 'current_visitors',(select count(distinct visitor_id) from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='heartbeat' and created_at>=now()-interval '60 seconds'),
 'last_30m_visitors',(select count(distinct visitor_id) from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='pageview' and created_at>=now()-interval '30 minutes'),
 'live_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select page_path,count(distinct visitor_id) visitors from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='heartbeat' and created_at>=now()-interval '60 seconds' group by page_path order by visitors desc limit 8) x),
 'live_sources',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select coalesce(referrer_host,'Doğrudan / bilinmiyor') source,count(distinct visitor_id) visitors from public.site_analytics_events where site_host in ('4mevsimsarkilar-star.github.io','tarihtebugun.online','www.tarihtebugun.online') and event_type='pageview' and created_at>=now()-interval '30 minutes' group by coalesce(referrer_host,'Doğrudan / bilinmiyor') order by visitors desc limit 8) x),
 'daily_views',(select coalesce(jsonb_agg(to_jsonb(d) order by d.day),'[]'::jsonb) from (select (created_at at time zone 'Europe/Istanbul')::date day,count(*) filter(where event_type='pageview') views,count(distinct visitor_id) filter(where event_type='pageview') visitors from a group by (created_at at time zone 'Europe/Istanbul')::date) d),
 'top_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select page_path,count(*) views from a where event_type='pageview' group by page_path order by views desc limit 10) x),
 'top_sources',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select coalesce(referrer_host,'Doğrudan / bilinmiyor') source,count(*) visits from a where event_type='pageview' group by coalesce(referrer_host,'Doğrudan / bilinmiyor') order by visits desc limit 10) x),
 'devices',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select device_type,count(*) visits from a where event_type='pageview' group by device_type order by visits desc) x),
 'languages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select language,count(*) visits from a where event_type='pageview' group by language order by visits desc limit 10) x),
 'hourly_visitors',(select coalesce(jsonb_agg(to_jsonb(x) order by x.hour),'[]'::jsonb) from (select extract(hour from created_at at time zone 'Europe/Istanbul')::integer hour,count(distinct visitor_id) visitors from a where event_type='pageview' group by 1) x),
 'weekday_visitors',(select coalesce(jsonb_agg(to_jsonb(x) order by x.weekday),'[]'::jsonb) from (select extract(isodow from created_at at time zone 'Europe/Istanbul')::integer weekday,count(distinct visitor_id) visitors from a where event_type='pageview' group by 1) x),
 'avg_reading_seconds',coalesce((select round(sum(duration_ms)::numeric/1000/nullif(count(distinct session_id),0),1) from a where event_type='engagement'),0),
 'avg_scroll_percent',coalesce((select round(avg(scroll_percent)::numeric,1) from a where event_type='engagement' and scroll_percent>0),0),
 'exit_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select page_path,count(*) exits from a where event_type='page_exit' group by page_path order by exits desc limit 10) x),
 'downloads',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select coalesce(download_label,'Dosya') file,count(*) downloads from a where event_type='download' group by coalesce(download_label,'Dosya') order by downloads desc limit 10) x),
 'previous_pageviews',(select count(*) from old where event_type='pageview'),
 'previous_visitors',(select count(distinct visitor_id) from old where event_type='pageview'),
 'growth_pageviews',case when (select count(*) from old where event_type='pageview')=0 then null else round(100.0*((select count(*) from a where event_type='pageview')-(select count(*) from old where event_type='pageview'))/nullif((select count(*) from old where event_type='pageview'),0),1) end,
 'growth_visitors',case when (select count(distinct visitor_id) from old where event_type='pageview')=0 then null else round(100.0*((select count(distinct visitor_id) from a where event_type='pageview')-(select count(distinct visitor_id) from old where event_type='pageview'))/nullif((select count(distinct visitor_id) from old where event_type='pageview'),0),1) end
);
$$;
revoke all on function public.get_site_analytics(integer) from anon;
grant execute on function public.get_site_analytics(integer) to authenticated;
