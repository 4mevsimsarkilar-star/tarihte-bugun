-- Queue the next bounded discovery batch without exposing the cron secret.
create or replace function public.queue_tarihte_bugun_discovery_batch(
  p_date date,
  p_offset integer,
  p_limit integer,
  p_run_id bigint
) returns bigint
language plpgsql
security invoker
set search_path = public, net, pg_temp
as $$
declare
  v_secret text;
  v_request_id bigint;
begin
  if p_offset < 0 or p_limit < 1 or p_limit > 20 then
    raise exception 'Invalid discovery batch offset/limit';
  end if;

  select cron_secret into strict v_secret
  from public.automation_control
  where singleton = true;

  select net.http_post(
    url := 'https://milxvgtcxyfeowhfhvej.supabase.co/functions/v1/tarihte-bugun-discovery',
    body := jsonb_build_object(
      'cron_secret', v_secret,
      'date', p_date::text,
      'offset', p_offset,
      'limit', p_limit,
      'run_id', p_run_id
    ),
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 55000
  ) into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function public.queue_tarihte_bugun_discovery_batch(date,integer,integer,bigint)
  from public, anon, authenticated;
grant execute on function public.queue_tarihte_bugun_discovery_batch(date,integer,integer,bigint)
  to service_role;
