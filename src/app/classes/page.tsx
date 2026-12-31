"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { PromoteStudents } from "@/components/PromoteStudents";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import { Button, Card, EmptyState, Input, ListRow, PageTitle } from "@/components/ui";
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
        <PageTitle title={en.classes.title} />
        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}

        <Card>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.classes.yearsTitle}</h2>
          <form onSubmit={addYear} className="mt-3 grid gap-3 sm:grid-cols-4">
            <Input
              label={en.classes.yearName}
              type="text"
              required
              value={yearName}
              onChange={(e) => setYearName(e.target.value)}
            />
            <Input
              label={en.classes.startDate}
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label={en.classes.endDate}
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
            {loading ? (
              <TableSkeleton rows={3} />
            ) : years.length === 0 ? (
              <EmptyState title={en.common.empty} />
            ) : (
              years.map((y) => (
                <ListRow key={y.id} className="flex items-center justify-between gap-2 text-[14px]">
                  <div>
                    <span className="font-medium text-[#0F172A]">{y.name}</span>{" "}
                    <span className="text-[12px] text-[#64748B]">
                      ({y.start_date} – {y.end_date})
                    </span>
                  </div>
                  {y.is_current ? (
                    <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[12px] font-medium text-[#1D4ED8]">
                      {en.classes.currentBadge}
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void setCurrentYear(y.id)}
                      className="h-8 px-3 text-[12px]"
                    >
                      {en.classes.setCurrent}
                    </Button>
                  )}
                </ListRow>
              ))
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.classes.classesTitle}</h2>
          <form onSubmit={addClass} className="mt-3 flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <Input
                label={en.classes.className}
                type="text"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
              />
            </div>
            <Button type="submit">{en.common.create}</Button>
          </form>

          <div className="mt-4">
            {classes.length === 0 ? (
              <EmptyState title={en.common.empty} />
            ) : (
              classes.map((c) => {
                const clsSections = sections.filter((s) => s.class_id === c.id);
                return (
                  <ListRow key={c.id}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[14px] font-medium text-[#0F172A]">{c.name}</p>
                        <p className="text-[12px] text-[#64748B]">
                          {clsSections.map((s) => s.name).join(", ") || en.common.empty}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder={en.classes.sectionName}
                          value={sectionInputs[c.id] ?? ""}
                          onChange={(e) =>
                            setSectionInputs((prev) => ({ ...prev, [c.id]: e.target.value }))
                          }
                          className="h-9 w-28 rounded-lg border border-[#E2E8F0] px-2.5 text-[13px]"
                        />
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void addSection(c.id)}
                          className="h-9 px-3 text-[12px]"
                        >
                          {en.classes.addSection}
                        </Button>
                      </div>
                    </div>
                  </ListRow>
                );
              })
            )}
          </div>
        </Card>
        {schoolId ? (
          <PromoteStudents schoolId={schoolId} years={years} classes={classes} sections={sections} />
        ) : null}
      </div>
    </AppShell>
  );
}
