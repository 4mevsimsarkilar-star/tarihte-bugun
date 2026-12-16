-- Yazı reklamları: yalnızca metin, yönetici kontrollü ve tarih aralıklı yayın.
create table if not exists public.advertising_text_ads (
  id bigint generated always as identity primary key,
  headline text not null check (char_length(headline) between 2 and 180),
  body text not null default '' check (char_length(body) <= 1200),
  cta_label text check (cta_label is null or char_length(cta_label) <= 100),
  target_url text check (target_url is null or char_length(target_url) <= 1000),
  sort_order integer not null default 0,
  is_active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);
create index if not exists advertising_text_ads_rotation_idx
  on public.advertising_text_ads (is_active, sort_order, created_at desc);
alter table public.advertising_text_ads enable row level security;
drop policy if exists "public can view active text ads" on public.advertising_text_ads;
drop policy if exists "public can view active text ads" on public.advertising_text_ads;
drop policy if exists "text ads admin read" on public.advertising_text_ads;
drop policy if exists "public and admin can read text ads" on public.advertising_text_ads;
drop policy if exists "text ads admin insert" on public.advertising_text_ads;
drop policy if exists "text ads admin update" on public.advertising_text_ads;
drop policy if exists "text ads admin delete" on public.advertising_text_ads;
create policy "public and admin can read text ads" on public.advertising_text_ads
  for select to anon, authenticated
  using (
    (
      is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())
    )
    or (select private.has_role('admin'::text))
  );
create policy "text ads admin insert" on public.advertising_text_ads
  for insert to authenticated
  with check ((select private.has_role('admin'::text)));
create policy "text ads admin update" on public.advertising_text_ads
  for update to authenticated
  using ((select private.has_role('admin'::text)))
  with check ((select private.has_role('admin'::text)));
create policy "text ads admin delete" on public.advertising_text_ads
  for delete to authenticated
  using ((select private.has_role('admin'::text)));
grant select on public.advertising_text_ads to anon, authenticated;
grant insert, update, delete on public.advertising_text_ads to authenticated;

grant usage, select on sequence public.advertising_text_ads_id_seq to authenticated;
