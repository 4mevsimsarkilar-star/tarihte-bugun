create or replace function public.publish_next_daily_archive_item(
  p_date date,
  p_section_key text
)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  chosen public.daily_archive%rowtype;
  existing public.daily_content%rowtype;
  target_id bigint;
  target_issue_id bigint;
  replace_suppressed_slot boolean := false;
begin
  if p_date is null or p_section_key is null then
    raise exception 'Tarih ve bölüm zorunludur.';
  end if;

  if p_section_key <> all (array[
    'quote','poem','riddle','joke','recipe','proverb',
    'daily_word','discover','fact','music','boy_names','girl_names'
  ]) then
    raise exception 'Desteklenmeyen günlük yayın bölümü: %', p_section_key;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_date::text || '|' || p_section_key, 0)
  );

  insert into public.issues (issue_date, title, status)
  values (p_date, 'Tarihte Bugün', 'draft')
  on conflict (issue_date) do nothing;

  select id into target_issue_id
  from public.issues
  where issue_date = p_date;

  select * into existing
  from public.daily_content
  where content_date = p_date and section_key = p_section_key
  for update;

  if found then
    -- Upcoming suppressed archive rows are placeholders, not final publications.
    -- Replace them from daily_archive instead of treating them as completed slots.
    replace_suppressed_slot :=
      existing.status = 'archived'
      and coalesce(existing.is_suppressed, false) = true
      and p_date > (now() at time zone 'Europe/Istanbul')::date;

    if not replace_suppressed_slot then
      update public.daily_content
      set issue_id = target_issue_id
      where id = existing.id
        and issue_id is distinct from target_issue_id;

      return jsonb_build_object(
        'ok',true,'skipped',true,'reason','date_already_has_record',
        'date',p_date,'section',p_section_key,'issue_id',target_issue_id
      );
    end if;
  end if;

  select * into chosen
  from public.daily_archive a
  where a.section_key = p_section_key
    and a.status = 'ready'
    and not exists (
      select 1 from public.daily_content d
      where d.section_key = a.section_key
        and d.content_date <= (a.created_at at time zone 'Europe/Istanbul')::date
        and d.status = 'published'
        and d.is_suppressed = false
        and md5(coalesce(d.section_key,'') || '|' || coalesce(d.title,'') || '|' || coalesce(d.body,'')) = a.content_hash
    )
  order by a.usage_count asc, a.created_at asc, a.id asc
  for update skip locked
  limit 1;

  if not found then
    select * into chosen
    from public.daily_archive a
    where a.section_key = p_section_key
      and a.status = 'published'
      and not exists (
        select 1 from public.daily_content d
        where d.section_key = a.section_key
          and d.content_date <= (a.created_at at time zone 'Europe/Istanbul')::date
          and d.status = 'published'
          and d.is_suppressed = false
          and md5(coalesce(d.section_key,'') || '|' || coalesce(d.title,'') || '|' || coalesce(d.body,'')) = a.content_hash
      )
    order by a.usage_count asc, a.last_published_at asc nulls first, a.id asc
    for update skip locked
    limit 1;
  end if;

  if not found then
    return jsonb_build_object(
      'ok',true,'skipped',true,'reason','no_eligible_content',
      'date',p_date,'section',p_section_key,'issue_id',target_issue_id
    );
  end if;

  if replace_suppressed_slot then
    update public.daily_content
    set issue_id = target_issue_id,
        title = chosen.title,
        body = chosen.body,
        extra_text = chosen.extra_text,
        source_url = chosen.source_url,
        media_url = chosen.media_url,
        status = 'published',
        is_suppressed = false,
        sort_order = 0,
        updated_at = now()
    where id = existing.id
    returning id into target_id;
  else
    insert into public.daily_content
      (content_date,issue_id,section_key,title,body,extra_text,source_url,media_url,status,is_suppressed,sort_order,created_at,updated_at)
    values
      (p_date,target_issue_id,chosen.section_key,chosen.title,chosen.body,chosen.extra_text,chosen.source_url,chosen.media_url,'published',false,0,now(),now())
    returning id into target_id;
  end if;

  update public.daily_archive
  set status = 'published',
      used_at = coalesce(used_at,now()),
      last_published_at = now(),
      published_on_date = p_date,
      usage_count = usage_count + 1,
      updated_at = now()
  where id = chosen.id;

  return jsonb_build_object(
    'ok',true,
    'created',not replace_suppressed_slot,
    'replaced_suppressed_slot',replace_suppressed_slot,
    'date',p_date,
    'section',p_section_key,
    'issue_id',target_issue_id,
    'archive_id',chosen.id,
    'daily_content_id',target_id,
    'title',chosen.title,
    'usage_count',chosen.usage_count + 1
  );
end;
$function$;
