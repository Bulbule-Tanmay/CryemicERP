-- CryemicERP Phase 1: Default-Deny Row Level Security & Helper Functions
-- Helpers always read from public.profiles + public.schools, never from JWT claims.

-- ---------------------------------------------------------------------------
-- Helper Functions
-- ---------------------------------------------------------------------------
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.active = true
      and p.role = 'super_admin'
  );
$$;

create or replace function public.current_profile_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.id
  from public.profiles p
  where p.user_id = auth.uid()
    and p.active = true
  limit 1;
$$;

create or replace function public.current_school_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.school_id
  from public.profiles p
  join public.schools s on s.id = p.school_id
  where p.user_id = auth.uid()
    and p.active = true
    and s.status = 'active'
  limit 1;
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select p.role
  from public.profiles p
  left join public.schools s on s.id = p.school_id
  where p.user_id = auth.uid()
    and p.active = true
    and (p.role = 'super_admin' or s.status = 'active')
  limit 1;
$$;

create or replace function public.is_school_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_school_id() is not null
     and public.current_user_role() = 'school_admin';
$$;

create or replace function public.is_clerk_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.schools s on s.id = p.school_id
    where p.user_id = auth.uid()
      and p.active = true
      and p.role = 'clerk'
      and s.status = 'active'
      and s.clerk_enabled = true
  );
$$;

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_school_id() is not null
     and public.current_user_role() = 'teacher';
$$;

create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.student_id
  from public.profiles p
  join public.schools s on s.id = p.school_id
  where p.user_id = auth.uid()
    and p.active = true
    and p.role = 'student_parent'
    and s.status = 'active'
  limit 1;
$$;

create or replace function public.teacher_assigned_to_class(p_class_id uuid, p_section_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teacher_assignments ta
    join public.staff st on st.id = ta.staff_id and st.school_id = ta.school_id
    where ta.school_id = public.current_school_id()
      and st.profile_id = public.current_profile_id()
      and st.active = true
      and ta.class_id = p_class_id
      and (ta.section_id is null or ta.section_id = p_section_id)
  );
$$;

create or replace function public.teacher_assigned_to_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.academic_years ay on ay.id = e.academic_year_id and ay.school_id = e.school_id
    join public.teacher_assignments ta
      on ta.school_id = e.school_id
     and ta.academic_year_id = e.academic_year_id
     and ta.class_id = e.class_id
     and (ta.section_id is null or ta.section_id = e.section_id)
    join public.staff st on st.id = ta.staff_id and st.school_id = ta.school_id
    where e.school_id = public.current_school_id()
      and e.student_id = p_student_id
      and ay.is_current = true
      and st.profile_id = public.current_profile_id()
      and st.active = true
  );
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS (Default Deny) on every table
-- ---------------------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.academic_years enable row level security;
alter table public.classes enable row level security;
alter table public.sections enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.guardians enable row level security;
alter table public.profiles enable row level security;
alter table public.staff enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.signatories enable row level security;
alter table public.document_templates enable row level security;
alter table public.document_counters enable row level security;
alter table public.issued_documents enable row level security;
alter table public.attendance enable row level security;
alter table public.leave_requests enable row level security;
alter table public.notices enable row level security;
alter table public.consents enable row level security;
alter table public.audit_logs enable row level security;

-- ---------------------------------------------------------------------------
-- Policies: schools
-- ---------------------------------------------------------------------------
create policy schools_super_admin_all on public.schools
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy schools_member_select on public.schools
  for select using (id = public.current_school_id());

create policy schools_admin_update on public.schools
  for update using (id = public.current_school_id() and public.is_school_admin())
  with check (id = public.current_school_id() and public.is_school_admin());

-- ---------------------------------------------------------------------------
-- Policies: profiles
-- ---------------------------------------------------------------------------
create policy profiles_super_admin_all on public.profiles
  for all using (public.is_super_admin()) with check (public.is_super_admin());

create policy profiles_self_select on public.profiles
  for select using (user_id = auth.uid() and active = true);

create policy profiles_school_admin_all on public.profiles
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin() and role <> 'super_admin');

-- ---------------------------------------------------------------------------
-- Policies: school structure & settings (academic_years, classes, sections, signatories, document_templates)
-- ---------------------------------------------------------------------------
create policy academic_years_select on public.academic_years
  for select using (school_id = public.current_school_id());
create policy academic_years_admin_write on public.academic_years
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy classes_select on public.classes
  for select using (school_id = public.current_school_id());
create policy classes_admin_write on public.classes
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy sections_select on public.sections
  for select using (school_id = public.current_school_id());
create policy sections_admin_write on public.sections
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy signatories_select on public.signatories
  for select using (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()));
create policy signatories_admin_write on public.signatories
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy templates_select on public.document_templates
  for select using (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()));
create policy templates_admin_write on public.document_templates
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

-- ---------------------------------------------------------------------------
-- Policies: students, enrollments, guardians, consents
-- ---------------------------------------------------------------------------
create policy students_admin_clerk_all on public.students
  for all
  using (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()))
  with check (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()));

create policy students_teacher_select on public.students
  for select
  using (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(id));

create policy students_self_select on public.students
  for select
  using (school_id = public.current_school_id() and id = public.current_student_id());

create policy enrollments_admin_clerk_all on public.enrollments
  for all
  using (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()))
  with check (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()));

create policy enrollments_teacher_select on public.enrollments
  for select
  using (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_class(class_id, section_id));

create policy enrollments_self_select on public.enrollments
  for select
  using (school_id = public.current_school_id() and student_id = public.current_student_id());

create policy guardians_admin_clerk_all on public.guardians
  for all
  using (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()))
  with check (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()));

create policy guardians_self_select on public.guardians
  for select
  using (school_id = public.current_school_id() and student_id = public.current_student_id());

create policy consents_admin_clerk_all on public.consents
  for all
  using (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()))
  with check (school_id = public.current_school_id() and (public.is_school_admin() or public.is_clerk_active()));

create policy consents_self_select on public.consents
  for select
  using (school_id = public.current_school_id() and student_id = public.current_student_id());

-- ---------------------------------------------------------------------------
-- Policies: staff, teacher_assignments
-- ---------------------------------------------------------------------------
create policy staff_admin_all on public.staff
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy staff_self_select on public.staff
  for select
  using (school_id = public.current_school_id() and profile_id = public.current_profile_id());

create policy teacher_assignments_admin_all on public.teacher_assignments
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy teacher_assignments_self_select on public.teacher_assignments
  for select
  using (
    school_id = public.current_school_id()
    and exists (
      select 1 from public.staff st
      where st.id = staff_id and st.school_id = public.current_school_id() and st.profile_id = public.current_profile_id()
    )
  );

-- ---------------------------------------------------------------------------
-- Policies: document_counters, issued_documents
-- ---------------------------------------------------------------------------
create policy document_counters_admin_select on public.document_counters
  for select using (school_id = public.current_school_id() and public.is_school_admin());

create policy issued_documents_admin_all on public.issued_documents
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy issued_documents_clerk_select on public.issued_documents
  for select
  using (school_id = public.current_school_id() and public.is_clerk_active());

create policy issued_documents_clerk_insert_draft on public.issued_documents
  for insert
  with check (school_id = public.current_school_id() and public.is_clerk_active() and status = 'draft' and serial_no is null);

create policy issued_documents_clerk_update_draft on public.issued_documents
  for update
  using (school_id = public.current_school_id() and public.is_clerk_active() and status = 'draft')
  with check (school_id = public.current_school_id() and public.is_clerk_active() and status = 'draft' and serial_no is null);

create policy issued_documents_self_select on public.issued_documents
  for select
  using (school_id = public.current_school_id() and student_id = public.current_student_id() and status = 'issued');

-- ---------------------------------------------------------------------------
-- Policies: attendance, leave_requests, notices, audit_logs
-- ---------------------------------------------------------------------------
create policy attendance_admin_all on public.attendance
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy attendance_teacher_rw on public.attendance
  for all
  using (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id))
  with check (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id));

create policy attendance_self_select on public.attendance
  for select
  using (school_id = public.current_school_id() and student_id = public.current_student_id());

create policy leave_requests_admin_all on public.leave_requests
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy leave_requests_teacher_select_update on public.leave_requests
  for select
  using (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id));

create policy leave_requests_teacher_update on public.leave_requests
  for update
  using (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id))
  with check (school_id = public.current_school_id() and public.is_teacher() and public.teacher_assigned_to_student(student_id));

create policy leave_requests_self_select on public.leave_requests
  for select
  using (school_id = public.current_school_id() and student_id = public.current_student_id());

create policy leave_requests_self_insert on public.leave_requests
  for insert
  with check (
    school_id = public.current_school_id()
    and student_id = public.current_student_id()
    and requested_by = public.current_profile_id()
    and status = 'pending'
  );

create policy notices_admin_all on public.notices
  for all
  using (school_id = public.current_school_id() and public.is_school_admin())
  with check (school_id = public.current_school_id() and public.is_school_admin());

create policy notices_school_select on public.notices
  for select
  using (
    school_id = public.current_school_id()
    and (
      public.is_teacher()
      or public.is_clerk_active()
      or (
        public.current_student_id() is not null
        and (
          class_id is null
          or exists (
            select 1 from public.enrollments e
            where e.school_id = public.current_school_id()
              and e.student_id = public.current_student_id()
              and e.class_id = notices.class_id
              and (notices.section_id is null or notices.section_id = e.section_id)
          )
        )
      )
    )
  );

create policy notices_teacher_write on public.notices
  for insert
  with check (
    school_id = public.current_school_id()
    and public.is_teacher()
    and class_id is not null
    and public.teacher_assigned_to_class(class_id, section_id)
    and published_by = public.current_profile_id()
  );

create policy audit_logs_super_admin_select on public.audit_logs
  for select using (public.is_super_admin());

create policy audit_logs_school_admin_select on public.audit_logs
  for select using (school_id = public.current_school_id() and public.is_school_admin());

create policy audit_logs_school_insert on public.audit_logs
  for insert
  with check (school_id = public.current_school_id() and actor_profile_id = public.current_profile_id());

-- ---------------------------------------------------------------------------
-- Storage RLS: school-files bucket (paths must start with <school_id>/)
-- ---------------------------------------------------------------------------
create policy storage_school_select on storage.objects
  for select
  using (
    bucket_id = 'school-files'
    and public.current_school_id() is not null
    and (storage.foldername(name))[1] = public.current_school_id()::text
  );

create policy storage_school_admin_insert on storage.objects
  for insert
  with check (
    bucket_id = 'school-files'
    and public.is_school_admin()
    and (storage.foldername(name))[1] = public.current_school_id()::text
  );

create policy storage_school_admin_update on storage.objects
  for update
  using (
    bucket_id = 'school-files'
    and public.is_school_admin()
    and (storage.foldername(name))[1] = public.current_school_id()::text
  );

create policy storage_school_admin_delete on storage.objects
  for delete
  using (
    bucket_id = 'school-files'
    and public.is_school_admin()
    and (storage.foldername(name))[1] = public.current_school_id()::text
  );
