# CryemicERP (cryemicERP.in): Detailed Plan

## 1. Product
**Problem:** schools lose time preparing certificates and other documents by hand (from one teacher/principal; confirm with more schools).
**Promise:** find a student and issue a correct, numbered certificate in under 2 minutes.
**Users:** small schools, private or aided, any board.
**Target:** first pilot in 15 days, 5–6 schools (about 1,500 students) on free tiers.

## 2. Scope
**In version 1:** school profile, students, documents, attendance, leave requests, notices, PWA, English.
**Later:** fees, exams and report cards, Hindi/Marathi, WhatsApp/SMS, online payments, timetable, payroll, offline mode, QR attendance. No homework.

## 3. Roles
| Action | Super Admin | School Admin | Clerk | Teacher | Student/Parent |
|---|---|---|---|---|---|
| Create/suspend school | Yes | No | No | No | No |
| School profile, users | No | Yes | No | No | No |
| Add/edit students | No | Yes | Yes | No | No |
| Draft documents | No | Yes | Yes | No | No |
| Issue/cancel documents | No | Yes | No | No | No |
| Mark attendance | No | Yes | No | Own classes | No |
| View attendance, documents | No | Yes | Yes | Attendance of own classes | Own only |
| Post notices | No | Yes | No | Own classes | No |

Clerk is optional and switched on by the School Admin. Students and parents share one login per student.

## 4. Main screens
| Screen | Contents |
|---|---|
| Login | School name and logo, username, password |
| Dashboard | Student count, today's attendance, recent documents |
| Students | Search, filter by class, add, Excel import |
| Student profile | Details, guardians, documents, attendance |
| Issue document | Pick type, check filled fields, preview, issue, print |
| Issue register | Number, date, student, type, issued by, status |
| Templates | Edit wording and fields |
| Attendance | Class list, everyone present by default, tap absentees |
| Notices | Create and view |
| School settings | Logo, address, signing authority, signature |
| Super Admin | Schools, subdomains, status |

## 5. Document rules
1. Flow: draft → preview → issued → (cancelled).
2. Serial number is created only on issue, per school, type and year, and is never reused.
3. An issued document stores a copy of its data, so later edits do not change it.
4. Reprints are marked DUPLICATE. Cancelling needs a reason.
5. Missing required fields block issue.
6. Confirm Transfer/Leaving Certificate formats with each school before use.

**Typical fields:** student name, parents' names, date of birth, general register number, class, admission date, leaving date, reason, conduct. Confirm against real samples.

## 6. Data
| Table | Key fields |
|---|---|
| schools | name, subdomain, logo, address, status |
| profiles | user, school_id, role |
| students | school_id, register_no, name, dob, class, section, status |
| guardians | student_id, name, relation, phone |
| document_templates | school_id, type, body, fields |
| issued_documents | school_id, student_id, type, serial_no, snapshot, status, issued_by |
| attendance | school_id, student_id, date, status, marked_by |
| consents | student_id, given_by, date, method |
| audit_logs | school_id, user, action, time |

Also: academic_years, classes, sections, staff, teacher_assignments, leave_requests, notices.

## 7. Technology
- Next.js static export PWA with Tailwind, on Cloudflare Workers
- Supabase: PostgreSQL, login, storage, Edge Functions
- `school.cryemicerp.in` through a wildcard route; reserve `www`, `app`, `admin`, `api`, `mail`

## 8. Security and privacy
- `school_id` and Row Level Security on all school data, with isolation tests
- Secret keys only on the server
- Private storage for signatures, photos and documents
- Daily backup, and one restore test before launch
- Record parental consent; no ads or tracking
- DPDP duties apply from 13 May 2027: get a legal check before then

## 9. 15-day schedule
| Day | Work | Done when |
|---|---|---|
| 1 | Domain, accounts, project setup | App runs locally |
| 2–3 | Database and security rules | Isolation tests pass |
| 4–5 | Login, schools, settings | Two test schools work |
| 6–8 | Students and Excel import | 300 sample rows import |
| 9–11 | Documents | All types print correctly on A4 (ID card at card size) |
| 12–13 | Attendance and notices | Teacher marks a class on a phone |
| 14 | Backup, security check, deploy | Restore tested |
| 15 | Demo and pilot setup | One school tries it |

The schedule is tight. If it slips, move notices and leave requests first, then attendance. Never skip security or backups.

## 10. Launch checks
- [ ] School A cannot see School B's data
- [ ] Serial numbers stay unique when two people issue at once
- [ ] Printing works on the school's printer
- [ ] Long names fit the certificate
- [ ] Privacy policy, terms and school agreement ready

## 11. Sales and pricing
| Students | Per month |
|---|---|
| Up to 300 | ₹1,000 |
| 301–1,000 | ₹2,500 |
| Over 1,000 | ₹5,000 |

- Start with your father's contacts.
- Demo one thing: a certificate in under 2 minutes.
- Offer 1–2 pilot schools a free period with a clear end date.
- Then offer yearly billing.

## 12. Risks
| Risk | Response |
|---|---|
| Schools do not want it | Talk to 5 schools during the build |
| Format not accepted | Collect real samples first |
| Free tier limits or project pause | Monitor use, back up, upgrade when needed |
| You are the only support | Set support hours, write a short guide |

## 13. Success after 60 days
- 2 schools using it weekly
- 50 or more documents issued
- At least 1 school agrees to pay
