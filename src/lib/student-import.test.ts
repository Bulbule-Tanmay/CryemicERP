import { describe, expect, it } from "vitest";
import { parseStudentImportRows, type RawImportRow } from "./student-import";

describe("parseStudentImportRows", () => {
  it("parses valid rows and normalizes DD/MM/YYYY dates", () => {
    const res = parseStudentImportRows([
      {
        admission_no: "VM-101",
        first_name: "Aarav",
        last_name: "Patil",
        dob: "15/08/2015",
        admission_date: "2024-06-10",
        class: "Class 5",
        section: "A",
      },
    ]);

    expect(res.errors).toHaveLength(0);
    expect(res.validRows).toHaveLength(1);
    expect(res.validRows[0]?.dob).toBe("2015-08-15");
  });

  it("handles 500-row import, reports bad rows, and prevents duplicates", () => {
    const rows: RawImportRow[] = [];
    for (let i = 1; i <= 495; i++) {
      rows.push({
        admission_no: `ADM-${i}`,
        first_name: `Student${i}`,
        dob: "2015-05-01",
        admission_date: "2024-06-01",
        class: "Class 5",
      });
    }
    // 5 bad/duplicate rows to make 500 total
    rows.push({ admission_no: "", first_name: "NoAdm", dob: "2015-05-01", admission_date: "2024-06-01" });
    rows.push({ admission_no: "ADM-501", first_name: "", dob: "2015-05-01", admission_date: "2024-06-01" });
    rows.push({ admission_no: "ADM-502", first_name: "BadDob", dob: "not-a-date", admission_date: "2024-06-01" });
    rows.push({ admission_no: "ADM-1", first_name: "DupInFile", dob: "2015-05-01", admission_date: "2024-06-01" });
    rows.push({ admission_no: "EXISTING-1", first_name: "DupInDb", dob: "2015-05-01", admission_date: "2024-06-01" });

    const res = parseStudentImportRows(rows, new Set(["existing-1"]));
    expect(res.validRows).toHaveLength(495);
    expect(res.errors).toHaveLength(5);
    expect(res.errors.map((e) => e.rowNumber)).toEqual([497, 498, 499, 500, 501]);
  });
});
