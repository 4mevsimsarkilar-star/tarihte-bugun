create or replace function public.get_site_analytics(days integer default 30)
returns jsonb
language sql
stable
set search_path to ''
as $function$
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
 'daily_views',(select coalesce(jsonb_agg(to_jsonb(d) order by d.day),'[]'::jsonb) from (select (created_at at time zone 'Europe/Istanbul')::date as day,count(*) filter(where event_type='pageview') views,count(distinct visitor_id) filter(where event_type='pageview') visitors from a group by (created_at at time zone 'Europe/Istanbul')::date) d),
 'top_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select page_path,count(*) views from a where event_type='pageview' group by page_path order by views desc limit 10) x),
 'top_sources',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select coalesce(referrer_host,'Doğrudan / bilinmiyor') source,count(*) visits from a where event_type='pageview' group by coalesce(referrer_host,'Doğrudan / bilinmiyor') order by visits desc limit 10) x),
 'devices',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select device_type,count(*) visits from a where event_type='pageview' group by device_type order by visits desc) x),
 'languages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select language,count(*) visits from a where event_type='pageview' group by language order by visits desc limit 10) x),
 'hourly_visitors',(select coalesce(jsonb_agg(to_jsonb(x) order by x.hour),'[]'::jsonb) from (select extract(hour from created_at at time zone 'Europe/Istanbul')::integer as hour,count(distinct visitor_id) visitors from a where event_type='pageview' group by 1) x),
 'weekday_visitors',(select coalesce(jsonb_agg(to_jsonb(x) order by x.weekday),'[]'::jsonb) from (select extract(isodow from created_at at time zone 'Europe/Istanbul')::integer as weekday,count(distinct visitor_id) visitors from a where event_type='pageview' group by 1) x),
 'avg_reading_seconds',coalesce((select round(sum(duration_ms)::numeric/1000/nullif(count(distinct session_id),0),1) from a where event_type='engagement'),0),
 'avg_scroll_percent',coalesce((select round(avg(scroll_percent)::numeric,1) from a where event_type='engagement' and scroll_percent>0),0),
 'exit_pages',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
   select normalized_path as page_path,count(*) as exits
   from (
     select case
       when site_host='4mevsimsarkilar-star.github.io' and page_path like '/tarihte-bugun%' then coalesce(nullif(substr(page_path,15),''),'/')
       when page_path='/index.html' then '/'
       else page_path
     end as normalized_path
     from a
     where event_type='page_exit' and created_at >= timestamptz '2026-12-19 22:38:53.499933+00'
   ) paths
   where normalized_path not in ('/auth.html','/gonderi.html','/admin.html','/admin-login.html','/analytics-dashboard.html','/customer-report.html','/uye-paneli.html','/logo-onizleme.html')
   group by normalized_path order by exits desc limit 10
 ) x),
 'downloads',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (select coalesce(download_label,'Dosya') file,count(*) downloads from a where event_type='download' group by coalesce(download_label,'Dosya') order by downloads desc limit 10) x),
 'previous_pageviews',(select count(*) from old where event_type='pageview'),
 'previous_visitors',(select count(distinct visitor_id) from old where event_type='pageview'),
 'growth_pageviews',case when (select count(*) from old where event_type='pageview')=0 then null else round(100.0*((select count(*) from a where event_type='pageview')-(select count(*) from old where event_type='pageview'))/nullif((select count(*) from old where event_type='pageview'),0),1) end,
 'growth_visitors',case when (select count(distinct visitor_id) from old where event_type='pageview')=0 then null else round(100.0*((select count(distinct visitor_id) from a where event_type='pageview')-(select count(distinct visitor_id) from old where event_type='pageview'))/nullif((select count(distinct visitor_id) from old where event_type='pageview'),0),1) end
);
$function$;