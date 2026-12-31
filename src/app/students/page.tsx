"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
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
      await loadStudents();
    } finally {
      setCreating(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filteredSections = sections.filter((s) => s.class_id === classId);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-slate-900">{en.students.title}</h1>
          {canEdit ? (
            <Link
              href="/import"
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {en.students.importLink}
            </Link>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}

        {canEdit ? (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{en.students.addTitle}</h2>
            <form onSubmit={handleAddStudent} className="mt-3 grid gap-2 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder={en.students.admissionNo}
                value={admissionNo}
                onChange={(e) => setAdmissionNo(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required
                placeholder={en.students.firstName}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                placeholder={en.students.lastName}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="date"
                required
                title={en.students.dob}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="date"
                required
                title={en.students.admissionDate}
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <select
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSectionId("");
                }}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="">{en.students.selectClass}</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={sectionId}
                disabled={!classId}
                onChange={(e) => setSectionId(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-50"
              >
                <option value="">{en.students.selectSection}</option>
                {filteredSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder={en.students.rollNo}
                value={rollNo}
                onChange={(e) => setRollNo(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <div className="sm:col-span-4">
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  {creating ? en.common.saving : en.common.create}
                </button>
              </div>
            </form>
          </section>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              placeholder={en.students.searchPlaceholder}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <select
              value={classFilter}
              onChange={(e) => {
                setClassFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            >
              <option value="">{en.students.allClasses}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">{en.common.loading}</p>
          ) : students.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200">
              {students.map((st) => (
                <div key={st.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">
                      {[st.first_name, st.middle_name, st.last_name].filter(Boolean).join(" ")}
                    </p>
                    <p className="text-xs text-slate-500">
                      {st.admission_no} · {st.dob}
                    </p>
                  </div>
                  <Link
                    href={`/student?id=${st.id}`}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {en.students.viewProfile}
                  </Link>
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
