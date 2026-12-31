"use client";

import { useCallback, useEffect, useState } from "react";
import { Button, Card, Select } from "@/components/ui";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

interface Named { id: string; name: string }
interface Row { id: string; label: string }
type Outcome = "promote" | "detain" | "left";

export function PromoteStudents({
  schoolId,
  years,
  classes,
  sections,
}: {
  schoolId: string;
  years: Named[];
  classes: Named[];
  sections: (Named & { class_id: string })[];
}) {
  const t = en.classes;
  const [fromYear, setFromYear] = useState("");
  const [fromClass, setFromClass] = useState("");
  const [outcome, setOutcome] = useState<Outcome>("promote");
  const [toYear, setToYear] = useState("");
  const [toClass, setToClass] = useState("");
  const [toSection, setToSection] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setRows([]);
    setSelected([]);
    if (!fromYear || !fromClass) return;
    const { data, error } = await getSupabaseClient()
      .from("enrollments")
      .select("student_id, students!inner(admission_no, first_name, last_name, status)")
      .eq("school_id", schoolId)
      .eq("academic_year_id", fromYear)
      .eq("class_id", fromClass)
      .eq("result", "")
      .eq("students.status", "active");
    if (error) return setMessage(error.message);
    setRows(
      (data ?? []).map((r) => {
        const s = r.students as unknown as { admission_no: string; first_name: string; last_name: string };
        return { id: r.student_id as string, label: `${s.admission_no} · ${s.first_name} ${s.last_name}` };
      })
    );
  }, [schoolId, fromYear, fromClass]);

  useEffect(() => {
    void load();
  }, [load]);

  async function apply() {
    if (!window.confirm(`${t.confirmApply} ${selected.length}`)) return;
    setBusy(true);
    setMessage(null);
    const { data, error } = await getSupabaseClient().rpc("promote_students", {
      p_ids: selected,
      p_from_year: fromYear,
      p_outcome: outcome,
      p_to_year: outcome === "left" ? null : toYear,
      p_to_class: outcome === "promote" ? toClass : null,
      p_to_section: outcome === "promote" && toSection ? toSection : null,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    await load();
    setMessage(`${t.done} ${data}`);
  }

  const options = (list: Named[]) => [
    <option key="" value="">{t.choose}</option>,
    ...list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>),
  ];
  const ready =
    selected.length > 0 &&
    (outcome === "left" || (toYear !== "" && toYear !== fromYear)) &&
    (outcome !== "promote" || toClass !== "");

  return (
    <Card>
      <h2 className="text-[15px] font-semibold text-[#0F172A]">{t.promoteTitle}</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Select label={t.fromYear} value={fromYear} onChange={(e) => setFromYear(e.target.value)}>
          {options(years)}
        </Select>
        <Select label={t.fromClass} value={fromClass} onChange={(e) => setFromClass(e.target.value)}>
          {options(classes)}
        </Select>
        <Select label={t.outcome} value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome)}>
          <option value="promote">{t.promote}</option>
          <option value="detain">{t.detain}</option>
          <option value="left">{t.markLeft}</option>
        </Select>
        {outcome !== "left" ? (
          <Select label={t.toYear} value={toYear} onChange={(e) => setToYear(e.target.value)}>
            {options(years)}
          </Select>
        ) : null}
        {outcome === "promote" ? (
          <>
            <Select
              label={t.toClass}
              value={toClass}
              onChange={(e) => {
                setToClass(e.target.value);
                setToSection("");
              }}
            >
              {options(classes)}
            </Select>
            <Select label={t.toSection} value={toSection} onChange={(e) => setToSection(e.target.value)}>
              {options(sections.filter((s) => s.class_id === toClass))}
            </Select>
          </>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className="mt-3 text-[13px] text-[#64748B]">{fromYear && fromClass ? t.noStudents : ""}</p>
      ) : (
        <div className="mt-3 space-y-1 text-[14px]">
          <label className="flex gap-2 font-medium">
            <input
              type="checkbox"
              checked={selected.length === rows.length}
              onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])}
            />
            {t.selectAll}
          </label>
          {rows.map((r) => (
            <label key={r.id} className="flex gap-2">
              <input
                type="checkbox"
                checked={selected.includes(r.id)}
                onChange={(e) =>
                  setSelected((prev) => (e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id)))
                }
              />
              {r.label}
            </label>
          ))}
        </div>
      )}
      <Button type="button" className="mt-3" disabled={!ready || busy} onClick={() => void apply()}>
        {t.apply}
      </Button>
      {message ? <p className="mt-2 text-[13px] text-[#1D4ED8]">{message}</p> : null}
    </Card>
  );
}
