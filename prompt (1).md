# Master Prompt and Build Plan: CryemicERP

You are a senior full-stack engineer. Build **CryemicERP** (cryemicerp.in), a multi-school SaaS for small Indian schools.

## 0. Working rules
1. Build **one phase at a time**, starting with Phase 0.
2. Before coding, list the phase's tasks. After coding, run build, lint and tests.
3. End each phase with: what was built, test steps, my manual steps, test results, known issues. Then **STOP**.
4. Continue only when I reply **"Next Phase"**. Any other reply applies to the current phase.
5. Never claim something works without running it.
6. Keep `PROGRESS.md` (done, decisions, open issues) and read it before each phase.
7. Ask before destructive commands, production deploys or new paid services.
8. Build only what is listed. Ask when unclear.

## 1. Product
- **Problem:** schools find issuing and tracking documents slow.
- **Goal:** find a student and issue a certificate in under one minute.
- **Scale:** 5–6 schools, about 1,500 students, free tiers, easy to move later.
- **Timeline:** first pilot in 15 days.
- **App:** installable PWA, mobile-first, online only, English. All UI text in translation files.
- **No homework module.**

## 2. Architecture
- Next.js, TypeScript (strict), static export, Tailwind
- Supabase: PostgreSQL, Auth, private Storage, RLS, Edge Functions
- Cloudflare Workers static assets, route `*.cryemicerp.in/*`
- No server-side rendering or middleware. Record pages use query parameters (`/student?id=`).
- The school is found from the subdomain (`school1.localhost` in development).
- Service role key only in Edge Functions. CORS allows only our domains.
- Schema changes only through migration files.

## 3. Roles
| Action | Super Admin | School Admin | Clerk | Teacher | Student/Parent |
|---|---|---|---|---|---|
| Create/suspend schools | Yes | No | No | No | No |
| School profile, users | First admin only | Yes | No | No | No |
| Add/edit students | No | Yes | Yes | No | No |
| View students | No | All | All | Assigned classes, basic fields | Self |
| Draft documents | No | Yes | Yes | No | No |
| Issue/cancel documents | No | Yes | No | No | No |
| Mark attendance | No | Yes | No | Assigned classes | No |
| Notices | No | Yes | No | Assigned classes | View |
| Leave requests | No | Approve | No | Approve, assigned classes | Create, view own |

Clerk is optional and switched on per school.

## 4. Data model
Every table has `id`, `created_at`, `updated_at`. School-owned tables have `school_id`.

| Table | Key fields |
|---|---|
| schools | name, subdomain (unique), address, logo_path, status, clerk_enabled |
| profiles | user_id, school_id, role, username, full_name, active, must_change_password |
| signatories | name, designation, signature_path, active |
| academic_years | name, start, end, is_current |
| classes, sections | name, order |
| students | admission_no (unique per school), names, gender, dob, address, phone, admission_date, status, photo_path, custom_fields |
| enrollments | student, academic_year, class, section, roll_no |
| guardians | student, name, relation, phone |
| staff, teacher_assignments | staff profile, class, section |
| document_templates | type, title, body with placeholders, field list, version |
| document_counters | type, year, last_number |
| issued_documents | student, type, serial_no, status, data_snapshot, signatory_snapshot, issued_by, issued_at, cancel_reason |
| attendance | student, date, status, marked_by (unique: student + date) |
| leave_requests, notices | |
| consents | student, guardian_name, method, date, recorded_by |
| audit_logs | actor, action, record, old and new values |

Do not collect Aadhaar numbers.

## 5. Security rules
- RLS on every table, default deny. Helper functions read school and role from `profiles`, never from the browser.
- Related rows must belong to the same school (enforce with constraints).
- Suspended schools and inactive users lose all access.
- Private storage paths start with `school_id`; use short-lived signed URLs.
- Students/parents share one login per student: school-issued username and temporary random password, mapped to an internal email that includes the school ID. Force a change on first login.
- School Admin resets passwords for own school through an Edge Function.
- Audit student edits, document actions, attendance changes and user changes.
- No ads or tracking.

## 6. Screens
- **All:** login, change password, profile
- **Super Admin:** schools list, create school and first admin, suspend
- **School Admin:** dashboard, school settings, signatories, users, classes, students, import, templates, documents, issue register, attendance, leave, notices, data export
- **Clerk:** students, admissions, document drafts
- **Teacher:** today's attendance, my classes, leave, notices
- **Student/Parent:** home, attendance, documents, notices, leave

Every screen needs loading, empty and error states. Paginate lists (25 per page).

## 7. Documents (most important)
Types: Bonafide, Transfer/Leaving Certificate, Character Certificate, ID card.
- Flow: search student → choose type → fill missing fields → preview → issue → print or save as PDF.
- Placeholders such as `{student_name}`, `{class}`, `{dob_in_words}`. Block issue if a required one is empty.
- Leaving Certificate fields must be editable per school: register number, parents' names, nationality, mother tongue, place and date of birth, previous school, admission and leaving dates, class, progress, conduct, reason, remarks.
- A4 print layout with logo, school details and signatory. ID card 85.6 × 54 mm, several per A4 page.
- Serial numbers come from one database transaction: no duplicates, never reused.
- Issued documents are read-only snapshots. Reprints show DUPLICATE; cancelled ones show CANCELLED.
- Drafts have no serial number.

## 8. Phases and pass checklist
| Phase | Days | Build | Passes when |
|---|---|---|---|
| 0 Setup | 1 | Repo, local Supabase, structure, `.env.example`, README | Clean build runs |
| 1 Database | 2–3 | Migrations, RLS, seed 2 schools, tests | Cross-school read and write fail for every table and role |
| 2 Login and schools | 4–5 | Auth, subdomains, school setup, users, signatories | Each role sees only its own screens; wrong-school login fails |
| 3 Students | 6–8 | Classes, admissions, guardians, consent, Excel import | 500-row import reports bad rows and creates no duplicates |
| 4 Documents | 9–11 | Section 7 | All 4 types print correctly; simultaneous issues get different numbers |
| 5 Attendance | 12–13 | Attendance, leave, notices, parent view | A class is marked in under a minute on a phone |
| 6 Launch | 14–15 | PWA, policy drafts, export, backups, deploy guide | Restore from backup succeeds; security tests pass |

If a phase runs late, tell me and propose what to cut. Never cut security tests or backups.

## 9. Backups and launch
- Daily encrypted backup of database and storage files, kept outside Supabase. No student data in Git.
- Written restore steps, tested once before real data.
- Deployment guide: wildcard DNS, Worker route, environment variables, first Super Admin.
- The PWA must not cache private student data.

## 10. Later (do not build now)
Fees, exams, report cards, payments, WhatsApp/SMS, timetable, payroll, native app, offline mode, Hindi, Marathi, QR attendance.

**Start with Phase 0 now.**
