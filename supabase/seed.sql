-- CryemicERP Phase 1: Seed 2 Test Schools (Idempotent)
-- Note: Auth users & profiles for interactive/RLS testing are provisioned via Supabase Auth Admin API
-- (see src/tests/rls-isolation.test.ts).

insert into public.schools (id, name, code, address, phone, email, status, clerk_enabled)
values
  ('11111111-1111-1111-1111-111111111111', 'Vidya Mandir High School', 'vidyamandir', 'Pune, Maharashtra', '020-24001100', 'office@vidyamandir.edu.in', 'active', true),
  ('22222222-2222-2222-2222-222222222222', 'Saraswati Public School', 'saraswati', 'Nashik, Maharashtra', '0253-23002200', 'office@saraswati.edu.in', 'active', false)
on conflict (id) do nothing;

insert into public.academic_years (id, school_id, name, start_date, end_date, is_current)
values
  ('11111111-aaaa-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '2026-27', '2026-06-01', '2027-04-30', true),
  ('22222222-aaaa-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', '2026-27', '2026-06-01', '2027-04-30', true)
on conflict (id) do nothing;

insert into public.classes (id, school_id, name, sort_order)
values
  ('11111111-bbbb-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Class 5', 5),
  ('22222222-bbbb-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Class 5', 5)
on conflict (id) do nothing;

insert into public.sections (id, school_id, class_id, name, sort_order)
values
  ('11111111-cccc-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '11111111-bbbb-1111-1111-111111111111', 'A', 1),
  ('22222222-cccc-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', '22222222-bbbb-2222-2222-222222222222', 'A', 1)
on conflict (id) do nothing;

insert into public.students (id, school_id, admission_no, first_name, last_name, gender, dob, address, phone, admission_date, status)
values
  ('11111111-dddd-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'VM-001', 'Aarav', 'Patil', 'Male', '2015-08-15', 'Kothrud, Pune', '9822000001', '2021-06-10', 'active'),
  ('22222222-dddd-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'SP-001', 'Diya', 'Kulkarni', 'Female', '2015-03-22', 'College Road, Nashik', '9823000001', '2021-06-12', 'active')
on conflict (id) do nothing;

insert into public.enrollments (id, school_id, student_id, academic_year_id, class_id, section_id, roll_no)
values
  ('11111111-eeee-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '11111111-dddd-1111-1111-111111111111', '11111111-aaaa-1111-1111-111111111111', '11111111-bbbb-1111-1111-111111111111', '11111111-cccc-1111-1111-111111111111', '1'),
  ('22222222-eeee-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', '22222222-dddd-2222-2222-222222222222', '22222222-aaaa-2222-2222-222222222222', '22222222-bbbb-2222-2222-222222222222', '22222222-cccc-2222-2222-222222222222', '1')
on conflict (id) do nothing;

insert into public.signatories (id, school_id, name, designation, active)
values
  ('11111111-ffff-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Dr. Meena Deshmukh', 'Principal', true),
  ('22222222-ffff-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Mr. Rajesh Joshi', 'Principal', true)
on conflict (id) do nothing;
