"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, PageTitle } from "@/components/ui";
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
      const [
        students,
        enrollments,
        guardians,
        issued_documents,
        attendance,
        leave_requests,
        notices,
        consents,
      ] = await Promise.all([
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
      <div className="space-y-6">
        <PageTitle title={en.dataExport.title} subtitle={en.dataExport.description} />

        <Card className="space-y-4">
          {error ? (
            <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            disabled={exporting || !school}
            onClick={() => void handleExport()}
          >
            {exporting ? en.common.loading : en.dataExport.downloadButton}
          </Button>
        </Card>
      </div>
    </AppShell>
  );
}
