-- Optional trip day for an expense. NULL means the expense covers the whole trip.
alter table public.budget_entries add column day date;

-- Writes to this table are granted per column.
grant insert (day), update (day) on table public.budget_entries to authenticated;

-- Expenses live outside the itinerary snapshot, so a change of trip dates must move them too.
-- Use the same rule as activities (changeDateRangeOperations): keep the position in the trip when
-- the dates shift, and keep the calendar date, limited to the new range, when the trip is resized.
create or replace function public.sync_plan_dates_from_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_days jsonb := new.state->'days';
  v_old_ids text[];
  v_new_ids text[];
begin
  if jsonb_typeof(v_days) = 'array' and jsonb_array_length(v_days) > 0 then
    update public.plans
    set start_date = (v_days->0->>'id')::date,
        end_date = (v_days -> (jsonb_array_length(v_days) - 1) ->> 'id')::date
    where id = new.plan_id;

    select array_agg(item->>'id' order by position) into v_new_ids
    from jsonb_array_elements(v_days) with ordinality as days(item, position);

    if jsonb_typeof(old.state->'days') = 'array' then
      select array_agg(item->>'id' order by position) into v_old_ids
      from jsonb_array_elements(old.state->'days') with ordinality as days(item, position);
    end if;

    if v_old_ids is not null and v_old_ids <> v_new_ids then
      if cardinality(v_old_ids) = cardinality(v_new_ids) then
        update public.budget_entries entry
        set day = moved.new_id::date
        from unnest(v_old_ids, v_new_ids) as moved(old_id, new_id)
        where entry.plan_id = new.plan_id
          and to_char(entry.day, 'YYYY-MM-DD') = moved.old_id
          and moved.old_id <> moved.new_id;
      else
        update public.budget_entries entry
        set day = case
          when entry.day < v_new_ids[1]::date then v_new_ids[1]::date
          else v_new_ids[cardinality(v_new_ids)]::date
        end
        where entry.plan_id = new.plan_id
          and entry.day is not null
          and to_char(entry.day, 'YYYY-MM-DD') <> all (v_new_ids);
      end if;
    end if;
  end if;

  return new;
end;
$$;
