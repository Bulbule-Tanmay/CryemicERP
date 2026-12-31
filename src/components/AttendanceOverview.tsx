"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui";
import { localDateISO } from "@/lib/dates";
import { getSupabaseClient } from "@/lib/supabase/client";

interface Stats {
  students: number;
  today: { present: number; late: number; absent: number };
  trend: { date: string; percent: number }[];
  classes: { name: string; percent: number }[];
}

export function AttendanceOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { data, error: err } = await getSupabaseClient().rpc("attendance_stats", {
        p_today: localDateISO(),
      });
      if (err) setError(err.message);
      else setStats(data as Stats);
    })();
  }, []);

  if (error) return <p role="alert" className="text-[13px] text-[#B91C1C]">{error}</p>;
  if (!stats) return <p className="text-[13px] text-[#64748B]">Loading attendance…</p>;

  const cards: [string, number][] = [
    ["Active students", stats.students],
    ["Present today", stats.today.present],
    ["Late today", stats.today.late],
    ["Absent today", stats.today.absent],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <Card key={label}>
            <p className="text-[12px] text-[#64748B]">{label}</p>
            <p className="text-2xl font-semibold">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-[15px] font-semibold">Attendance %, last 30 days</h2>
          {stats.trend.length === 0 ? (
            <p className="text-[13px] text-[#64748B]">No attendance marked yet.</p>
          ) : (
            <>
              <div className="flex h-40 items-end gap-1">
                {stats.trend.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.date}: ${d.percent}%`}
                    aria-label={`${d.date}: ${d.percent}%`}
                    className="max-w-4 flex-1 rounded-t bg-[#2563EB]"
                    style={{ height: `${d.percent}%` }}
                  />
                ))}
              </div>
              <p className="mt-2 text-[12px] text-[#64748B]">
                {stats.trend[0]!.date} to {stats.trend[stats.trend.length - 1]!.date} (marked days only)
              </p>
            </>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-[15px] font-semibold">Class-wise attendance today</h2>
          {stats.classes.length === 0 ? (
            <p className="text-[13px] text-[#64748B]">No class has been marked today.</p>
          ) : (
            <div className="space-y-2">
              {stats.classes.map((c) => (
                <div key={c.name} className="flex items-center gap-2 text-[12px]">
                  <span className="w-20 truncate">{c.name}</span>
                  <div className="h-3 flex-1 rounded bg-[#64748B]/15">
                    <div className="h-3 rounded bg-[#2563EB]" style={{ width: `${c.percent}%` }} />
                  </div>
                  <span className="w-10 text-right">{c.percent}%</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
