-- Tarihte Bugün | Reklam ve İş Birliği Merkezi
-- Bu dosya yalnızca geliştirme dalında hazırlanmıştır.
-- Canlı Supabase veritabanına uygulanmamıştır.
-- Uygulamadan önce gözden geçirilmeli ve yedekleme teyit edilmelidir.

create table if not exists public.site_analytics_events (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  page_path text not null check (char_length(page_path) <= 500),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 255),
  device_type text not null default 'unknown' check (device_type in ('mobile','tablet','desktop','unknown')),
  created_at timestamptz not null default now()
);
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

create table if not exists public.advertising_profile (
  id integer primary key default 1 check (id = 1),
  headline text not null default 'Tarihe tanıklık edenlerin gazetesi.',
  introduction text not null default 'Markanızı kültür, tarih ve bilgiyle buluşturun.',
  contact_email text,
  monthly_visitors bigint,
  monthly_pageviews bigint,
  metrics_period text,
  metrics_updated_at timestamptz,
  is_published boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.advertising_profile (id) values (1) on conflict (id) do nothing;
alter table public.advertising_profile enable row level security;
drop policy if exists "published advertising profile is public" on public.advertising_profile;
drop policy if exists "advertising profile admin manage" on public.advertising_profile;
drop policy if exists "advertising profile read" on public.advertising_profile;
drop policy if exists "advertising profile admin update" on public.advertising_profile;
create policy "advertising profile read" on public.advertising_profile
  for select to anon, authenticated
  using (is_published or (select private.has_role('admin'::text)));
create policy "advertising profile admin update" on public.advertising_profile
  for update to authenticated
  using ((select private.has_role('admin'::text)))
  with check ((select private.has_role('admin'::text)));

create table if not exists public.advertising_slots (
  id bigint generated always as identity primary key,
  slot_key text not null unique,
  title text not null,
  description text not null default '',
  weekly_price numeric(12,2),
  monthly_price numeric(12,2),
  is_active boolean not null default true,
  show_publicly boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  check (weekly_price is null or weekly_price >= 0),
  check (monthly_price is null or monthly_price >= 0)
);
insert into public.advertising_slots (slot_key,title,description,sort_order) values
 ('homepage-banner','Ana Sayfa Yazılı Reklam Alanı','Ana sayfada yalnızca metin olarak yayımlanan reklam.',1),
 ('section-banner','Bölüm İçi Yazılı Reklam','İçerik bölümleri arasında yalnızca metin olarak yayımlanan reklam.',2),
 ('sponsored-story','Sponsorlu Yazı','Açıkça sponsorlu olarak etiketlenen yazılı tanıtım içeriği.',3)
on conflict (slot_key) do nothing;
alter table public.advertising_slots enable row level security;
drop policy if exists "public can view active advertising slots" on public.advertising_slots;
drop policy if exists "advertising slots admin manage" on public.advertising_slots;
drop policy if exists "advertising slots read" on public.advertising_slots;
drop policy if exists "advertising slots admin insert" on public.advertising_slots;
drop policy if exists "advertising slots admin update" on public.advertising_slots;
drop policy if exists "advertising slots admin delete" on public.advertising_slots;
create policy "advertising slots read" on public.advertising_slots
  for select to anon, authenticated
  using ((is_active and show_publicly) or (select private.has_role('admin'::text)));
create policy "advertising slots admin insert" on public.advertising_slots
  for insert to authenticated
  with check ((select private.has_role('admin'::text)));
create policy "advertising slots admin update" on public.advertising_slots
  for update to authenticated
  using ((select private.has_role('admin'::text)))
  with check ((select private.has_role('admin'::text)));
create policy "advertising slots admin delete" on public.advertising_slots
  for delete to authenticated
  using ((select private.has_role('admin'::text)));

create table if not exists public.advertising_inquiries (
  id bigint generated always as identity primary key,
  company_name text not null check (char_length(company_name) between 2 and 160),
  contact_name text not null check (char_length(contact_name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text check (phone is null or char_length(phone) <= 40),
  slot_key text,
  duration text,
  message text not null default '' check (char_length(message) <= 3000),
  status text not null default 'new' check (status in ('new','contacted','quoted','accepted','declined','closed')),
  created_at timestamptz not null default now()
);
create index if not exists advertising_inquiries_created_at_idx on public.advertising_inquiries (created_at desc);
alter table public.advertising_inquiries enable row level security;
drop policy if exists "public can submit advertising inquiry" on public.advertising_inquiries;
drop policy if exists "advertising inquiries admin manage" on public.advertising_inquiries;
drop policy if exists "advertising inquiries admin read" on public.advertising_inquiries;
drop policy if exists "advertising inquiries admin update" on public.advertising_inquiries;
drop policy if exists "advertising inquiries admin delete" on public.advertising_inquiries;
create policy "public can submit advertising inquiry" on public.advertising_inquiries
  for insert to anon, authenticated
  with check (
    char_length(company_name) between 2 and 160
    and char_length(contact_name) between 2 and 120
    and char_length(email) between 3 and 254
    and char_length(message) <= 3000
  );
create policy "advertising inquiries admin read" on public.advertising_inquiries
  for select to authenticated
  using ((select private.has_role('admin'::text)));
create policy "advertising inquiries admin update" on public.advertising_inquiries
  for update to authenticated
  using ((select private.has_role('admin'::text)))
  with check ((select private.has_role('admin'::text)));
create policy "advertising inquiries admin delete" on public.advertising_inquiries
  for delete to authenticated
  using ((select private.has_role('admin'::text)));

-- Yönetici için ham kayıtları dışarı açmadan toplu analiz sunar.
create or replace function public.get_advertising_analytics(days integer default 30)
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
        where created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by page_path order by views desc limit 8
      ) p
    ),
    'daily_views', (
      select coalesce(jsonb_agg(to_jsonb(d) order by d.day), '[]'::jsonb)
      from (
        select created_at::date as day, count(*) as views
        from public.site_analytics_events
        where created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by created_at::date
      ) d
    ),
    'top_sources', (
      select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb)
      from (
        select coalesce(referrer_host, 'Doğrudan / bilinmiyor') as source, count(*) as visits
        from public.site_analytics_events
        where created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by coalesce(referrer_host, 'Doğrudan / bilinmiyor')
        order by visits desc limit 8
      ) s
    ),
    'devices', (
      select coalesce(jsonb_agg(to_jsonb(v)), '[]'::jsonb)
      from (
        select device_type, count(*) as visits
        from public.site_analytics_events
        where created_at >= now() - make_interval(days => greatest(1, least(days, 365)))
        group by device_type order by visits desc
      ) v
    )
  )
  from public.site_analytics_events
  where created_at >= now() - make_interval(days => greatest(1, least(days, 365)));
$$;
revoke all on function public.get_advertising_analytics(integer) from public, anon;
grant execute on function public.get_advertising_analytics(integer) to authenticated;

grant insert on public.site_analytics_events to anon, authenticated;
grant select on public.site_analytics_events to authenticated;
grant select on public.advertising_profile to anon, authenticated;
grant insert, update, select on public.advertising_profile to authenticated;
grant select on public.advertising_slots to anon, authenticated;
grant insert, update, delete, select on public.advertising_slots to authenticated;
grant insert on public.advertising_inquiries to anon, authenticated;
grant select, update on public.advertising_inquiries to authenticated;
