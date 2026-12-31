"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

type Status = "active" | "left" | "inactive";
interface Named { id: string; name: string; class_id?: string; is_current?: boolean }

export function StudentPlacement(props: {
  schoolId: string;
  studentId: string;
  status: Status;
  onSaved: () => Promise<void>;
}) {
  const { schoolId, studentId, onSaved } = props;
  const t = en.studentProfile;
  const [status, setStatus] = useState<Status>(props.status);
  const [years, setYears] = useState<Named[]>([]);
  const [classes, setClasses] = useState<Named[]>([]);
  const [sections, setSections] = useState<Named[]>([]);
  const [yearId, setYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    const db = getSupabaseClient();
    const [y, c, s] = await Promise.all([
      db.from("academic_years").select("id, name, is_current").eq("school_id", schoolId),
      db.from("classes").select("id, name").eq("school_id", schoolId).order("sort_order"),
      db.from("sections").select("id, name, class_id").eq("school_id", schoolId).order("sort_order"),
    ]);
    setYears(y.data ?? []);
    setClasses(c.data ?? []);
    setSections(s.data ?? []);
    const current = y.data?.find((row) => row.is_current);
    if (!current) return;
    setYearId(current.id);
    const { data: enr } = await db
      .from("enrollments")
      .select("class_id, section_id, roll_no")
      .eq("student_id", studentId)
      .eq("academic_year_id", current.id)
      .maybeSingle();
    setClassId(enr?.class_id ?? "");
    setSectionId(enr?.section_id ?? "");
    setRollNo(enr?.roll_no ?? "");
  }, [schoolId, studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const db = getSupabaseClient();
    const { error } = await db.from("students").update({ status }).eq("id", studentId);
    if (error) return setMessage(error.message);
    if (yearId && classId) {
      const { error: enrErr } = await db.from("enrollments").upsert(
        {
          school_id: schoolId,
          student_id: studentId,
          academic_year_id: yearId,
          class_id: classId,
          section_id: sectionId || null,
          roll_no: rollNo.trim(),
        },
        { onConflict: "school_id,student_id,academic_year_id" }
      );
      if (enrErr) return setMessage(enrErr.message);
    }
    await onSaved();
  }

  return (
    <Card>
      <h2 className="text-[15px] font-semibold text-[#0F172A]">{t.placementTitle}</h2>
      <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
        <Select label={t.status} value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          <option value="active">{t.statusActive}</option>
          <option value="left">{t.statusLeft}</option>
          <option value="inactive">{t.statusInactive}</option>
        </Select>
        <Input label={t.year} value={years.find((y) => y.id === yearId)?.name ?? ""} disabled />
        <Select
          label={t.classLabel}
          value={classId}
          onChange={(e) => {
            setClassId(e.target.value);
            setSectionId("");
          }}
        >
          <option value="">{en.classes.choose}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </Select>
        <Select label={t.section} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
          <option value="">{t.noSection}</option>
          {sections.filter((s) => s.class_id === classId).map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </Select>
        <Input label={t.rollNo} value={rollNo} onChange={(e) => setRollNo(e.target.value)} />
        <div className="flex items-end">
          <Button type="submit">{en.common.save}</Button>
        </div>
      </form>
      {message ? <p className="mt-2 text-[13px] text-[#B91C1C]">{message}</p> : null}
    </Card>
  );
}
