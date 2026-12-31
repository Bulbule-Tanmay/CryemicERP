import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin &&
    (ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin));
  return {
    "Access-Control-Allow-Origin": allowed && origin ? origin : ALLOWED_ORIGINS[0] ?? "",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function jsonResponse(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration missing" }, 500, origin);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return jsonResponse({ error: "Unauthorized" }, 401, origin);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return jsonResponse({ error: "Invalid token" }, 401, origin);
  }

  const { data: actor } = await admin
    .from("profiles")
    .select("id, school_id, role, active")
    .eq("user_id", userData.user.id)
    .eq("active", true)
    .maybeSingle();

  if (!actor) {
    return jsonResponse({ error: "Forbidden" }, 403, origin);
  }

  const payload = await req.json();
  const action = payload?.action as string | undefined;

  if (action === "create_school_with_admin") {
    if (actor.role !== "super_admin") {
      return jsonResponse({ error: "Only super_admin can create schools" }, 403, origin);
    }

    const { schoolName, schoolCode, adminEmail, adminUsername, adminFullName, tempPassword } = payload;
    if (!schoolName || !schoolCode || !adminEmail || !adminUsername || !adminFullName || !tempPassword) {
      return jsonResponse({ error: "Missing required fields" }, 400, origin);
    }

    const { data: school, error: schoolErr } = await admin
      .from("schools")
      .insert({ name: schoolName, code: String(schoolCode).trim().toLowerCase(), status: "active" })
      .select("id, name, code")
      .single();

    if (schoolErr || !school) {
      return jsonResponse({ error: schoolErr?.message ?? "Failed to create school" }, 400, origin);
    }

    const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
      email: String(adminEmail).trim().toLowerCase(),
      password: String(tempPassword),
      email_confirm: true,
    });

    if (authErr || !createdUser.user) {
      await admin.from("schools").delete().eq("id", school.id);
      return jsonResponse({ error: authErr?.message ?? "Failed to create admin user" }, 400, origin);
    }

    const { error: profErr } = await admin.from("profiles").insert({
      user_id: createdUser.user.id,
      school_id: school.id,
      role: "school_admin",
      username: String(adminUsername).trim().toLowerCase(),
      full_name: String(adminFullName).trim(),
      active: true,
      must_change_password: true,
    });

    if (profErr) {
      await admin.auth.admin.deleteUser(createdUser.user.id);
      await admin.from("schools").delete().eq("id", school.id);
      return jsonResponse({ error: profErr.message }, 400, origin);
    }

    return jsonResponse({ school, adminUserId: createdUser.user.id }, 201, origin);
  }

  if (action === "create_school_user") {
    if (actor.role !== "school_admin" || !actor.school_id) {
      return jsonResponse({ error: "Only school_admin can create school users" }, 403, origin);
    }

    const { role, username, fullName, email, tempPassword } = payload;
    if (!["clerk", "teacher", "school_admin"].includes(role) || !username || !fullName || !email || !tempPassword) {
      return jsonResponse({ error: "Invalid user payload" }, 400, origin);
    }

    const { data: createdUser, error: authErr } = await admin.auth.admin.createUser({
      email: String(email).trim().toLowerCase(),
      password: String(tempPassword),
      email_confirm: true,
    });

    if (authErr || !createdUser.user) {
      return jsonResponse({ error: authErr?.message ?? "Failed to create auth user" }, 400, origin);
    }

    const { data: profile, error: profErr } = await admin
      .from("profiles")
      .insert({
        user_id: createdUser.user.id,
        school_id: actor.school_id,
        role,
        username: String(username).trim().toLowerCase(),
        full_name: String(fullName).trim(),
        active: true,
        must_change_password: true,
      })
      .select("id, username, full_name, role, active")
      .single();

    if (profErr) {
      await admin.auth.admin.deleteUser(createdUser.user.id);
      return jsonResponse({ error: profErr.message }, 400, origin);
    }

    await admin.from("audit_logs").insert({
      school_id: actor.school_id,
      actor_profile_id: actor.id,
      action: "create_user",
      table_name: "profiles",
      record_id: profile.id,
      new_values: { username: profile.username, role: profile.role },
    });

    return jsonResponse({ profile }, 201, origin);
  }

  if (action === "reset_user_password") {
    if (actor.role !== "school_admin" || !actor.school_id) {
      return jsonResponse({ error: "Only school_admin can reset passwords" }, 403, origin);
    }

    const { targetProfileId, newPassword } = payload;
    if (!targetProfileId || !newPassword || String(newPassword).length < 8) {
      return jsonResponse({ error: "Password must be at least 8 characters" }, 400, origin);
    }

    const { data: target } = await admin
      .from("profiles")
      .select("id, user_id, school_id")
      .eq("id", targetProfileId)
      .eq("school_id", actor.school_id)
      .maybeSingle();

    if (!target) {
      return jsonResponse({ error: "User not found in your school" }, 404, origin);
    }

    const { error: updErr } = await admin.auth.admin.updateUserById(target.user_id, {
      password: String(newPassword),
    });
    if (updErr) {
      return jsonResponse({ error: updErr.message }, 400, origin);
    }

    await admin.from("profiles").update({ must_change_password: true }).eq("id", target.id);
    await admin.from("audit_logs").insert({
      school_id: actor.school_id,
      actor_profile_id: actor.id,
      action: "reset_password",
      table_name: "profiles",
      record_id: target.id,
    });

    return jsonResponse({ ok: true }, 200, origin);
  }

  return jsonResponse({ error: "Unknown action" }, 400, origin);
});
