import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasLiveEnv = Boolean(url && anonKey && serviceKey);

const SCHOOL_A = "11111111-1111-1111-1111-111111111111";
const STUDENT_A = "11111111-dddd-1111-1111-111111111111";
const SIGNATORY_A = "11111111-ffff-1111-1111-111111111111";

describe.skipIf(!hasLiveEnv)("Live concurrent document serial issuance", () => {
  const admin = hasLiveEnv ? createClient(url!, serviceKey!) : null!;
  const email = `doc-admin-${Date.now()}@test.cryemic.local`;
  const password = "TestPassword#12345";
  let userId = "";
  const createdDocIds: string[] = [];

  beforeAll(async () => {
    const { data: userRes, error: userErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (userErr || !userRes.user) throw userErr ?? new Error("Failed to create test user");
    userId = userRes.user.id;

    const { error: profErr } = await admin.from("profiles").insert({
      user_id: userId,
      school_id: SCHOOL_A,
      role: "school_admin",
      username: `doc_admin_${Date.now()}`,
      full_name: "Doc Admin",
      active: true,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(userId);
      throw profErr;
    }
  });

  afterAll(async () => {
    if (createdDocIds.length > 0) {
      await admin.from("issued_documents").delete().in("id", createdDocIds);
    }
    if (userId) {
      await admin.auth.admin.deleteUser(userId);
    }
  });

  it("assigns unique serial numbers when two issues run simultaneously", async () => {
    const client = createClient(url!, anonKey!);
    const { error: loginErr } = await client.auth.signInWithPassword({ email, password });
    expect(loginErr).toBeNull();

    const { data: drafts, error: draftErr } = await client
      .from("issued_documents")
      .insert([
        {
          school_id: SCHOOL_A,
          student_id: STUDENT_A,
          type: "bonafide",
          status: "draft",
          data_snapshot: { student_name: "Aarav Patil" },
        },
        {
          school_id: SCHOOL_A,
          student_id: STUDENT_A,
          type: "bonafide",
          status: "draft",
          data_snapshot: { student_name: "Aarav Patil" },
        },
      ])
      .select("id");

    expect(draftErr).toBeNull();
    expect(drafts).toHaveLength(2);
    createdDocIds.push(drafts![0]!.id, drafts![1]!.id);

    const [res1, res2] = await Promise.all([
      client.rpc("issue_document", {
        p_document_id: drafts![0]!.id,
        p_signatory_id: SIGNATORY_A,
      }),
      client.rpc("issue_document", {
        p_document_id: drafts![1]!.id,
        p_signatory_id: SIGNATORY_A,
      }),
    ]);

    expect(res1.error).toBeNull();
    expect(res2.error).toBeNull();
    const s1 = (res1.data as { serial_no: string }).serial_no;
    const s2 = (res2.data as { serial_no: string }).serial_no;
    expect(s1).toBeTruthy();
    expect(s2).toBeTruthy();
    expect(s1).not.toBe(s2);
  });
});
