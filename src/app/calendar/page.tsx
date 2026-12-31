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
  Textarea,
} from "@/components/ui";
import { en } from "@/i18n/en";
import { localDateISO } from "@/lib/dates";
import { getSupabaseClient } from "@/lib/supabase/client";

type EventType = "holiday" | "exam" | "event";

interface CalendarEventRow {
  id: string;
  title: string;
  event_type: EventType;
  start_date: string;
  end_date: string;
  description: string;
  classes: { name: string } | null;
}

interface ClassOption {
  id: string;
  name: string;
}

const TYPE_BADGE: Record<EventType, string> = {
  holiday: "bg-[#FDE8E9] text-[#A8202B]",
  exam: "bg-[#FDF0D5] text-[#8A5300]",
  event: "bg-[#EFF6FF] text-[#1D4ED8]",
};

export default function CalendarPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const isAdmin = data?.profile.role === "school_admin";

  const [currentYearId, setCurrentYearId] = useState<string | null>(null);
  const [events, setEvents] = useState<CalendarEventRow[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);

  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<EventType>("event");
  const [startDate, setStartDate] = useState(() => localDateISO());
  const [endDate, setEndDate] = useState(() => localDateISO());
  const [classId, setClassId] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCalendar = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const [yrRes, evRes, clsRes] = await Promise.all([
        supabase
          .from("academic_years")
          .select("id")
          .eq("school_id", schoolId)
          .eq("is_current", true)
          .maybeSingle(),
        supabase
          .from("calendar_events")
          .select("id, title, event_type, start_date, end_date, description, classes(name)")
          .eq("school_id", schoolId)
          .order("start_date", { ascending: true }),
        supabase.from("classes").select("id, name").eq("school_id", schoolId).order("sort_order"),
      ]);
      if (evRes.error) {
        setError(evRes.error.message);
        return;
      }
      setCurrentYearId(yrRes.data?.id ?? null);
      setEvents((evRes.data ?? []) as unknown as CalendarEventRow[]);
      setClasses((clsRes.data ?? []) as ClassOption[]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  async function addEvent(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !profileId || !currentYearId) {
      setError(en.exams.noCurrentYear);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error: insErr } = await getSupabaseClient().from("calendar_events").insert({
        school_id: schoolId,
        academic_year_id: currentYearId,
        title: title.trim(),
        event_type: eventType,
        start_date: startDate,
        end_date: endDate,
        description: description.trim(),
        class_id: classId || null,
        created_by: profileId,
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }
      setTitle("");
      setDescription("");
      await loadCalendar();
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(id: string) {
    const { error: delErr } = await getSupabaseClient()
      .from("calendar_events")
      .delete()
      .eq("id", id);
    if (delErr) {
      setError(delErr.message);
      return;
    }
    await loadCalendar();
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <PageTitle title={en.calendar.title} />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}

        {isAdmin ? (
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">
              {en.calendar.addEventTitle}
            </h2>
            <form onSubmit={addEvent} className="mt-4 grid gap-3 sm:grid-cols-2">
              <Input
                label={en.calendar.eventTitle}
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Select
                label={en.calendar.eventType}
                value={eventType}
                onChange={(e) => setEventType(e.target.value as EventType)}
              >
                <option value="event">{en.calendar.event}</option>
                <option value="holiday">{en.calendar.holiday}</option>
                <option value="exam">{en.calendar.exam}</option>
              </Select>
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
              <div className="sm:col-span-2">
                <Select
                  label={en.attendance.classLabel}
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                >
                  <option value="">{en.notices.allSchool}</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Textarea
                  label={en.calendar.description}
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving ? en.common.saving : en.common.create}
                </Button>
              </div>
            </form>
          </Card>
        ) : null}

        <Card>
          {loading ? (
            <TableSkeleton rows={5} />
          ) : events.length === 0 ? (
            <EmptyState title={en.common.empty} />
          ) : (
            <div>
              {events.map((ev) => (
                <ListRow
                  key={ev.id}
                  className="flex flex-wrap items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${TYPE_BADGE[ev.event_type]}`}
                      >
                        {en.calendar[ev.event_type]}
                      </span>
                      <h3 className="text-[14px] font-semibold text-[#0F172A]">{ev.title}</h3>
                    </div>
                    <p className="mt-1 text-[12px] tabular-nums text-[#64748B]">
                      {ev.start_date === ev.end_date
                        ? ev.start_date
                        : `${ev.start_date} – ${ev.end_date}`}{" "}
                      · {ev.classes?.name ?? en.notices.allSchool}
                    </p>
                    {ev.description ? (
                      <p className="mt-1 text-[13px] text-[#475569]">{ev.description}</p>
                    ) : null}
                  </div>
                  {isAdmin ? (
                    <Button
                      type="button"
                      variant="danger"
                      onClick={() => void deleteEvent(ev.id)}
                      className="h-8 px-3 text-[12px]"
                    >
                      {en.calendar.deleteEvent}
                    </Button>
                  ) : null}
                </ListRow>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
