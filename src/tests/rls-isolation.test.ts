import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasLiveEnv = Boolean(url && anonKey && serviceKey);

const SCHOOL_A = "11111111-1111-1111-1111-111111111111";
const SCHOOL_B = "22222222-2222-2222-2222-222222222222";
const STUDENT_B = "22222222-dddd-2222-2222-222222222222";

describe.skipIf(!hasLiveEnv)("Live Supabase RLS cross-school isolation", () => {
  const admin = hasLiveEnv ? createClient(url!, serviceKey!) : null!;
  const createdUserIds: string[] = [];
  const adminAEmail = `rls-admin-a-${Date.now()}@test.cryemic.local`;
  const password = "TestPassword#12345";

  beforeAll(async () => {
    const { data: userRes, error: userErr } = await admin.auth.admin.createUser({
      email: adminAEmail,
      password,
      email_confirm: true,
    });
    if (userErr || !userRes.user) {
      throw userErr ?? new Error("Failed to create test user");
    }
    createdUserIds.push(userRes.user.id);

    const { error: profErr } = await admin.from("profiles").insert({
      user_id: userRes.user.id,
      school_id: SCHOOL_A,
      role: "school_admin",
      username: `admin_a_${Date.now()}`,
      full_name: "School A Admin",
      active: true,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(userRes.user.id);
      throw profErr;
    }
  });

  afterAll(async () => {
    for (const uid of createdUserIds) {
      await admin.auth.admin.deleteUser(uid);
    }
  });

  it("denies School A admin from reading or writing School B data", async () => {
    const clientA = createClient(url!, anonKey!);
    const { error: loginErr } = await clientA.auth.signInWithPassword({
      email: adminAEmail,
      password,
    });
    expect(loginErr).toBeNull();

    const { data: readSchools } = await clientA.from("schools").select("id").eq("id", SCHOOL_B);
    expect(readSchools ?? []).toHaveLength(0);

    const { data: readStudents } = await clientA.from("students").select("id").eq("school_id", SCHOOL_B);
    expect(readStudents ?? []).toHaveLength(0);

    const { error: insertErr } = await clientA.from("students").insert({
      school_id: SCHOOL_B,
      admission_no: "CROSS-999",
      first_name: "Blocked",
      dob: "2015-01-01",
      admission_date: "2024-06-01",
    });
    expect(insertErr).not.toBeNull();

    const { error: attendanceErr } = await clientA.from("attendance").insert({
      school_id: SCHOOL_B,
      student_id: STUDENT_B,
      attendance_date: "2026-12-31",
      status: "present",
      marked_by: createdUserIds[0]!,
    });
    expect(attendanceErr).not.toBeNull();

    // Verify 0007 module tables if migration 0007 has been applied
    const { error: probeErr } = await admin.from("exams").select("id").limit(1);
    if (!probeErr) {
      const { data: readExams } = await clientA.from("exams").select("id").eq("school_id", SCHOOL_B);
      expect(readExams ?? []).toHaveLength(0);

      const { error: writeCalErr } = await clientA.from("calendar_events").insert({
        school_id: SCHOOL_B,
        academic_year_id: "22222222-aaaa-2222-2222-222222222222",
        title: "Cross-school blocked",
        event_type: "event",
        start_date: "2026-12-31",
        end_date: "2026-12-31",
        created_by: createdUserIds[0]!,
      });
      expect(writeCalErr).not.toBeNull();

      const { error: writeSlotErr } = await clientA.from("timetable_slots").insert({
        school_id: SCHOOL_B,
        academic_year_id: "22222222-aaaa-2222-2222-222222222222",
        class_id: "22222222-bbbb-2222-2222-222222222222",
        day_of_week: 1,
        period_no: 1,
        start_time: "09:00",
        end_time: "09:45",
        subject_name: "Blocked",
      });
      expect(writeSlotErr).not.toBeNull();
    }
  });
});
