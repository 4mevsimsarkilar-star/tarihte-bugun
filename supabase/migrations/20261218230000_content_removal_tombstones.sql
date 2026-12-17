alter table public.content_removals
  add column if not exists discovery_key text;

create unique index if not exists content_removals_discovery_key_uidx
  on public.content_removals (discovery_key)
  where discovery_key is not null;

-- Preserve a small tombstone for removed automated discoveries so the
-- daily discovery job does not silently recreate an editor-deleted story.
insert into public.content_removals (event_id, issue_date, reason, discovery_key)
select id, event_date,
       'Yönetici tarafından kalıcı olarak silindi (önceden yayından kaldırılmış kayıt).',
       discovery_key
from public.historical_events
where is_suppressed = true
  and discovery_key is not null
on conflict (discovery_key) where discovery_key is not null do nothing;

-- Remove associated archive imagery and then physically delete suppressed
-- historical event rows. event_sources is removed by its ON DELETE CASCADE FK.
delete from public.archive_items
where event_id in (
  select id from public.historical_events where is_suppressed = true
);

delete from public.historical_events
where is_suppressed = true;
