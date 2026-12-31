"use client";

import { useCallback, useEffect, useState } from "react";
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
  Select,
  StatusToggle,
  type AttendanceStatusValue,
} from "@/components/ui";
import { en } from "@/i18n/en";
import { localDateISO } from "@/lib/dates";
import { getSupabaseClient } from "@/lib/supabase/client";

interface ClassOption {
  id: string;
  name: string;
}

interface RosterStudent {
  id: string;
  rollNo: string;
  first_name: string;
  last_name: string;
  status: AttendanceStatusValue;
}

interface ParentAttendanceRow {
  id: string;
  attendance_date: string;
  status: AttendanceStatusValue;
}

const PAGE_SIZE = 25;

const PARENT_BADGE: Record<AttendanceStatusValue, string> = {
  present: "bg-[#EEF0F4] text-[#14213D]",
  late: "bg-[#FDF0D5] text-[#8A5300]",
  absent: "bg-[#FDE8E9] text-[#A8202B]",
};

export default function AttendancePage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const role = data?.profile.role;
  const isParent = role === "student_parent";

  const [date, setDate] = useState(() => localDateISO());
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [classId, setClassId] = useState("");
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [parentRows, setParentRows] = useState<ParentAttendanceRow[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    if (!schoolId || isParent) return;
    const supabase = getSupabaseClient();
    const { data: cData } = await supabase
      .from("classes")
      .select("id, name")
      .eq("school_id", schoolId)
      .order("sort_order");
    const list = (cData ?? []) as ClassOption[];
    setClasses(list);
    if (!classId && list[0]) setClassId(list[0].id);
  }, [schoolId, isParent, classId]);

  const loadAttendance = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const supabase = getSupabaseClient();
      if (isParent) {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;
        const { data: rows, count, error: qErr } = await supabase
          .from("attendance")
          .select("id, attendance_date, status", { count: "exact" })
          .eq("school_id", schoolId)
          .order("attendance_date", { ascending: false })
          .range(from, to);
        if (qErr) {
          setError(qErr.message);
          return;
        }
        setParentRows((rows ?? []) as ParentAttendanceRow[]);
        setTotal(count ?? 0);
        return;
      }

      if (!classId) {
        setRoster([]);
        return;
      }

      const { data: enr, error: enrErr } = await supabase
        .from("enrollments")
        .select(
          "roll_no, student_id, students(id, admission_no, first_name, last_name), academic_years!inner(is_current)"
        )
        .eq("academic_years.is_current", true)
        .eq("school_id", schoolId)
        .eq("class_id", classId);
      if (enrErr) {
        setError(enrErr.message);
        return;
      }

      const students = (enr ?? [])
        .map((r) => {
          const st = r.students as unknown as {
            id: string;
            admission_no: string;
            first_name: string;
            last_name: string;
          } | null;
          if (!st) return null;
          const roll = (r.roll_no as string | null)?.trim();
          return {
            ...st,
            rollNo: roll && roll.length > 0 ? roll : st.admission_no,
          };
        })
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));

      const ids = students.map((s) => s.id);
      const existingMap = new Map<string, AttendanceStatusValue>();
      if (ids.length > 0) {
        const { data: attData } = await supabase
          .from("attendance")
          .select("student_id, status")
          .eq("school_id", schoolId)
          .eq("attendance_date", date)
          .in("student_id", ids);
        for (const a of attData ?? []) {
          existingMap.set(a.student_id as string, a.status as AttendanceStatusValue);
        }
      }

      setRoster(
        students.map((s) => ({
          id: s.id,
          rollNo: s.rollNo,
          first_name: s.first_name,
          last_name: s.last_name,
          status: existingMap.get(s.id) ?? "present",
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [schoolId, isParent, page, classId, date]);

  useEffect(() => {
    void loadClasses();
  }, [loadClasses]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  function setStudentStatus(studentId: string, next: AttendanceStatusValue) {
    setStatusMsg(null);
    setRoster((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, status: next } : s))
    );
  }

  async function saveAttendance() {
    if (!schoolId || !profileId || roster.length === 0) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const supabase = getSupabaseClient();
      const rows = roster.map((s) => ({
        school_id: schoolId,
        student_id: s.id,
        attendance_date: date,
        status: s.status,
        marked_by: profileId,
      }));
      const { error: upErr } = await supabase
        .from("attendance")
        .upsert(rows, { onConflict: "student_id,attendance_date" });
      if (upErr) {
        setError(upErr.message);
        return;
      }
      setStatusMsg(`${en.attendance.savedCount} ${rows.length}`);
    } finally {
      setSaving(false);
    }
  }

  const presentCount = roster.filter((s) => s.status === "present").length;
  const lateCount = roster.filter((s) => s.status === "late").length;
  const absentCount = roster.filter((s) => s.status === "absent").length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell>
      <div className="space-y-6">
        <PageTitle
          title={en.attendance.title}
          subtitle={isParent ? undefined : en.attendance.markHint}
        />

        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-[#FEF2F2] px-4 py-3 text-[13px] font-medium text-[#B91C1C]"
          >
            {error}
          </p>
        ) : null}

        {statusMsg ? (
          <p
            role="status"
            className="rounded-lg bg-[#EFF6FF] px-4 py-3 text-[13px] font-medium text-[#1D4ED8]"
          >
            {statusMsg}
          </p>
        ) : null}

        <Card>
          {isParent ? (
            <>
              {loading ? (
                <TableSkeleton rows={6} />
              ) : parentRows.length === 0 ? (
                <EmptyState title={en.common.empty} />
              ) : (
                <div>
                  {parentRows.map((r) => (
                    <ListRow key={r.id} className="flex items-center justify-between gap-3">
                      <span className="text-[14px] tabular-nums text-[#0F172A]">
                        {r.attendance_date}
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-[12px] font-semibold ${PARENT_BADGE[r.status]}`}
                      >
                        {en.attendance[r.status]}
                      </span>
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
            </>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label={en.attendance.dateLabel}
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
                <Select
                  label={en.attendance.classLabel}
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                >
                  {classes.length === 0 ? (
                    <option value="">{en.common.empty}</option>
                  ) : (
                    classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))
                  )}
                </Select>
              </div>

              {loading ? (
                <TableSkeleton rows={6} />
              ) : roster.length === 0 ? (
                <EmptyState title={en.common.empty} />
              ) : (
                <div>
                  {roster.map((st) => {
                    const fullName = `${st.first_name} ${st.last_name}`.trim();
                    return (
                      <ListRow
                        key={st.id}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-baseline gap-3">
                          <span className="w-12 shrink-0 text-[13px] font-medium tabular-nums text-[#64748B]">
                            {st.rollNo}
                          </span>
                          <span className="truncate text-[14px] font-medium text-[#0F172A]">
                            {fullName}
                          </span>
                        </div>
                        <StatusToggle
                          value={st.status}
                          studentName={fullName}
                          onChange={(next) => setStudentStatus(st.id, next)}
                        />
                      </ListRow>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-4">
                <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold tabular-nums">
                  <span className="rounded-full bg-[#EEF0F4] px-3 py-1 text-[#14213D]">
                    {en.attendance.present}: {presentCount}
                  </span>
                  <span className="rounded-full bg-[#FDF0D5] px-3 py-1 text-[#8A5300]">
                    {en.attendance.late}: {lateCount}
                  </span>
                  <span className="rounded-full bg-[#FDE8E9] px-3 py-1 text-[#A8202B]">
                    {en.attendance.absent}: {absentCount}
                  </span>
                </div>

                <Button
                  type="button"
                  disabled={saving || roster.length === 0}
                  onClick={() => void saveAttendance()}
                  className="w-full sm:w-auto"
                >
                  {saving ? en.common.saving : en.attendance.saveAttendance}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
