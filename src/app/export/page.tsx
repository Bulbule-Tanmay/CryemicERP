"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function ExportPage() {
  const { data } = useAuth();
  const school = data?.school;
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    if (!school) return;
    setExporting(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const [students, enrollments, guardians, issued_documents, attendance, leave_requests, notices, consents] =
        await Promise.all([
          supabase.from("students").select("*").eq("school_id", school.id),
          supabase.from("enrollments").select("*").eq("school_id", school.id),
          supabase.from("guardians").select("*").eq("school_id", school.id),
          supabase.from("issued_documents").select("*").eq("school_id", school.id),
          supabase.from("attendance").select("*").eq("school_id", school.id),
          supabase.from("leave_requests").select("*").eq("school_id", school.id),
          supabase.from("notices").select("*").eq("school_id", school.id),
          supabase.from("consents").select("*").eq("school_id", school.id),
        ]);

      const payload = {
        exported_at: new Date().toISOString(),
        school,
        students: students.data ?? [],
        enrollments: enrollments.data ?? [],
        guardians: guardians.data ?? [],
        issued_documents: issued_documents.data ?? [],
        attendance: attendance.data ?? [],
        leave_requests: leave_requests.data ?? [],
        notices: notices.data ?? [],
        consents: consents.data ?? [],
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${school.code}-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError(en.common.errorGeneric);
    } finally {
      setExporting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">{en.dataExport.title}</h1>
        <p className="text-sm text-slate-600">{en.dataExport.description}</p>
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}
        <button
          type="button"
          disabled={exporting || !school}
          onClick={() => void handleExport()}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {exporting ? en.common.loading : en.dataExport.downloadButton}
        </button>
      </div>
    </AppShell>
  );
}
