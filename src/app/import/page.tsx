"use client";

import { useState } from "react";
import * as XLSX from "xlsx";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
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
      <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">{en.importStudents.title}</h1>
          <p className="mt-1 text-xs text-slate-600">{en.importStudents.instructions}</p>
        </div>

        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={(e) => void handleFileChange(e.target.files?.[0])}
          className="text-sm"
        />

        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}

        {importedCount !== null ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            {en.importStudents.donePrefix} {importedCount}
          </p>
        ) : null}

        {parsed ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 text-sm">
              <p className="font-medium text-emerald-700">
                {en.importStudents.validCount} {parsed.validRows.length}
              </p>
              <p className="font-medium text-red-700">
                {en.importStudents.errorCount} {parsed.errors.length}
              </p>
            </div>

            {parsed.errors.length > 0 ? (
              <div className="max-h-60 overflow-y-auto rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                {parsed.errors.map((err, idx) => (
                  <p key={`${err.rowNumber}-${idx}`}>
                    {en.importStudents.rowLabel} {err.rowNumber} ({err.admission_no || "—"}):{" "}
                    {err.reason}
                  </p>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              disabled={importing || parsed.validRows.length === 0}
              onClick={() => void handleImport()}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {importing ? en.importStudents.importing : en.importStudents.importButton}
            </button>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
