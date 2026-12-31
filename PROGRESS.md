# CryemicERP Progress

## Done
- **Phase 0 (Setup):**
  - Initialized Git (`main`) and created private GitHub repo `Bulbule-Tanmay/CryemicERP`.
  - Scaffolded Next.js static export (`output: "export"`, strict TypeScript, Tailwind CSS v4, ESLint, Vitest).
  - Added translation file `src/i18n/en.ts` and browser Supabase client `src/lib/supabase/client.ts`.
  - Added `supabase/config.toml`, `supabase/migrations/`, `supabase/functions/`, `.env.example`, and `README.md`.
- **Phase 1 (Database & RLS):**
  - Created `supabase/migrations/0001_initial_schema.sql` with all 19 tables, composite `(school_id, id)` cross-school FK constraints, `issue_document` atomic serial-number RPC, `updated_at` triggers, and private `school-files` storage bucket.
  - Created `supabase/migrations/0002_rls_policies.sql` with default-deny RLS on all tables and `storage.objects`, `SECURITY DEFINER` helpers reading `profiles` + `schools`, suspended-school/inactive-user lockouts, and role-scoped policies.
  - Created `supabase/migrations/0003_grants.sql` for Supabase role grants (`authenticated`, `service_role`) and verified live cross-school RLS isolation (`npm test`: 4/4 passed).
- **Phase 2 (Login and Schools):**
  - Added role/route helpers `src/lib/roles.ts` (+ `src/lib/roles.test.ts`), auth context loader `src/lib/auth.ts`, `AuthProvider.tsx`, and `AppShell.tsx`.
  - Added `supabase/functions/admin-users/index.ts` Edge Function for Super Admin school+admin creation and School Admin user creation/password reset.
  - Built `/login`, `/change-password`, `/dashboard`, `/schools`, and `/settings` (school profile, logo upload, signatories, users) with `src/i18n/en.ts`.
- **Phase 3 (Students, Classes, Guardians, Consent & Excel Import):**
  - Added `xlsx` and `src/lib/student-import.ts` (+ 500-row validation & deduplication test in `src/lib/student-import.test.ts`).
  - Built `/classes` (academic years, classes, sections), `/students` (paginated 25/page, search, class filter, quick add), `/student?id=` (profile edit, photo upload, guardians, parental consent), and `/import` (Excel/CSV validation & batch import).
- **Phase 4 (Documents):**
  - Added `src/lib/documents.ts` (4 default templates, Leaving Certificate editable fields, `dobToWords`, `renderTemplate`, `getMissingRequiredFields`) + `src/lib/documents.test.ts`.
  - Added live concurrent issuance test `src/tests/document-serial.test.ts` verifying unique serial numbers under simultaneous `issue_document` RPC calls.
  - Built `/templates`, `/documents` (issue flow + paginated 25/page register + cancel with reason), and `/document?id=` (A4 print layout, 85.6 × 54 mm ID card layout, `DUPLICATE` & `CANCELLED` watermarks).
- **Phase 5 (Attendance, Leave, Notices & Parent View):**
  - Built `/attendance` (default-present tap-to-toggle mobile roster + parent attendance history), `/leave` (parent submit + teacher/admin approve/reject), and `/notices` (school-wide/class notices).
  - Updated `/dashboard` with School Admin live counts (`students`, `issued_documents`, `todayAbsent`) and updated `src/lib/roles.ts` + `src/lib/roles.test.ts`.
- **Phase 6 (Launch — PWA, Export, Policies, Backups & Deploy Guide):**
  - Added installable PWA (`public/manifest.json`, `public/icon.svg`, `public/sw.js` caching only static shell assets and never student/API data, `SwRegister.tsx`).
  - Built `/export` (School Admin JSON data export), `/privacy`, `/terms`.
  - Added `docs/BACKUP_AND_RESTORE.md`, `docs/DEPLOY_VERCEL.md`, and `docs/school-agreement.md`.
- **Additional Modules (Exams & Marks, School Calendar, Class Timetable):**
  - Added `supabase/migrations/0007_exams_calendar_timetable.sql` (`exams`, `exam_subjects`, `student_marks`, `calendar_events`, `timetable_slots` with default-deny RLS and grants).
  - Built `/exams`, `/calendar`, and `/timetable` with role-scoped navigation, icons, and `src/i18n/en.ts` strings.

## Decisions
- Static export only (`output: "export"`, `images: { unoptimized: true }`); no Next.js server runtime or middleware.
- Hosting on **Vercel** free domain (`*.vercel.app`).
- **No per-school subdomains:** single login URL; after sign-in, school context (school profile, logo, settings, role) is loaded automatically from `profiles.school_id` + `schools`.
- Cloud **Supabase** project for dev/prod (no Docker / local Supabase container).
- Composite `(school_id, id)` foreign keys on child tables prevent cross-school references even at the constraint layer.

## Open Issues / Manual Prerequisites
- None for Phase 1 (migrations `0001`–`0003` and `seed.sql` applied; live RLS isolation verified).
