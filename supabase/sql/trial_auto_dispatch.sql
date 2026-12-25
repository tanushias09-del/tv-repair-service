create extension if not exists pgcrypto;

-- 1. Technician Attendance (Active / Inactive)
create table if not exists public.tech_attendance (
  tech_id text primary key,
  tech_name text not null,
  tech_phone text not null default '',
  attendance_date date not null default current_date,
  is_active boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 2. Round-Robin Pointer
create table if not exists public.dispatch_state (
  id int primary key default 1,
  rr_pointer int not null default 0
);
insert into public.dispatch_state (id, rr_pointer)
values (1, 0)
on conflict (id) do nothing;

-- 3. Assigned Leads + Call Confirmation Lock
create table if not exists public.lead_assignments (
  id bigserial primary key,
  lead_id text not null unique,
  tech_id text not null,
  customer_name text,
  phone text,
  area text,
  tv_brand text,
  issue text,
  call_status text not null default 'PENDING', -- PENDING | VISIT_CONFIRMED | NOT_CONNECTED
  call_updated_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. OneSignal Push Outbox (admin & tech_<id>)
create table if not exists public.push_outbox (
  id bigserial primary key,
  target_external_id text not null,
  title text not null,
  body text not null,
  sent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Auto-Assign Function (Only today's ACTIVE technicians)
create or replace function public.auto_assign_trial_leads()
returns int
language plpgsql
as $$
declare
  v_lead record;
  v_techs text[];
  v_count int;
  v_ptr int;
  v_tech_id text;
  v_done int := 0;
begin
  select array_agg(tech_id order by tech_id)
    into v_techs
  from public.tech_attendance
  where is_active = true
    and attendance_date = current_date;

  v_count := coalesce(array_length(v_techs, 1), 0);
  if v_count = 0 then
    return 0;
  end if;

  select rr_pointer into v_ptr
  from public.dispatch_state
  where id = 1
  for update;

  for v_lead in
    select id, customer_name, phone, area, tv_brand, tv_service, tv_problem
    from public.insta_leads
    where coalesce(status, 'new') = 'new'
    order by id asc
  loop
    v_tech_id := v_techs[(mod(v_ptr, v_count) + 1)];
    v_ptr := mod(v_ptr + 1, v_count);

    update public.insta_leads
       set status = 'assigned'
     where id = v_lead.id;

    insert into public.lead_assignments (
      lead_id, tech_id, customer_name, phone, area, tv_brand, issue
    ) values (
      v_lead.id::text,
      v_tech_id,
      v_lead.customer_name,
      v_lead.phone,
      v_lead.area,
      v_lead.tv_brand,
      concat_ws(' - ', v_lead.tv_service, v_lead.tv_problem)
    )
    on conflict (lead_id) do nothing;

    insert into public.push_outbox (target_external_id, title, body)
    values
      ('admin', 'Lead Assigned', format('Lead #%s -> %s (%s)', v_lead.id, v_tech_id, coalesce(v_lead.customer_name, 'Customer'))),
      ('tech_' || v_tech_id, 'New Lead Assigned', format('Lead #%s: %s (%s)', v_lead.id, coalesce(v_lead.customer_name, 'Customer'), coalesce(v_lead.phone, '')));

    v_done := v_done + 1;
  end loop;

  update public.dispatch_state set rr_pointer = v_ptr where id = 1;
  return v_done;
end;
$$;

-- 6. Background Cron (Screen off ho tab bhi har 1 min chalega; pg_cron enabled ho toh)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'no1tv-trial-auto-dispatch';

    perform cron.schedule(
      'no1tv-trial-auto-dispatch',
      '* * * * *',
      'select public.auto_assign_trial_leads();'
    );
  end if;
end $$;
