alter table public.students
  add column gr_no text not null default '',
  add column mother_name text not null default '',
  add column category text not null default '',
  add column previous_school text not null default '',
  add column pen text not null default '',
  add column apaar_id text not null default '';
create unique index students_gr_no_key on public.students (school_id, gr_no) where gr_no <> '';

alter table public.enrollments
  add column result text not null default '' check (result in ('', 'passed', 'detained', 'left'));

-- p_outcome: promote | detain | left. Students already placed in the target year are skipped.
create or replace function public.promote_students(
  p_ids uuid[], p_from_year uuid, p_outcome text,
  p_to_year uuid default null, p_to_class uuid default null, p_to_section uuid default null
) returns integer language plpgsql security invoker set search_path = public as $$
declare
  e public.enrollments;
  v_count integer := 0;
begin
  if not public.is_school_admin() then raise exception 'Only a school admin can promote students'; end if;
  if p_outcome is null or p_outcome not in ('promote', 'detain', 'left') then raise exception 'Unknown outcome'; end if;
  if p_outcome <> 'left' and (p_to_year is null or p_to_year = p_from_year) then
    raise exception 'Choose a different academic year to move into';
  end if;
  if p_outcome = 'promote' and p_to_class is null then raise exception 'Choose the new class'; end if;
  if p_to_section is not null and not exists (
    select 1 from sections where id = p_to_section and class_id = p_to_class) then
    raise exception 'That section does not belong to the class';
  end if;

  for e in select en.* from enrollments en join students s on s.id = en.student_id
           where en.student_id = any(p_ids) and en.academic_year_id = p_from_year and s.status = 'active'
  loop
    continue when p_outcome <> 'left' and exists (
      select 1 from enrollments where student_id = e.student_id and academic_year_id = p_to_year);
    update enrollments set result = case p_outcome when 'promote' then 'passed'
      when 'detain' then 'detained' else 'left' end where id = e.id;
    if p_outcome = 'left' then
      update students set status = 'left' where id = e.student_id;
    else
      insert into enrollments (school_id, student_id, academic_year_id, class_id, section_id)
      values (e.school_id, e.student_id, p_to_year,
              case when p_outcome = 'promote' then p_to_class else e.class_id end,
              case when p_outcome = 'promote' then p_to_section else e.section_id end);
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;
grant execute on function public.promote_students(uuid[], uuid, text, uuid, uuid, uuid) to authenticated;

-- Nobody can lock themselves out or change their own role; user changes are audited.
create or replace function public.guard_own_profile()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user = 'authenticated' and old.user_id = auth.uid()
     and (new.active is distinct from old.active or new.role is distinct from old.role) then
    raise exception 'You cannot deactivate yourself or change your own role';
  end if;
  return new;
end $$;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_own_profile();
create trigger trg_profiles_audit after update on public.profiles
  for each row execute function public.audit_change();

create or replace function public.import_students(p_rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  r jsonb;
  v_school uuid := public.current_school_id();
  v_year uuid;
  v_class uuid;
  v_section uuid;
  v_student uuid;
  v_row text;
  v_count integer := 0;
begin
  if v_school is null then
    raise exception 'No active school';
  end if;

  select id into v_year from public.academic_years
  where school_id = v_school and is_current limit 1;

  for r in select * from jsonb_array_elements(p_rows) loop
    v_row := r->>'rowNumber';
    v_class := null;
    v_section := null;

    if coalesce(trim(r->>'class_name'), '') <> '' then
      if v_year is null then
        raise exception 'Set a current academic year before importing classes';
      end if;
      select id into v_class from public.classes
      where school_id = v_school and lower(trim(name)) = lower(trim(r->>'class_name')) limit 1;
      if v_class is null then
        raise exception 'Row %: unknown class "%"', v_row, r->>'class_name';
      end if;
    end if;

    if coalesce(trim(r->>'section_name'), '') <> '' then
      select id into v_section from public.sections
      where school_id = v_school and class_id = v_class
        and lower(trim(name)) = lower(trim(r->>'section_name')) limit 1;
      if v_section is null then
        raise exception 'Row %: unknown section "%" for this class', v_row, r->>'section_name';
      end if;
    end if;

    insert into public.students (school_id, admission_no, first_name, middle_name,
      last_name, gender, dob, address, phone, admission_date,
      gr_no, mother_name, category, previous_school, pen, apaar_id)
    values (v_school, r->>'admission_no', r->>'first_name', coalesce(r->>'middle_name', ''),
      coalesce(r->>'last_name', ''), coalesce(r->>'gender', ''), (r->>'dob')::date,
      coalesce(r->>'address', ''), coalesce(r->>'phone', ''), (r->>'admission_date')::date,
      coalesce(r->>'gr_no', ''), coalesce(r->>'mother_name', ''), coalesce(r->>'category', ''), coalesce(r->>'previous_school', ''), coalesce(r->>'pen', ''), coalesce(r->>'apaar_id', ''))
    returning id into v_student;

    if v_class is not null then
      insert into public.enrollments (school_id, student_id, academic_year_id, class_id, section_id, roll_no)
      values (v_school, v_student, v_year, v_class, v_section, coalesce(r->>'roll_no', ''));
    end if;

    if coalesce(trim(r->>'guardian_name'), '') <> '' then
      insert into public.guardians (school_id, student_id, name, relation, phone)
      values (v_school, v_student, r->>'guardian_name',
        coalesce(r->>'guardian_relation', 'Parent'), coalesce(r->>'guardian_phone', ''));
    end if;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

