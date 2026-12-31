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
  Select,
} from "@/components/ui";
import { en } from "@/i18n/en";
import { localDateISO } from "@/lib/dates";
import { getSupabaseClient } from "@/lib/supabase/client";

interface ExamRow {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  published: boolean;
}

interface ExamSubjectRow {
  id: string;
  exam_id: string;
  class_id: string;
  subject_name: string;
  max_marks: number;
  passing_marks: number;
  exam_date: string | null;
}

interface ClassOption {
  id: string;
  name: string;
}

interface MarkRosterRow {
  studentId: string;
  rollNo: string;
  fullName: string;
  marks: string;
  isAbsent: boolean;
  remarks: string;
}

interface ParentMarkRow {
  id: string;
  marks_obtained: number | null;
  is_absent: boolean;
  remarks: string;
  exam_subjects: {
    subject_name: string;
    max_marks: number;
    passing_marks: number;
    exams: { name: string } | null;
  } | null;
}

export default function ExamsPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const role = data?.profile.role;
  const isAdmin = role === "school_admin";
  const isParent = role === "student_parent";

  const [currentYearId, setCurrentYearId] = useState<string | null>(null);
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [subjects, setSubjects] = useState<ExamSubjectRow[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);

  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedSubjectId, setSelectedSubjectId] = useState("");

  const [roster, setRoster] = useState<MarkRosterRow[]>([]);
  const [parentMarks, setParentMarks] = useState<ParentMarkRow[]>([]);

  const [examName, setExamName] = useState("");
  const [startDate, setStartDate] = useState(() => localDateISO());
  const [endDate, setEndDate] = useState(() => localDateISO());

  const [subjectName, setSubjectName] = useState("");
  const [maxMarks, setMaxMarks] = useState("100");
  const [passingMarks, setPassingMarks] = useState("35");
  const [examDate, setExamDate] = useState(() => localDateISO());

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadBase = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      if (isParent) {
        const { data: marks, error: mErr } = await supabase
          .from("student_marks")
          .select(
            "id, marks_obtained, is_absent, remarks, exam_subjects(subject_name, max_marks, passing_marks, exams(name))"
          )
          .eq("school_id", schoolId);
        if (mErr) {
          setError(mErr.message);
          return;
        }
        setParentMarks((marks ?? []) as unknown as ParentMarkRow[]);
        return;
      }

      const [yrRes, exRes, clsRes, subRes] = await Promise.all([
        supabase
          .from("academic_years")
          .select("id")
          .eq("school_id", schoolId)
          .eq("is_current", true)
          .maybeSingle(),
        supabase
          .from("exams")
          .select("id, name, start_date, end_date, published")
          .eq("school_id", schoolId)
          .order("start_date", { ascending: false }),
        supabase
          .from("classes")
          .select("id, name")
          .eq("school_id", schoolId)
          .order("sort_order"),
        supabase
          .from("exam_subjects")
          .select("id, exam_id, class_id, subject_name, max_marks, passing_marks, exam_date")
          .eq("school_id", schoolId)
          .order("subject_name"),
      ]);

      setCurrentYearId(yrRes.data?.id ?? null);
      const exList = (exRes.data ?? []) as ExamRow[];
      const clsList = (clsRes.data ?? []) as ClassOption[];
      setExams(exList);
      setClasses(clsList);
      setSubjects((subRes.data ?? []) as ExamSubjectRow[]);
      if (!selectedExamId && exList[0]) setSelectedExamId(exList[0].id);
      if (!selectedClassId && clsList[0]) setSelectedClassId(clsList[0].id);
    } finally {
      setLoading(false);
    }
  }, [schoolId, isParent, selectedExamId, selectedClassId]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  const filteredSubjects = subjects.filter(
    (s) => s.exam_id === selectedExamId && s.class_id === selectedClassId
  );

  useEffect(() => {
    if (filteredSubjects.length === 0) {
      setSelectedSubjectId("");
    } else if (!filteredSubjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(filteredSubjects[0]!.id);
    }
  }, [filteredSubjects, selectedSubjectId]);

  const loadMarksRoster = useCallback(async () => {
    if (!schoolId || isParent || !selectedClassId || !selectedSubjectId) {
      setRoster([]);
      return;
    }
    const supabase = getSupabaseClient();
    const [{ data: enr }, { data: existing }] = await Promise.all([
      supabase
        .from("enrollments")
        .select(
          "roll_no, student_id, students(id, admission_no, first_name, last_name), academic_years!inner(is_current)"
        )
        .eq("academic_years.is_current", true)
        .eq("school_id", schoolId)
        .eq("class_id", selectedClassId),
      supabase
        .from("student_marks")
        .select("student_id, marks_obtained, is_absent, remarks")
        .eq("school_id", schoolId)
        .eq("exam_subject_id", selectedSubjectId),
    ]);

    const markMap = new Map<
      string,
      { marks_obtained: number | null; is_absent: boolean; remarks: string }
    >();
    for (const m of existing ?? []) {
      markMap.set(m.student_id as string, {
        marks_obtained: m.marks_obtained as number | null,
        is_absent: Boolean(m.is_absent),
        remarks: String(m.remarks ?? ""),
      });
    }

    const rows = (enr ?? [])
      .map((r) => {
        const st = r.students as unknown as {
          id: string;
          admission_no: string;
          first_name: string;
          last_name: string;
        } | null;
        if (!st) return null;
        const prev = markMap.get(st.id);
        const roll = (r.roll_no as string | null)?.trim();
        return {
          studentId: st.id,
          rollNo: roll && roll.length > 0 ? roll : st.admission_no,
          fullName: `${st.first_name} ${st.last_name}`.trim(),
          marks:
            prev?.marks_obtained !== null && prev?.marks_obtained !== undefined
              ? String(prev.marks_obtained)
              : "",
          isAbsent: prev?.is_absent ?? false,
          remarks: prev?.remarks ?? "",
        };
      })
      .filter((x): x is MarkRosterRow => Boolean(x))
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));

    setRoster(rows);
  }, [schoolId, isParent, selectedClassId, selectedSubjectId]);

  useEffect(() => {
    void loadMarksRoster();
  }, [loadMarksRoster]);

  async function createExam(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !currentYearId) {
      setError(en.exams.noCurrentYear);
      return;
    }
    setError(null);
    const { error: insErr } = await getSupabaseClient().from("exams").insert({
      school_id: schoolId,
      academic_year_id: currentYearId,
      name: examName.trim(),
      start_date: startDate,
      end_date: endDate,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setExamName("");
    await loadBase();
  }

  async function togglePublish(exam: ExamRow) {
    const { error: updErr } = await getSupabaseClient()
      .from("exams")
      .update({ published: !exam.published })
      .eq("id", exam.id);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await loadBase();
  }

  async function addSubject(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !selectedExamId || !selectedClassId) return;
    setError(null);
    const { error: insErr } = await getSupabaseClient().from("exam_subjects").insert({
      school_id: schoolId,
      exam_id: selectedExamId,
      class_id: selectedClassId,
      subject_name: subjectName.trim(),
      max_marks: Number(maxMarks),
      passing_marks: Number(passingMarks),
      exam_date: examDate || null,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setSubjectName("");
    await loadBase();
  }

  async function saveMarks() {
    if (!schoolId || !profileId || !selectedSubjectId || roster.length === 0) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const payload = roster.map((r) => ({
        school_id: schoolId,
        exam_subject_id: selectedSubjectId,
        student_id: r.studentId,
        marks_obtained: r.isAbsent || r.marks.trim() === "" ? null : Number(r.marks),
        is_absent: r.isAbsent,
        remarks: r.remarks.trim(),
        entered_by: profileId,
      }));
      const { error: upErr } = await getSupabaseClient()
        .from("student_marks")
        .upsert(payload, { onConflict: "exam_subject_id,student_id" });
      if (upErr) {
        setError(upErr.message);
        return;
      }
      setStatusMsg(en.exams.savedMarks);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle title={en.exams.title} />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}
        {statusMsg ? (
          <p className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] font-medium text-[#1D4ED8]">
            {statusMsg}
          </p>
        ) : null}

        {isParent ? (
          <Card>
            {loading ? (
              <TableSkeleton rows={5} />
            ) : parentMarks.length === 0 ? (
              <EmptyState title={en.common.empty} />
            ) : (
              <div>
                {parentMarks.map((m) => {
                  const sub = m.exam_subjects;
                  const passed =
                    !m.is_absent &&
                    m.marks_obtained !== null &&
                    sub !== null &&
                    m.marks_obtained >= sub.passing_marks;
                  return (
                    <ListRow
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-[14px]"
                    >
                      <div>
                        <p className="font-medium text-[#0F172A]">
                          {sub?.exams?.name ?? "Exam"} · {sub?.subject_name ?? ""}
                        </p>
                        {m.remarks ? (
                          <p className="text-[12px] text-[#64748B]">{m.remarks}</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        {m.is_absent ? (
                          <span className="rounded-full bg-[#FDE8E9] px-2.5 py-0.5 text-[12px] font-semibold text-[#A8202B]">
                            {en.exams.absentLabel}
                          </span>
                        ) : (
                          <>
                            <span className="font-semibold text-[#0F172A]">
                              {m.marks_obtained ?? "—"} / {sub?.max_marks ?? "—"}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                                passed
                                  ? "bg-[#EFF6FF] text-[#1D4ED8]"
                                  : "bg-[#FDE8E9] text-[#A8202B]"
                              }`}
                            >
                              {passed ? en.exams.passBadge : en.exams.failBadge}
                            </span>
                          </>
                        )}
                      </div>
                    </ListRow>
                  );
                })}
              </div>
            )}
          </Card>
        ) : (
          <>
            {isAdmin ? (
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <h2 className="text-[15px] font-semibold text-[#0F172A]">
                    {en.exams.createExamTitle}
                  </h2>
                  <form onSubmit={createExam} className="mt-3 grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-3">
                      <Input
                        label={en.exams.examName}
                        type="text"
                        required
                        value={examName}
                        onChange={(e) => setExamName(e.target.value)}
                      />
                    </div>
                    <Input
                      label={en.exams.startDate}
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                    <Input
                      label={en.exams.endDate}
                      type="date"
                      required
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                    <div className="flex items-end">
                      <Button type="submit" className="w-full">
                        {en.common.create}
                      </Button>
                    </div>
                  </form>

                  <div className="mt-4">
                    {exams.length === 0 ? (
                      <EmptyState title={en.common.empty} />
                    ) : (
                      exams.map((ex) => (
                        <ListRow
                          key={ex.id}
                          className="flex items-center justify-between gap-2 text-[14px]"
                        >
                          <div>
                            <p className="font-medium text-[#0F172A]">{ex.name}</p>
                            <p className="text-[12px] text-[#64748B]">
                              {ex.start_date} – {ex.end_date} ·{" "}
                              {ex.published ? en.exams.publishedBadge : en.exams.draftBadge}
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => void togglePublish(ex)}
                            className="h-8 px-3 text-[12px]"
                          >
                            {ex.published ? en.exams.unpublish : en.exams.publish}
                          </Button>
                        </ListRow>
                      ))
                    )}
                  </div>
                </Card>

                <Card>
                  <h2 className="text-[15px] font-semibold text-[#0F172A]">
                    {en.exams.addSubjectTitle}
                  </h2>
                  <form onSubmit={addSubject} className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Select
                      label={en.exams.selectExam}
                      value={selectedExamId}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                    >
                      {exams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.name}
                        </option>
                      ))}
                    </Select>
                    <Select
                      label={en.attendance.classLabel}
                      value={selectedClassId}
                      onChange={(e) => setSelectedClassId(e.target.value)}
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label={en.exams.subjectName}
                      type="text"
                      required
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                    />
                    <Input
                      label={en.exams.examDate}
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                    />
                    <Input
                      label={en.exams.maxMarks}
                      type="number"
                      min={1}
                      required
                      value={maxMarks}
                      onChange={(e) => setMaxMarks(e.target.value)}
                    />
                    <Input
                      label={en.exams.passingMarks}
                      type="number"
                      min={0}
                      required
                      value={passingMarks}
                      onChange={(e) => setPassingMarks(e.target.value)}
                    />
                    <div className="sm:col-span-2">
                      <Button type="submit">{en.common.create}</Button>
                    </div>
                  </form>
                </Card>
              </div>
            ) : null}

            <Card>
              <h2 className="text-[15px] font-semibold text-[#0F172A]">
                {en.exams.enterMarksTitle}
              </h2>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Select
                  label={en.exams.selectExam}
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                >
                  {exams.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </Select>
                <Select
                  label={en.attendance.classLabel}
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <Select
                  label={en.exams.selectSubject}
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                >
                  {filteredSubjects.length === 0 ? (
                    <option value="">{en.common.empty}</option>
                  ) : (
                    filteredSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.subject_name} (Max {s.max_marks})
                      </option>
                    ))
                  )}
                </Select>
              </div>

              <div className="mt-4">
                {loading ? (
                  <TableSkeleton rows={5} />
                ) : roster.length === 0 ? (
                  <EmptyState title={en.common.empty} />
                ) : (
                  roster.map((st, idx) => (
                    <ListRow
                      key={st.studentId}
                      className="grid items-center gap-3 sm:grid-cols-12"
                    >
                      <div className="sm:col-span-5">
                        <span className="mr-2 text-[12px] tabular-nums text-[#64748B]">
                          {st.rollNo}
                        </span>
                        <span className="text-[14px] font-medium text-[#0F172A]">
                          {st.fullName}
                        </span>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          disabled={st.isAbsent}
                          placeholder={en.exams.marksLabel}
                          value={st.marks}
                          onChange={(e) =>
                            setRoster((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, marks: e.target.value } : row
                              )
                            )
                          }
                          className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[14px] tabular-nums"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-[13px] text-[#0F172A] sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={st.isAbsent}
                          onChange={(e) =>
                            setRoster((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, isAbsent: e.target.checked } : row
                              )
                            )
                          }
                        />
                        {en.exams.absentLabel}
                      </label>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          placeholder={en.exams.remarksLabel}
                          value={st.remarks}
                          onChange={(e) =>
                            setRoster((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, remarks: e.target.value } : row
                              )
                            )
                          }
                          className="h-9 w-full rounded-lg border border-[#E2E8F0] px-2.5 text-[13px]"
                        />
                      </div>
                    </ListRow>
                  ))
                )}
              </div>

              {roster.length > 0 ? (
                <div className="mt-4 border-t border-[#E2E8F0] pt-4">
                  <Button type="button" disabled={saving} onClick={() => void saveMarks()}>
                    {saving ? en.common.saving : en.exams.saveMarks}
                  </Button>
                </div>
              ) : null}
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
