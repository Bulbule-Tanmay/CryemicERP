"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

interface LeaveRow {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  students: { first_name: string; last_name: string; admission_no: string } | null;
}

const PAGE_SIZE = 25;

export default function LeavePage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const studentId = data?.profile.student_id ?? null;
  const role = data?.profile.role;
  const isParent = role === "student_parent";
  const canReview = role === "school_admin" || role === "teacher";

  const [rows, setRows] = useState<LeaveRow[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadLeave = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const { data: list, count, error: qErr } = await supabase
        .from("leave_requests")
        .select("id, start_date, end_date, reason, status, students(first_name, last_name, admission_no)", {
          count: "exact",
        })
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (qErr) {
        setError(qErr.message);
        return;
      }
      setRows((list ?? []) as unknown as LeaveRow[]);
      setTotal(count ?? 0);
    } finally {
      setLoading(false);
    }
  }, [schoolId, page]);

  useEffect(() => {
    void loadLeave();
  }, [loadLeave]);

  async function submitLeave(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !profileId || !studentId) return;
    setSubmitting(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: insErr } = await supabase.from("leave_requests").insert({
        school_id: schoolId,
        student_id: studentId,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim(),
        requested_by: profileId,
        status: "pending",
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }
      setStartDate("");
      setEndDate("");
      setReason("");
      await loadLeave();
    } finally {
      setSubmitting(false);
    }
  }

  async function reviewLeave(id: string, status: "approved" | "rejected") {
    if (!profileId) return;
    const supabase = getSupabaseClient();
    const { error: updErr } = await supabase
      .from("leave_requests")
      .update({
        status,
        reviewed_by: profileId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await loadLeave();
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-lg font-semibold text-slate-900">{en.leave.title}</h1>
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}

        {isParent ? (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{en.leave.requestTitle}</h2>
            <form onSubmit={submitLeave} className="mt-3 grid gap-3 sm:grid-cols-2">
              <input
                type="date"
                required
                title={en.leave.startDate}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="date"
                required
                title={en.leave.endDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <textarea
                required
                rows={2}
                placeholder={en.leave.reason}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm sm:col-span-2"
              />
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                >
                  {submitting ? en.common.saving : en.leave.submit}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <p className="text-sm text-slate-500">{en.common.loading}</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="divide-y divide-slate-200 text-sm">
              {rows.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium text-slate-900">
                      {r.students
                        ? `${r.students.first_name} ${r.students.last_name} (${r.students.admission_no})`
                        : "—"}
                    </p>
                    <p className="text-xs text-slate-600">
                      {r.start_date} – {r.end_date} · {r.reason}
                    </p>
                    <p className="text-xs font-medium uppercase text-slate-500">{r.status}</p>
                  </div>
                  {canReview && r.status === "pending" ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void reviewLeave(r.id, "approved")}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        {en.leave.approve}
                      </button>
                      <button
                        type="button"
                        onClick={() => void reviewLeave(r.id, "rejected")}
                        className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        {en.leave.reject}
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.previous}
            </button>
            <span>
              {en.common.pageOf} {page + 1} {en.common.of} {totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.next}
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
