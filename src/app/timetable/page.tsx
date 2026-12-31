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
import { getSupabaseClient } from "@/lib/supabase/client";

const DAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

interface ClassOption {
  id: string;
  name: string;
}

interface SectionOption {
  id: string;
  class_id: string;
  name: string;
}

interface TeacherOption {
  id: string;
  full_name: string;
}

interface SlotRow {
  id: string;
  day_of_week: number;
  period_no: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  profiles: { full_name: string } | null;
}

export default function TimetablePage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const isAdmin = data?.profile.role === "school_admin";

  const [currentYearId, setCurrentYearId] = useState<string | null>(null);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [slots, setSlots] = useState<SlotRow[]>([]);

  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");

  const [dayOfWeek, setDayOfWeek] = useState("1");
  const [periodNo, setPeriodNo] = useState("1");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [subjectName, setSubjectName] = useState("");
  const [teacherId, setTeacherId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    if (!schoolId) return;
    const supabase = getSupabaseClient();
    const [yrRes, clsRes, secRes, tchRes] = await Promise.all([
      supabase
        .from("academic_years")
        .select("id")
        .eq("school_id", schoolId)
        .eq("is_current", true)
        .maybeSingle(),
      supabase.from("classes").select("id, name").eq("school_id", schoolId).order("sort_order"),
      supabase
        .from("sections")
        .select("id, class_id, name")
        .eq("school_id", schoolId)
        .order("sort_order"),
      isAdmin
        ? supabase
            .from("profiles")
            .select("id, full_name")
            .eq("school_id", schoolId)
            .eq("role", "teacher")
            .eq("active", true)
            .order("full_name")
        : Promise.resolve({ data: [] }),
    ]);

    setCurrentYearId(yrRes.data?.id ?? null);
    const clsList = (clsRes.data ?? []) as ClassOption[];
    setClasses(clsList);
    setSections((secRes.data ?? []) as SectionOption[]);
    setTeachers((tchRes.data ?? []) as TeacherOption[]);
    if (!classId && clsList[0]) setClassId(clsList[0].id);
  }, [schoolId, isAdmin, classId]);

  const loadSlots = useCallback(async () => {
    if (!schoolId || !classId) {
      setSlots([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let query = getSupabaseClient()
        .from("timetable_slots")
        .select("id, day_of_week, period_no, start_time, end_time, subject_name, profiles(full_name)")
        .eq("school_id", schoolId)
        .eq("class_id", classId)
        .order("day_of_week")
        .order("period_no");

      if (sectionId) {
        query = query.eq("section_id", sectionId);
      }

      const { data: rows, error: qErr } = await query;
      if (qErr) {
        setError(qErr.message);
        return;
      }
      setSlots((rows ?? []) as unknown as SlotRow[]);
    } finally {
      setLoading(false);
    }
  }, [schoolId, classId, sectionId]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  async function addSlot(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !classId || !currentYearId) {
      setError(en.exams.noCurrentYear);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error: insErr } = await getSupabaseClient().from("timetable_slots").insert({
        school_id: schoolId,
        academic_year_id: currentYearId,
        class_id: classId,
        section_id: sectionId || null,
        day_of_week: Number(dayOfWeek),
        period_no: Number(periodNo),
        start_time: startTime,
        end_time: endTime,
        subject_name: subjectName.trim(),
        teacher_profile_id: teacherId || null,
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }
      setSubjectName("");
      await loadSlots();
    } finally {
      setSaving(false);
    }
  }

  async function deleteSlot(id: string) {
    const { error: delErr } = await getSupabaseClient()
      .from("timetable_slots")
      .delete()
      .eq("id", id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadSlots();
  }

  const filteredSections = sections.filter((s) => s.class_id === classId);

  return (
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle title={en.timetable.title} />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}

        <Card>
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label={en.attendance.classLabel}
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value);
                setSectionId("");
              }}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              label={en.students.selectSection}
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
            >
              <option value="">{en.students.selectSection}</option>
              {filteredSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
        </Card>

        {isAdmin ? (
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              {en.timetable.addSlotTitle}
            </h2>
            <form onSubmit={addSlot} className="mt-3 grid gap-3 sm:grid-cols-3">
              <Select
                label={en.timetable.dayOfWeek}
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
              >
                {DAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </Select>
              <Input
                label={en.timetable.periodNo}
                type="number"
                min={1}
                required
                value={periodNo}
                onChange={(e) => setPeriodNo(e.target.value)}
              />
              <Input
                label={en.timetable.subjectName}
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
              />
              <Input
                label={en.timetable.startTime}
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <Input
                label={en.timetable.endTime}
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
              <Select
                label={en.timetable.teacherLabel}
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
              >
                <option value="">{en.timetable.unassigned}</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </Select>
              <div className="sm:col-span-3">
                <Button type="submit" disabled={saving}>
                  {saving ? en.common.saving : en.common.create}
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        {loading ? (
          <Card>
            <TableSkeleton rows={5} />
          </Card>
        ) : slots.length === 0 ? (
          <Card>
            <EmptyState title={en.common.empty} />
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {DAYS.map((day) => {
              const daySlots = slots.filter((s) => s.day_of_week === day.value);
              if (daySlots.length === 0) return null;
              return (
                <Card key={day.value}>
                  <h3 className="pb-2 text-[14px] font-semibold text-[#0F172A]">{day.label}</h3>
                  <div>
                    {daySlots.map((sl) => (
                      <ListRow
                        key={sl.id}
                        className="flex items-center justify-between gap-2 text-[13px]"
                      >
                        <div>
                          <p className="font-medium text-[#0F172A]">
                            P{sl.period_no} · {sl.subject_name}
                          </p>
                          <p className="text-[12px] tabular-nums text-[#64748B]">
                            {sl.start_time.slice(0, 5)} – {sl.end_time.slice(0, 5)}
                            {sl.profiles?.full_name ? ` · ${sl.profiles.full_name}` : ""}
                          </p>
                        </div>
                        {isAdmin ? (
                          <Button
                            type="button"
                            variant="danger"
                            onClick={() => void deleteSlot(sl.id)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            {en.timetable.deleteSlot}
                          </Button>
                        ) : null}
                      </ListRow>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
