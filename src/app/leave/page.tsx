"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import {
  Button,
  Card,
  EmptyState,
  Input,
  ListRow,
  PageTitle,
  Textarea,
} from "@/components/ui";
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
        .select(
          "id, start_date, end_date, reason, status, students(first_name, last_name, admission_no)",
          { count: "exact" }
        )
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
        <PageTitle title={en.leave.title} />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}

        {isParent ? (
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.leave.requestTitle}</h2>
            <form onSubmit={submitLeave} className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input
                label={en.leave.startDate}
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <Input
                label={en.leave.endDate}
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
              <div className="sm:col-span-2">
                <Textarea
                  label={en.leave.reason}
                  required
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? en.common.saving : en.leave.submit}
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        <Card>
          {loading ? (
            <TableSkeleton rows={5} />
          ) : rows.length === 0 ? (
            <EmptyState title={en.common.empty} />
          ) : (
            <div>
              {rows.map((r) => (
                <ListRow
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-[14px] font-medium text-[#0F172A]">
                      {r.students
                        ? `${r.students.first_name} ${r.students.last_name} (${r.students.admission_no})`
                        : "—"}
                    </p>
                    <p className="text-[12px] text-[#64748B]">
                      {r.start_date} – {r.end_date} · {r.reason}
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold uppercase text-[#64748B]">
                      {r.status}
                    </p>
                  </div>
                  {canReview && r.status === "pending" ? (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        onClick={() => void reviewLeave(r.id, "approved")}
                        className="h-8 px-3 text-[12px]"
                      >
                        {en.leave.approve}
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => void reviewLeave(r.id, "rejected")}
                        className="h-8 px-3 text-[12px]"
                      >
                        {en.leave.reject}
                      </Button>
                    </div>
                  ) : null}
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
