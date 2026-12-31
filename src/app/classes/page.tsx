"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
}

interface SectionItem {
  id: string;
  class_id: string;
  name: string;
}

interface ClassItem {
  id: string;
  name: string;
  sort_order: number;
}

export default function ClassesPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [yearName, setYearName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [className, setClassName] = useState("");
  const [sectionInputs, setSectionInputs] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const [{ data: yData, error: yErr }, { data: cData, error: cErr }, { data: sData, error: sErr }] =
        await Promise.all([
          supabase
            .from("academic_years")
            .select("id, name, start_date, end_date, is_current")
            .eq("school_id", schoolId)
            .order("start_date", { ascending: false }),
          supabase
            .from("classes")
            .select("id, name, sort_order")
            .eq("school_id", schoolId)
            .order("sort_order", { ascending: true }),
          supabase
            .from("sections")
            .select("id, class_id, name")
            .eq("school_id", schoolId)
            .order("sort_order", { ascending: true }),
        ]);

      if (yErr || cErr || sErr) {
        setError((yErr ?? cErr ?? sErr)?.message ?? en.common.errorGeneric);
        return;
      }
      setYears((yData ?? []) as AcademicYear[]);
      setClasses((cData ?? []) as ClassItem[]);
      setSections((sData ?? []) as SectionItem[]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function addYear(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setError(null);
    const supabase = getSupabaseClient();
    const { error: insErr } = await supabase.from("academic_years").insert({
      school_id: schoolId,
      name: yearName.trim(),
      start_date: startDate,
      end_date: endDate,
      is_current: years.length === 0,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setYearName("");
    setStartDate("");
    setEndDate("");
    await loadAll();
  }

  async function setCurrentYear(yearId: string) {
    if (!schoolId) return;
    const supabase = getSupabaseClient();
    await supabase.from("academic_years").update({ is_current: false }).eq("school_id", schoolId);
    await supabase.from("academic_years").update({ is_current: true }).eq("id", yearId);
    await loadAll();
  }

  async function addClass(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setError(null);
    const supabase = getSupabaseClient();
    const { error: insErr } = await supabase.from("classes").insert({
      school_id: schoolId,
      name: className.trim(),
      sort_order: classes.length + 1,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setClassName("");
    await loadAll();
  }

  async function addSection(classId: string) {
    if (!schoolId) return;
    const secName = (sectionInputs[classId] ?? "").trim();
    if (!secName) return;
    setError(null);
    const supabase = getSupabaseClient();
    const { error: insErr } = await supabase.from("sections").insert({
      school_id: schoolId,
      class_id: classId,
      name: secName,
    });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    setSectionInputs((prev) => ({ ...prev, [classId]: "" }));
    await loadAll();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-lg font-semibold text-slate-900">{en.classes.title}</h1>
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{en.classes.yearsTitle}</h2>
          <form onSubmit={addYear} className="mt-3 grid gap-2 sm:grid-cols-4">
            <input
              type="text"
              required
              placeholder={en.classes.yearName}
              value={yearName}
              onChange={(e) => setYearName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              {en.common.create}
            </button>
          </form>

          {loading ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.loading}</p>
          ) : years.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200">
              {years.map((y) => (
                <div key={y.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <span className="font-medium">{y.name}</span>{" "}
                    <span className="text-xs text-slate-500">
                      ({y.start_date} – {y.end_date})
                    </span>
                  </div>
                  {y.is_current ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                      {en.classes.currentBadge}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void setCurrentYear(y.id)}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                    >
                      {en.classes.setCurrent}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{en.classes.classesTitle}</h2>
          <form onSubmit={addClass} className="mt-3 flex gap-2">
            <input
              type="text"
              required
              placeholder={en.classes.className}
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
            >
              {en.common.create}
            </button>
          </form>

          {classes.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200">
              {classes.map((c) => {
                const clsSections = sections.filter((s) => s.class_id === c.id);
                return (
                  <div key={c.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">
                          {clsSections.map((s) => s.name).join(", ") || en.common.empty}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder={en.classes.sectionName}
                          value={sectionInputs[c.id] ?? ""}
                          onChange={(e) =>
                            setSectionInputs((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          className="w-28 rounded-md border border-slate-300 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void addSection(c.id)}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs"
                        >
                          {en.classes.addSection}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
