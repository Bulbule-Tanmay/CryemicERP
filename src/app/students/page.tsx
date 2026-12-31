"use client";

import Link from "next/link";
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
import { getSupabaseClient } from "@/lib/supabase/client";

interface StudentRow {
  id: string;
  admission_no: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  dob: string;
  status: string;
}

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  class_id: string;
  name: string;
}

const PAGE_SIZE = 25;

export default function StudentsPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const canEdit = data?.profile.role === "school_admin" || data?.profile.role === "clerk";

  const [students, setStudents] = useState<StudentRow[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [currentYearId, setCurrentYearId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [admissionNo, setAdmissionNo] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dob, setDob] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [creating, setCreating] = useState(false);

  const loadMeta = useCallback(async () => {
    if (!schoolId) return;
    const supabase = getSupabaseClient();
    const [{ data: cData }, { data: sData }, { data: yData }] = await Promise.all([
      supabase.from("classes").select("id, name").eq("school_id", schoolId).order("sort_order"),
      supabase.from("sections").select("id, class_id, name").eq("school_id", schoolId).order("sort_order"),
      supabase
        .from("academic_years")
        .select("id")
        .eq("school_id", schoolId)
        .eq("is_current", true)
        .maybeSingle(),
    ]);
    setClasses((cData ?? []) as ClassOption[]);
    setSections((sData ?? []) as SectionOption[]);
    setCurrentYearId(yData?.id ?? null);
  }, [schoolId]);

  const loadStudents = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let filteredIds: string[] | null = null;
      if (classFilter) {
        const { data: enr } = await supabase
          .from("enrollments")
          .select("student_id")
          .eq("school_id", schoolId)
          .eq("class_id", classFilter);
        filteredIds = (enr ?? []).map((r) => r.student_id as string);
        if (filteredIds.length === 0) {
          setStudents([]);
          setTotal(0);
          setLoading(false);
          return;
        }
      }

      let query = supabase
        .from("students")
        .select("id, admission_no, first_name, middle_name, last_name, dob, status", {
          count: "exact",
        })
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (filteredIds) {
        query = query.in("id", filteredIds);
      }

      const q = search.trim();
      if (q) {
        query = query.or(
          `admission_no.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`
        );
      }

      const { data: rows, count, error: qErr } = await query;
      if (qErr) {
        setError(qErr.message);
        return;
      }
      setStudents((rows ?? []) as StudentRow[]);
      setTotal(count ?? 0);
    } finally {
      setLoading(false);
    }
  }, [schoolId, page, search, classFilter]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  async function handleAddStudent(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !canEdit) return;
    setCreating(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { data: created, error: insErr } = await supabase
        .from("students")
        .insert({
          school_id: schoolId,
          admission_no: admissionNo.trim(),
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          dob,
          admission_date: admissionDate,
        })
        .select("id")
        .single();

      if (insErr || !created) {
        setError(insErr?.message ?? en.common.errorGeneric);
        return;
      }

      if (classId && currentYearId) {
        await supabase.from("enrollments").insert({
          school_id: schoolId,
          student_id: created.id,
          academic_year_id: currentYearId,
          class_id: classId,
          section_id: sectionId || null,
          roll_no: rollNo.trim(),
        });
      }

      setAdmissionNo("");
      setFirstName("");
      setLastName("");
      setDob("");
      setAdmissionDate("");
      setClassId("");
      setSectionId("");
      setRollNo("");
      setShowAdd(false);
      await loadStudents();
    } finally {
      setCreating(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filteredSections = sections.filter((s) => s.class_id === classId);

  return (
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle
          title={en.students.title}
          action={
            canEdit ? (
              <>
                <Link
                  href="/import"
                  className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
                >
                  {en.students.importLink}
                </Link>
                <Button type="button" onClick={() => setShowAdd((v) => !v)}>
                  {showAdd ? en.common.cancel : `+ ${en.students.addTitle}`}
                </Button>
              </>
            ) : null
          }
        />

        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]"
          >
            {error}
          </p>
        ) : null}

        {canEdit && showAdd ? (
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.students.addTitle}</h2>
            <form onSubmit={handleAddStudent} className="mt-4 grid gap-3 sm:grid-cols-4">
              <Input
                label={en.students.admissionNo}
                type="text"
                required
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
              />
              <Input
                label={en.students.firstName}
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
              <Input
                label={en.students.lastName}
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
              <Input
                label={en.students.dob}
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
              <Input
                label={en.students.admissionDate}
                type="date"
                required
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
              />
              <Select
                label={en.students.selectClass}
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSectionId("");
                }}
              >
                <option value="">{en.students.selectClass}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select
                label={en.students.selectSection}
                value={sectionId}
                disabled={!classId}
                onChange={(e) => setSectionId(e.target.value)}
              >
                <option value="">{en.students.selectSection}</option>
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input
                label={en.students.rollNo}
                type="text"
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
              />
              <div className="sm:col-span-4">
                <Button type="submit" disabled={creating}>
                  {creating ? en.common.saving : en.common.create}
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        <Card>
          <div className="grid gap-3 pb-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                label={en.students.searchPlaceholder}
                type="search"
                placeholder={en.students.searchPlaceholder}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </div>
            <Select
              label={en.students.allClasses}
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">{en.students.allClasses}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          {loading ? (
            <TableSkeleton rows={6} />
          ) : students.length === 0 ? (
            <EmptyState title={en.common.empty} />
          ) : (
            <div>
              {students.map((st) => (
                <ListRow key={st.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#0F172A]">
                      {[st.first_name, st.middle_name, st.last_name].filter(Boolean).join(" ")}
                    </p>
                    <p className="text-[12px] tabular-nums text-[#64748B]">
                      {st.admission_no} · {st.dob}
                    </p>
                  </div>
                  <Link
                    href={`/student?id=${st.id}`}
                    className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[#E2E8F0] px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                  >
                    {en.students.viewProfile}
                  </Link>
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
