-- Keep the exact event candidate set stable across queued discovery batches.
-- Without a snapshot, each batch can re-fetch feeds whose responses may change,
-- causing later offsets to skip or repeat historical events.
alter table public.automation_runs
  add column if not exists candidate_items jsonb;
