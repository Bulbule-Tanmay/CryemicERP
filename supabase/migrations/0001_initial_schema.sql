-- CryemicERP Phase 1: Initial Schema, Constraints, Triggers, and Storage
-- No Aadhaar numbers are stored anywhere in this schema.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.school_status as enum ('active', 'suspended');
create type public.user_role as enum ('super_admin', 'school_admin', 'clerk', 'teacher', 'student_parent');
create type public.student_status as enum ('active', 'left', 'inactive');
create type public.document_type as enum ('bonafide', 'leaving_certificate', 'character_certificate', 'id_card');
create type public.document_status as enum ('draft', 'issued', 'cancelled');
create type public.attendance_status as enum ('present', 'absent', 'late');
create type public.leave_status as enum ('pending', 'approved', 'rejected');

-- ---------------------------------------------------------------------------
-- Updated-at trigger helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Core: Schools
-- ---------------------------------------------------------------------------
create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  address text not null default '',
  phone text not null default '',
  email text not null default '',
  logo_path text,
  status public.school_status not null default 'active',
  clerk_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_schools_updated_at
  before update on public.schools
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Academic structure: Years, Classes, Sections
-- ---------------------------------------------------------------------------
create table public.academic_years (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, name),
  check (end_date >= start_date)
);

create trigger trg_academic_years_updated_at
  before update on public.academic_years
  for each row execute function public.set_updated_at();

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, name)
);

create trigger trg_classes_updated_at
  before update on public.classes
  for each row execute function public.set_updated_at();

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid not null,
  name text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, class_id, name),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade
);

create trigger trg_sections_updated_at
  before update on public.sections
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Students, Enrollments, Guardians, Consents
-- ---------------------------------------------------------------------------
create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  admission_no text not null,
  first_name text not null,
  middle_name text not null default '',
  last_name text not null default '',
  gender text not null default '',
  dob date not null,
  address text not null default '',
  phone text not null default '',
  admission_date date not null,
  status public.student_status not null default 'active',
  photo_path text,
  custom_fields jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, admission_no)
);

create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  academic_year_id uuid not null,
  class_id uuid not null,
  section_id uuid,
  roll_no text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, student_id, academic_year_id),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade,
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id) on delete cascade,
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete restrict,
  foreign key (school_id, section_id) references public.sections(school_id, id) on delete restrict
);

create trigger trg_enrollments_updated_at
  before update on public.enrollments
  for each row execute function public.set_updated_at();

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  name text not null,
  relation text not null,
  phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);

create trigger trg_guardians_updated_at
  before update on public.guardians
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Profiles, Staff, Teacher Assignments, Signatories
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  student_id uuid,
  role public.user_role not null,
  username text not null,
  full_name text not null,
  active boolean not null default true,
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, username),
  check (
    (role = 'super_admin' and school_id is null and student_id is null)
    or (role <> 'super_admin' and school_id is not null)
  ),
  check (
    (role = 'student_parent' and student_id is not null)
    or (role <> 'student_parent' and student_id is null)
  ),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  profile_id uuid not null,
  designation text not null default '',
  phone text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, profile_id),
  foreign key (school_id, profile_id) references public.profiles(school_id, id) on delete cascade
);

create trigger trg_staff_updated_at
  before update on public.staff
  for each row execute function public.set_updated_at();

create table public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  staff_id uuid not null,
  academic_year_id uuid not null,
  class_id uuid not null,
  section_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, staff_id, academic_year_id, class_id, section_id),
  foreign key (school_id, staff_id) references public.staff(school_id, id) on delete cascade,
  foreign key (school_id, academic_year_id) references public.academic_years(school_id, id) on delete cascade,
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, section_id) references public.sections(school_id, id) on delete cascade
);

create trigger trg_teacher_assignments_updated_at
  before update on public.teacher_assignments
  for each row execute function public.set_updated_at();

create table public.signatories (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  designation text not null,
  signature_path text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id)
);

create trigger trg_signatories_updated_at
  before update on public.signatories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Documents: Templates, Counters, Issued Documents
-- ---------------------------------------------------------------------------
create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  type public.document_type not null,
  title text not null,
  body text not null,
  fields jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, type)
);

create trigger trg_document_templates_updated_at
  before update on public.document_templates
  for each row execute function public.set_updated_at();

create table public.document_counters (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  type public.document_type not null,
  year integer not null,
  last_number integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, type, year),
  check (last_number >= 0)
);

create trigger trg_document_counters_updated_at
  before update on public.document_counters
  for each row execute function public.set_updated_at();

create table public.issued_documents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  template_id uuid,
  signatory_id uuid,
  type public.document_type not null,
  serial_no text,
  status public.document_status not null default 'draft',
  data_snapshot jsonb not null default '{}'::jsonb,
  signatory_snapshot jsonb not null default '{}'::jsonb,
  issued_by uuid,
  issued_at timestamptz,
  cancelled_by uuid,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (school_id, type, serial_no),
  check ((status = 'draft' and serial_no is null) or (status <> 'draft' and serial_no is not null)),
  check (status <> 'cancelled' or (cancel_reason is not null and length(trim(cancel_reason)) > 0)),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete restrict,
  foreign key (school_id, template_id) references public.document_templates(school_id, id) on delete set null,
  foreign key (school_id, signatory_id) references public.signatories(school_id, id) on delete set null,
  foreign key (school_id, issued_by) references public.profiles(school_id, id) on delete set null,
  foreign key (school_id, cancelled_by) references public.profiles(school_id, id) on delete set null
);

create trigger trg_issued_documents_updated_at
  before update on public.issued_documents
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Attendance, Leave Requests, Notices, Consents, Audit Logs
-- ---------------------------------------------------------------------------
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  attendance_date date not null,
  status public.attendance_status not null default 'present',
  marked_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  unique (student_id, attendance_date),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade,
  foreign key (school_id, marked_by) references public.profiles(school_id, id) on delete restrict
);

create trigger trg_attendance_updated_at
  before update on public.attendance
  for each row execute function public.set_updated_at();

create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  start_date date not null,
  end_date date not null,
  reason text not null,
  status public.leave_status not null default 'pending',
  requested_by uuid not null,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  check (end_date >= start_date),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade,
  foreign key (school_id, requested_by) references public.profiles(school_id, id) on delete restrict,
  foreign key (school_id, reviewed_by) references public.profiles(school_id, id) on delete set null
);

create trigger trg_leave_requests_updated_at
  before update on public.leave_requests
  for each row execute function public.set_updated_at();

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid,
  section_id uuid,
  title text not null,
  body text not null,
  published_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, class_id) references public.classes(school_id, id) on delete cascade,
  foreign key (school_id, section_id) references public.sections(school_id, id) on delete cascade,
  foreign key (school_id, published_by) references public.profiles(school_id, id) on delete restrict
);

create trigger trg_notices_updated_at
  before update on public.notices
  for each row execute function public.set_updated_at();

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null,
  guardian_name text not null,
  method text not null,
  consent_date date not null default current_date,
  recorded_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, id),
  foreign key (school_id, student_id) references public.students(school_id, id) on delete cascade,
  foreign key (school_id, recorded_by) references public.profiles(school_id, id) on delete restrict
);

create trigger trg_consents_updated_at
  before update on public.consents
  for each row execute function public.set_updated_at();

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id uuid,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_audit_logs_updated_at
  before update on public.audit_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Atomic document serial number issuance (single DB transaction)
-- ---------------------------------------------------------------------------
create or replace function public.issue_document(
  p_document_id uuid,
  p_signatory_id uuid
)
returns public.issued_documents
language plpgsql
security definer
set search_path = public
as $$
declare
  v_doc public.issued_documents;
  v_actor public.profiles;
  v_school public.schools;
  v_sig public.signatories;
  v_year integer;
  v_next_num integer;
  v_prefix text;
  v_serial text;
begin
  select * into v_actor
  from public.profiles
  where user_id = auth.uid() and active = true;

  if v_actor.id is null or v_actor.role <> 'school_admin' then
    raise exception 'Only an active school_admin can issue documents';
  end if;

  select * into v_school
  from public.schools
  where id = v_actor.school_id and status = 'active';

  if v_school.id is null then
    raise exception 'School is not active';
  end if;

  select * into v_doc
  from public.issued_documents
  where id = p_document_id and school_id = v_actor.school_id
  for update;

  if v_doc.id is null then
    raise exception 'Document not found in your school';
  end if;

  if v_doc.status <> 'draft' then
    raise exception 'Only draft documents can be issued';
  end if;

  select * into v_sig
  from public.signatories
  where id = p_signatory_id and school_id = v_actor.school_id and active = true;

  if v_sig.id is null then
    raise exception 'Active signatory not found in your school';
  end if;

  v_year := extract(year from now())::integer;

  insert into public.document_counters (school_id, type, year, last_number)
  values (v_actor.school_id, v_doc.type, v_year, 1)
  on conflict (school_id, type, year)
  do update set last_number = public.document_counters.last_number + 1
  returning last_number into v_next_num;

  v_prefix := case v_doc.type
    when 'bonafide' then 'BON'
    when 'leaving_certificate' then 'LC'
    when 'character_certificate' then 'CC'
    when 'id_card' then 'ID'
  end;

  v_serial := v_prefix || '/' || v_year::text || '/' || lpad(v_next_num::text, 4, '0');

  update public.issued_documents
  set
    status = 'issued',
    serial_no = v_serial,
    signatory_id = v_sig.id,
    signatory_snapshot = jsonb_build_object(
      'name', v_sig.name,
      'designation', v_sig.designation,
      'signature_path', v_sig.signature_path
    ),
    issued_by = v_actor.id,
    issued_at = now()
  where id = v_doc.id
  returning * into v_doc;

  insert into public.audit_logs (school_id, actor_profile_id, action, table_name, record_id, new_values)
  values (
    v_actor.school_id,
    v_actor.id,
    'issue_document',
    'issued_documents',
    v_doc.id,
    jsonb_build_object('serial_no', v_serial, 'type', v_doc.type)
  );

  return v_doc;
end;
$$;

-- ---------------------------------------------------------------------------
-- Private Storage Bucket (paths must start with <school_id>/)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('school-files', 'school-files', false)
on conflict (id) do nothing;
