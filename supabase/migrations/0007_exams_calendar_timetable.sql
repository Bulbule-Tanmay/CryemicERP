-- CryemicERP: Exams & Marks, School Calendar, and Class Timetable

-- ---------------------------------------------------------------------------
-- 1. Exams & Marks
-- ---------------------------------------------------------------------------
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year_id uuid not null,
  name text not null,
  start_date date not null,
  end_date date not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  check (end_date >= start_date),
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id) on delete cascade
);

create trigger trg_exams_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

create table public.exam_subjects (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  exam_id uuid not null,
  class_id uuid not null,
  subject_name text not null,
  max_marks numeric(6,2) not null check (max_marks > 0),
  passing_marks numeric(6,2) not null check (passing_marks >= 0 and passing_marks <= max_marks),
  exam_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, exam_id, class_id, subject_name),
  foreign key (school_id, exam_id) references public.exams(school_id, id) on delete cascade,
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade
);

create trigger trg_exam_subjects_updated_at
  before update on public.exam_subjects
  for each row execute function public.set_updated_at();

create table public.student_marks (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  exam_subject_id uuid not null,
  student_id uuid not null,
  marks_obtained numeric(6,2),
  is_absent boolean not null default false,
  remarks text not null default '',
  entered_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (exam_subject_id, student_id),
  foreign key (school_id, exam_subject_id) references public.exam_subjects(school_id, id) on delete cascade,
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade,
  foreign key (school_id, entered_by) references public.profiles(school_id, id) on delete restrict
);

create trigger trg_student_marks_updated_at
  before update on public.student_marks
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. School Calendar
-- ---------------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year_id uuid not null,
  title text not null,
  event_type text not null check (event_type in ('holiday', 'exam', 'event')),
  start_date date not null,
  end_date date not null,
  description text not null default '',
  class_id uuid,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  check (end_date >= start_date),
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id) on delete cascade,
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, created_by) references public.profiles(school_id, id) on delete restrict
);

create trigger trg_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Class Timetable
-- ---------------------------------------------------------------------------
create table public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  academic_year_id uuid not null,
  class_id uuid not null,
  section_id uuid,
  day_of_week integer not null check (day_of_week between 1 and 6),
  period_no integer not null check (period_no > 0),
  start_time time not null,
  end_time time not null check (end_time > start_time),
  subject_name text not null,
  teacher_profile_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id) on delete cascade,
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, section_id) references public.sections(school_id, id) on delete cascade,
  foreign key (school_id, teacher_profile_id) references public.profiles(school_id, id) on delete set null
);

create trigger trg_timetable_slots_updated_at
  before update on public.timetable_slots
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Enable Default-Deny RLS
-- ---------------------------------------------------------------------------
alter table public.exams enable row level security;
alter table public.exam_subjects enable row level security;
alter table public.student_marks enable row level security;
alter table public.calendar_events enable row level security;
alter table public.timetable_slots enable row level security;

-- ---------------------------------------------------------------------------
-- Policies: exams
-- ---------------------------------------------------------------------------
create policy exams_admin_all on public.exams
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy exams_teacher_select on public.exams
  for select
  using (school_id = public.current_school_id() and public.is_teacher());

create policy exams_parent_select on public.exams
  for select
  using (school_id = public.current_school_id() and public.current_student_id() is not null and published = true);

-- ---------------------------------------------------------------------------
-- Policies: exam_subjects
-- ---------------------------------------------------------------------------
create policy exam_subjects_admin_all on public.exam_subjects
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy exam_subjects_teacher_select on public.exam_subjects
  for select
  using (school_id = public.current_school_id() and public.is_teacher());

create policy exam_subjects_parent_select on public.exam_subjects
  for select
  using (
    school_id = public.current_school_id()
    and public.current_student_id() is not null
    and exists (
      select 1 from public.exams ex
      where ex.id = exam_id and ex.school_id = public.current_school_id() and ex.published = true
    )
  );

-- ---------------------------------------------------------------------------
-- Policies: student_marks
-- ---------------------------------------------------------------------------
create policy student_marks_admin_all on public.student_marks
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy student_marks_teacher_rw on public.student_marks
  for all
  using (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id))
  with check (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id));

create policy student_marks_parent_select on public.student_marks
  for select
  using (
    school_id = public.current_school_id()
    and student_id = public.current_student_id()
    and exists (
      select 1
      from public.exam_subjects es
      join public.exams ex on ex.id = es.exam_id and ex.school_id = es.school_id
      where es.id = exam_subject_id
        and es.school_id = public.current_school_id()
        and ex.published = true
    )
  );

-- ---------------------------------------------------------------------------
-- Policies: calendar_events
-- ---------------------------------------------------------------------------
create policy calendar_events_admin_all on public.calendar_events
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy calendar_events_teacher_select on public.calendar_events
  for select
  using (school_id = public.current_school_id() and public.is_teacher());

create policy calendar_events_parent_select on public.calendar_events
  for select
  using (
    school_id = public.current_school_id()
    and public.current_student_id() is not null
    and (
      class_id is null
      or exists (
        select 1 from public.enrollments e
        where e.school_id = public.current_school_id()
          and e.student_id = public.current_student_id()
          and e.class_id = calendar_events.class_id
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Policies: timetable_slots
-- ---------------------------------------------------------------------------
create policy timetable_slots_admin_all on public.timetable_slots
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy timetable_slots_teacher_select on public.timetable_slots
  for select
  using (school_id = public.current_school_id() and public.is_teacher());

create policy timetable_slots_parent_select on public.timetable_slots
  for select
  using (
    school_id = public.current_school_id()
    and public.current_student_id() is not null
    and exists (
      select 1 from public.enrollments e
      where e.school_id = public.current_school_id()
        and e.student_id = public.current_student_id()
        and e.class_id = timetable_slots.class_id
        and (timetable_slots.section_id is null or timetable_slots.section_id = e.section_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
grant all on public.exams, public.exam_subjects, public.student_marks, public.calendar_events, public.timetable_slots to service_role;
grant select, insert, update, delete on public.exams, public.exam_subjects, public.student_marks, public.calendar_events, public.timetable_slots to authenticated;
