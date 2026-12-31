"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { en } from "@/i18n/en";
import { DOCUMENT_TYPE_LABELS, type DocumentType } from "@/lib/documents";
import { getSupabaseClient } from "@/lib/supabase/client";

interface PendingLeaveItem {
  id: string;
  start_date: string;
  end_date: string;
  reason: string;
  students: { first_name: string; last_name: string } | null;
}

interface RecentDocItem {
  id: string;
  type: DocumentType;
  serial_no: string | null;
  issued_at: string | null;
  data_snapshot: Record<string, string>;
}

export default function DashboardPage() {
  const { data } = useAuth();
  const { showToast } = useToast();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const role = data?.profile.role;

  const [pendingLeave, setPendingLeave] = useState<PendingLeaveItem[]>([]);
  const [recentDocs, setRecentDocs] = useState<RecentDocItem[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);

  const canReviewLeave = role === "school_admin" || role === "teacher";
  const canViewDocs =
    role === "school_admin" || role === "clerk" || role === "student_parent";

  const loadDashboardData = useCallback(async () => {
    if (!schoolId || role === "super_admin") return;
    setLoadingLists(true);
    try {
      const supabase = getSupabaseClient();
      const [leaveRes, docRes] = await Promise.all([
        canReviewLeave
          ? supabase
              .from("leave_requests")
              .select("id, start_date, end_date, reason, students(first_name, last_name)")
              .eq("school_id", schoolId)
              .eq("status", "pending")
              .order("created_at", { ascending: false })
              .limit(5)
          : Promise.resolve({ data: [] }),
        canViewDocs
          ? supabase
              .from("issued_documents")
              .select("id, type, serial_no, issued_at, data_snapshot")
              .eq("school_id", schoolId)
              .eq("status", "issued")
              .order("issued_at", { ascending: false })
              .limit(5)
          : Promise.resolve({ data: [] }),
      ]);
      setPendingLeave((leaveRes.data ?? []) as unknown as PendingLeaveItem[]);
      setRecentDocs((docRes.data ?? []) as RecentDocItem[]);
    } finally {
      setLoadingLists(false);
    }
  }, [schoolId, role, canReviewLeave, canViewDocs]);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  async function handleLeaveDecision(id: string, nextStatus: "approved" | "rejected") {
    if (!profileId) return;
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("leave_requests")
      .update({
        status: nextStatus,
        reviewed_by: profileId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      showToast(error.message, { tone: "error" });
      return;
    }

    await loadDashboardData();
    showToast(
      nextStatus === "approved" ? "Leave request approved." : "Leave request rejected.",
      {
        undoLabel: "Undo",
        onUndo: async () => {
          await supabase
            .from("leave_requests")
            .update({ status: "pending", reviewed_by: null, reviewed_at: null })
            .eq("id", id);
          await loadDashboardData();
        },
      }
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              {en.dashboard.welcome}, {data?.profile.full_name}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {data?.school
                ? `${data.school.name} · ${en.roles[data.profile.role]}`
                : en.dashboard.platformAdmin}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {role === "school_admin" || role === "clerk" ? (
              <Link
                href="/documents"
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors duration-150 hover:bg-[var(--accent-hover)]"
              >
                + {en.dashboard.issueCertificate}
              </Link>
            ) : null}
            {role === "school_admin" || role === "teacher" ? (
              <Link
                href="/attendance"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-muted)]"
              >
                {en.dashboard.markAttendance}
              </Link>
            ) : null}
            {role === "school_admin" || role === "clerk" ? (
              <Link
                href="/students"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors duration-150 hover:bg-[var(--bg-muted)]"
              >
                + {en.dashboard.addStudent}
              </Link>
            ) : null}
          </div>
        </section>

        {role === "super_admin" ? (
          <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <p className="text-sm text-[var(--text-muted)]">{en.dashboard.nextPhaseNote}</p>
            <Link
              href="/schools"
              className="mt-4 inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)]"
            >
              {en.nav.schools}
            </Link>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {canReviewLeave ? (
              <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {en.dashboard.pendingLeaveTitle}
                  </h2>
                  <Link
                    href="/leave"
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                <div className="mt-4">
                  {loadingLists ? (
                    <TableSkeleton rows={3} />
                  ) : pendingLeave.length === 0 ? (
                    <p className="text-sm text-[var(--text-muted)]">
                      {en.dashboard.noPendingLeave}
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {pendingLeave.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {item.students
                                ? `${item.students.first_name} ${item.students.last_name}`
                                : "—"}
                            </p>
                            <p className="font-mono-tabular text-xs text-[var(--text-muted)]">
                              {item.start_date} – {item.end_date} · {item.reason}
                            </p>
                          </div>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleLeaveDecision(item.id, "approved")}
                              className="rounded-md bg-[var(--accent)] px-2.5 py-1 text-xs font-medium text-[var(--accent-fg)]"
                            >
                              {en.leave.approve}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLeaveDecision(item.id, "rejected")}
                              className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
                            >
                              {en.leave.reject}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            ) : null}

            {canViewDocs ? (
              <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {en.dashboard.recentDocsTitle}
                  </h2>
                  <Link
                    href="/documents"
                    className="text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                <div className="mt-4">
                  {loadingLists ? (
                    <TableSkeleton rows={3} />
                  ) : recentDocs.length === 0 ? (
                    <p className="text-sm text-[var(--text-muted)]">
                      {en.dashboard.noRecentDocs}
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {recentDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)]">
                              {doc.data_snapshot?.student_name ?? "—"}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              <span className="font-mono-tabular">{doc.serial_no}</span> ·{" "}
                              {DOCUMENT_TYPE_LABELS[doc.type]}
                            </p>
                          </div>
                          <Link
                            href={`/document?id=${doc.id}&reprint=1`}
                            className="rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                          >
                            {en.documents.openPrint}
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
