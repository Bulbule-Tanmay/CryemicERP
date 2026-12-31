-- Both functions are SECURITY INVOKER, so existing RLS policies still apply.

-- Imports students, enrollments and guardians in one transaction.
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
      last_name, gender, dob, address, phone, admission_date)
    values (v_school, r->>'admission_no', r->>'first_name', coalesce(r->>'middle_name', ''),
      coalesce(r->>'last_name', ''), coalesce(r->>'gender', ''), (r->>'dob')::date,
      coalesce(r->>'address', ''), coalesce(r->>'phone', ''), (r->>'admission_date')::date)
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

-- Aggregated in SQL so the API row limit cannot truncate the numbers.
create or replace function public.attendance_stats(p_today date)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  select jsonb_build_object(
    'students', (select count(*) from students
      where school_id = current_school_id() and status = 'active'),
    'today', (select jsonb_build_object(
        'present', count(*) filter (where status = 'present'),
        'late', count(*) filter (where status = 'late'),
        'absent', count(*) filter (where status = 'absent'))
      from attendance
      where school_id = current_school_id() and attendance_date = p_today),
    'trend', (select coalesce(jsonb_agg(t order by t.date), '[]'::jsonb) from (
      select attendance_date as date,
        round(100.0 * count(*) filter (where status <> 'absent') / count(*))::int as percent
      from attendance
      where school_id = current_school_id()
        and attendance_date between p_today - 29 and p_today
      group by attendance_date) t),
    'classes', (select coalesce(jsonb_agg(c order by c.sort_order, c.name), '[]'::jsonb) from (
      select cl.name, cl.sort_order,
        round(100.0 * count(*) filter (where a.status <> 'absent') / count(*))::int as percent
      from attendance a
      join enrollments e on e.student_id = a.student_id and e.school_id = a.school_id
      join academic_years y on y.id = e.academic_year_id and y.is_current
      join classes cl on cl.id = e.class_id
      where a.school_id = current_school_id() and a.attendance_date = p_today
      group by cl.id, cl.name, cl.sort_order) c)
  );
$$;

grant execute on function public.import_students(jsonb) to authenticated;
grant execute on function public.attendance_stats(date) to authenticated;
