import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const schemaSql =
  fs.readFileSync(path.resolve(process.cwd(), "supabase/migrations/0001_initial_schema.sql"), "utf8") +
  "\n" +
  fs.readFileSync(path.resolve(process.cwd(), "supabase/migrations/0007_exams_calendar_timetable.sql"), "utf8");

const rlsSql =
  fs.readFileSync(path.resolve(process.cwd(), "supabase/migrations/0002_rls_policies.sql"), "utf8") +
  "\n" +
  fs.readFileSync(path.resolve(process.cwd(), "supabase/migrations/0007_exams_calendar_timetable.sql"), "utf8");

describe("Database schema and RLS invariants", () => {
  const tableMatches = [...schemaSql.matchAll(/create table public\.([a-z_]+)\s*\(/g)];
  const tableNames = tableMatches.map((m) => m[1]!);

  it("defines all expected core and module tables", () => {
    const expected = [
      "schools",
      "academic_years",
      "classes",
      "sections",
      "students",
      "enrollments",
      "guardians",
      "profiles",
      "staff",
      "teacher_assignments",
      "signatories",
      "document_templates",
      "document_counters",
      "issued_documents",
      "attendance",
      "leave_requests",
      "notices",
      "consents",
      "audit_logs",
      "exams",
      "exam_subjects",
      "student_marks",
      "calendar_events",
      "timetable_slots",
    ];
    for (const table of expected) {
      expect(tableNames).toContain(table);
    }
  });

  it("enables RLS on every public table", () => {
    for (const table of tableNames) {
      expect(rlsSql).toContain(`alter table public.${table} enable row level security;`);
    }
  });

  it("never collects Aadhaar numbers", () => {
    const sqlWithoutComments = schemaSql.replace(/--.*$/gm, "").toLowerCase();
    expect(sqlWithoutComments).not.toContain("aadhaar");
    expect(sqlWithoutComments).not.toContain("aadhar");
  });
});
