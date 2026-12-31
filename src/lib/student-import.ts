export interface RawImportRow {
  [key: string]: unknown;
}

export interface ParsedStudentRow {
  rowNumber: number;
  admission_no: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  gender: string;
  dob: string;
  address: string;
  phone: string;
  admission_date: string;
  gr_no: string;
  mother_name: string;
  category: string;
  previous_school: string;
  pen: string;
  apaar_id: string;
  class_name: string;
  section_name: string;
  roll_no: string;
  guardian_name: string;
  guardian_relation: string;
  guardian_phone: string;
}

export interface ImportRowError {
  rowNumber: number;
  admission_no: string;
  reason: string;
}

export interface ImportParseResult {
  validRows: ParsedStudentRow[];
  errors: ImportRowError[];
}

function normalizeHeader(key: string): string {
  return key.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function strVal(row: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null) {
      const s = String(v).trim();
      if (s.length > 0) return s;
    }
  }
  return "";
}

function normalizeDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    // Excel serial date (days since 1899-12-30)
    const epoch = Date.UTC(1899, 11, 30);
    const d = new Date(epoch + Math.round(value) * 86400000);
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  const s = String(value ?? "").trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : s;
  }
  // Support DD/MM/YYYY or DD-MM-YYYY common in Indian schools
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmy) {
    const day = dmy[1]!.padStart(2, "0");
    const month = dmy[2]!.padStart(2, "0");
    const year = dmy[3]!;
    const iso = `${year}-${month}-${day}`;
    const d = new Date(`${iso}T00:00:00Z`);
    return Number.isNaN(d.getTime()) ? null : iso;
  }
  return null;
}

/**
 * Validates and normalizes spreadsheet rows for bulk student import.
 * Rejects missing required fields, invalid dates, and duplicate admission_no values.
 */
export function parseStudentImportRows(
  rawRows: RawImportRow[],
  existingAdmissionNos: Set<string> = new Set()
): ImportParseResult {
  const validRows: ParsedStudentRow[] = [];
  const errors: ImportRowError[] = [];
  const seenInFile = new Set<string>();

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // 1-indexed header + row
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[normalizeHeader(k)] = v;
    }

    const admission_no = strVal(normalized, "admission_no", "gr_no", "register_no");
    const first_name = strVal(normalized, "first_name", "student_name", "name");
    const dob = normalizeDate(normalized["dob"] ?? normalized["date_of_birth"]);
    const admission_date = normalizeDate(normalized["admission_date"]);
    const class_name = strVal(normalized, "class", "class_name");

    if (!admission_no) {
      errors.push({ rowNumber, admission_no: "", reason: "Missing admission_no" });
      return;
    }
    if (!first_name) {
      errors.push({ rowNumber, admission_no, reason: "Missing first_name" });
      return;
    }
    if (!dob) {
      errors.push({ rowNumber, admission_no, reason: "Invalid or missing dob" });
      return;
    }
    if (!admission_date) {
      errors.push({ rowNumber, admission_no, reason: "Invalid or missing admission_date" });
      return;
    }

    const key = admission_no.toLowerCase();
    if (existingAdmissionNos.has(key)) {
      errors.push({ rowNumber, admission_no, reason: "Duplicate: already exists in school" });
      return;
    }
    if (seenInFile.has(key)) {
      errors.push({ rowNumber, admission_no, reason: "Duplicate admission_no in file" });
      return;
    }
    seenInFile.add(key);

    validRows.push({
      rowNumber,
      admission_no,
      first_name,
      middle_name: strVal(normalized, "middle_name"),
      last_name: strVal(normalized, "last_name", "surname"),
      gender: strVal(normalized, "gender"),
      dob,
      address: strVal(normalized, "address"),
      phone: strVal(normalized, "phone", "mobile"),
      admission_date,
      gr_no: strVal(normalized, "gr_no", "register_no", "general_register_no"),
      mother_name: strVal(normalized, "mother_name"),
      category: strVal(normalized, "category"),
      previous_school: strVal(normalized, "previous_school"),
      pen: strVal(normalized, "pen"),
      apaar_id: strVal(normalized, "apaar_id", "apaar"),
      class_name,
      section_name: strVal(normalized, "section", "section_name"),
      roll_no: strVal(normalized, "roll_no", "roll"),
      guardian_name: strVal(normalized, "guardian_name", "parent_name", "father_name"),
      guardian_relation: strVal(normalized, "guardian_relation", "relation") || "Parent",
      guardian_phone: strVal(normalized, "guardian_phone", "parent_phone"),
    });
  });

  return { validRows, errors };
}
