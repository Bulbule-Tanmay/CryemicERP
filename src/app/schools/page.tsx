"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { TableSkeleton } from "@/components/Skeleton";
import { Button, Card, EmptyState, Input, ListRow, PageTitle } from "@/components/ui";
import { en } from "@/i18n/en";
import type { SchoolInfo } from "@/lib/roles";
import { getSupabaseClient } from "@/lib/supabase/client";

const PAGE_SIZE = 25;

export default function SchoolsPage() {
  const [schools, setSchools] = useState<SchoolInfo[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [schoolName, setSchoolName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [adminFullName, setAdminFullName] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [tempPassword, setTempPassword] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchSchools = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data, count, error: qErr } = await supabase
        .from("schools")
        .select("id, name, code, address, phone, email, logo_path, status, clerk_enabled", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .range(from, to);

      if (qErr) {
        setError(qErr.message);
        return;
      }
      setSchools((data ?? []) as SchoolInfo[]);
      setTotal(count ?? 0);
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void fetchSchools();
  }, [fetchSchools]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: fnErr } = await supabase.functions.invoke("admin-users", {
        body: {
          action: "create_school_with_admin",
          schoolName,
          schoolCode,
          adminFullName,
          adminUsername,
          adminEmail,
          tempPassword,
        },
      });
      if (fnErr) {
        setError(fnErr.message);
        return;
      }
      setSchoolName("");
      setSchoolCode("");
      setAdminFullName("");
      setAdminUsername("");
      setAdminEmail("");
      setTempPassword("");
      await fetchSchools();
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setCreating(false);
    }
  }

  async function toggleStatus(school: SchoolInfo) {
    const nextStatus = school.status === "active" ? "suspended" : "active";
    const supabase = getSupabaseClient();
    const { error: updErr } = await supabase
      .from("schools")
      .update({ status: nextStatus })
      .eq("id", school.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await fetchSchools();
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle title={en.schools.title} />

        <Card>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.schools.createTitle}</h2>
          <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input
              label={en.schools.schoolName}
              type="text"
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
            />
            <Input
              label={en.schools.schoolCode}
              type="text"
              required
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value)}
            />
            <Input
              label={en.schools.adminFullName}
              type="text"
              required
              value={adminFullName}
              onChange={(e) => setAdminFullName(e.target.value)}
            />
            <Input
              label={en.schools.adminUsername}
              type="text"
              required
              value={adminUsername}
              onChange={(e) => setAdminUsername(e.target.value)}
            />
            <Input
              label={en.schools.adminEmail}
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
            />
            <Input
              label={en.schools.tempPassword}
              type="password"
              required
              minLength={8}
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
            />
            <div className="sm:col-span-2">
              <Button type="submit" disabled={creating}>
                {creating ? en.common.saving : en.schools.createButton}
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <h2 className="pb-2 text-[15px] font-semibold text-[#0F172A]">{en.schools.title}</h2>
          {error ? (
            <p className="mb-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
              {error}
            </p>
          ) : null}

          {loading ? (
            <TableSkeleton rows={4} />
          ) : schools.length === 0 ? (
            <EmptyState title={en.common.empty} />
          ) : (
            <div>
              {schools.map((s) => (
                <ListRow
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[14px] font-medium text-[#0F172A]">
                      {s.name} <span className="font-mono text-[12px] text-[#64748B]">({s.code})</span>
                    </p>
                    <p className="text-[12px] text-[#64748B]">
                      {s.status === "active" ? en.common.active : en.common.suspended}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => void toggleStatus(s)}
                    className="h-8 px-3 text-[12px]"
                  >
                    {s.status === "active" ? en.schools.suspend : en.schools.activate}
                  </Button>
                </ListRow>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-[13px] text-[#64748B]">
            <Button
              type="button"
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              {en.common.previous}
            </Button>
            <span>
              {en.common.pageOf} {page + 1} {en.common.of} {totalPages}
            </span>
            <Button
              type="button"
              variant="secondary"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {en.common.next}
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
