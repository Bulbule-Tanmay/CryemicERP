"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AttendanceOverview } from "@/components/AttendanceOverview";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastProvider";
import { Button, Card, EmptyState, ListRow, PageTitle } from "@/components/ui";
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
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle
          title={`${en.dashboard.welcome}, ${data?.profile.full_name ?? ""}`}
          subtitle={
            data?.school
              ? `${data.school.name} · ${en.roles[data.profile.role]}`
              : en.dashboard.platformAdmin
          }
          action={
            <>
              {role === "school_admin" || role === "clerk" ? (
                <Link
                  href="/documents"
                  className="inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  + {en.dashboard.issueCertificate}
                </Link>
              ) : null}
              {role === "school_admin" || role === "teacher" ? (
                <Link
                  href="/attendance"
                  className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                >
                  {en.dashboard.markAttendance}
                </Link>
              ) : null}
              {role === "school_admin" || role === "clerk" ? (
                <Link
                  href="/students"
                  className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                >
                  + {en.dashboard.addStudent}
                </Link>
              ) : null}
            </>
          }
        />

        {role === "school_admin" ? <AttendanceOverview /> : null}

        {role === "super_admin" ? (
          <Card>
            <p className="text-[14px] text-[#64748B]">{en.dashboard.nextPhaseNote}</p>
            <Link
              href="/schools"
              className="mt-4 inline-flex h-10 items-center rounded-lg bg-[#2563EB] px-4 text-[14px] font-medium text-white hover:bg-[#1D4ED8]"
            >
              {en.nav.schools}
            </Link>
          </Card>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {canReviewLeave ? (
              <Card>
                <div className="flex items-center justify-between pb-2">
                  <h2 className="text-[15px] font-semibold text-[#0F172A]">
                    {en.dashboard.pendingLeaveTitle}
                  </h2>
                  <Link
                    href="/leave"
                    className="text-[13px] font-medium text-[#2563EB] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {loadingLists ? (
                  <TableSkeleton rows={3} />
                ) : pendingLeave.length === 0 ? (
                  <EmptyState title={en.dashboard.noPendingLeave} />
                ) : (
                  <div>
                    {pendingLeave.map((item) => (
                      <ListRow
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-[14px] font-medium text-[#0F172A]">
                            {item.students
                              ? `${item.students.first_name} ${item.students.last_name}`
                              : "—"}
                          </p>
                          <p className="text-[12px] text-[#64748B]">
                            {item.start_date} – {item.end_date} · {item.reason}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            onClick={() => void handleLeaveDecision(item.id, "approved")}
                            className="h-8 px-3 text-[12px]"
                          >
                            {en.leave.approve}
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void handleLeaveDecision(item.id, "rejected")}
                            className="h-8 px-3 text-[12px]"
                          >
                            {en.leave.reject}
                          </Button>
                        </div>
                      </ListRow>
                    ))}
                  </div>
                )}
              </Card>
            ) : null}

            {canViewDocs ? (
              <Card>
                <div className="flex items-center justify-between pb-2">
                  <h2 className="text-[15px] font-semibold text-[#0F172A]">
                    {en.dashboard.recentDocsTitle}
                  </h2>
                  <Link
                    href="/documents"
                    className="text-[13px] font-medium text-[#2563EB] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                {loadingLists ? (
                  <TableSkeleton rows={3} />
                ) : recentDocs.length === 0 ? (
                  <EmptyState title={en.dashboard.noRecentDocs} />
                ) : (
                  <div>
                    {recentDocs.map((doc) => (
                      <ListRow
                        key={doc.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-[14px] font-medium text-[#0F172A]">
                            {doc.data_snapshot?.student_name ?? "—"}
                          </p>
                          <p className="text-[12px] text-[#64748B]">
                            <span className="font-mono">{doc.serial_no}</span> ·{" "}
                            {DOCUMENT_TYPE_LABELS[doc.type]}
                          </p>
                        </div>
                        <Link
                          href={`/document?id=${doc.id}&reprint=1`}
                          className="inline-flex h-8 items-center rounded-lg border border-[#E2E8F0] px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                        >
                          {en.documents.openPrint}
                        </Link>
                      </ListRow>
                    ))}
                  </div>
                )}
              </Card>
            ) : null}
          </div>
        )}
      </div>
    </AppShell>
  );
}
