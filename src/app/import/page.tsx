"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { Button, Card, PageTitle } from "@/components/ui";
import { en } from "@/i18n/en";
import {
  parseStudentImportRows,
  type ImportParseResult,
  type RawImportRow,
} from "@/lib/student-import";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function ImportStudentsPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;

  const [parsed, setParsed] = useState<ImportParseResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(file: File | undefined) {
    if (!file || !schoolId) return;
    setError(null);
    setImportedCount(null);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setParsed({ validRows: [], errors: [] });
        return;
      }
      const rawRows = XLSX.utils.sheet_to_json<RawImportRow>(workbook.Sheets[firstSheet]!);

      const supabase = getSupabaseClient();
      const { data: existing } = await supabase
        .from("students")
        .select("admission_no")
        .eq("school_id", schoolId);

      const existingSet = new Set(
        (existing ?? []).map((r) => String(r.admission_no).trim().toLowerCase())
      );

      setParsed(parseStudentImportRows(rawRows, existingSet));
    } catch {
      setError(en.common.errorGeneric);
    }
  }

  async function handleImport() {
    if (!schoolId || !parsed || parsed.validRows.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const payload = parsed.validRows.map((r) => ({
        school_id: schoolId,
        admission_no: r.admission_no,
        first_name: r.first_name,
        middle_name: r.middle_name,
        last_name: r.last_name,
        gender: r.gender,
        dob: r.dob,
        address: r.address,
        phone: r.phone,
        admission_date: r.admission_date,
      }));

      const { data: inserted, error: insErr } = await supabase
        .from("students")
        .insert(payload)
        .select("id");

      if (insErr) {
        setError(insErr.message);
        return;
      }
      setImportedCount(inserted?.length ?? payload.length);
      setParsed(null);
    } finally {
      setImporting(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <PageTitle
          title={en.importStudents.title}
          subtitle={en.importStudents.instructions}
        />

        <Card className="space-y-5">
          <div>
            <label
              htmlFor="excel-file"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Spreadsheet (.xlsx, .xls, .csv)
            </label>
            <input
              id="excel-file"
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => void handleFileChange(e.target.files?.[0])}
              className="text-[14px] text-[#64748B]"
            />
          </div>

          {error ? (
            <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
              {error}
            </p>
          ) : null}

          {importedCount !== null ? (
            <p className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] font-medium text-[#1D4ED8]">
              {en.importStudents.donePrefix} {importedCount}
            </p>
          ) : null}

          {parsed ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3 text-[13px] font-medium">
                <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-[#1D4ED8]">
                  {en.importStudents.validCount} {parsed.validRows.length}
                </span>
                <span className="rounded-full bg-[#FDE8E9] px-3 py-1 text-[#A8202B]">
                  {en.importStudents.errorCount} {parsed.errors.length}
                </span>
              </div>

              {parsed.errors.length > 0 ? (
                <div className="max-h-60 overflow-y-auto rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-[13px] text-[#B91C1C]">
                  {parsed.errors.map((err, idx) => (
                    <p key={`${err.rowNumber}-${idx}`}>
                      {en.importStudents.rowLabel} {err.rowNumber} ({err.admission_no || "—"}):{" "}
                      {err.reason}
                    </p>
                  ))}
                </div>
              ) : null}

              <Button
                type="button"
                disabled={importing || parsed.validRows.length === 0}
                onClick={() => void handleImport()}
              >
                {importing ? en.importStudents.importing : en.importStudents.importButton}
              </Button>
            </div>
          ) : null}
        </Card>
      </div>
    </AppShell>
  );
}
