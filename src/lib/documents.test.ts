import { describe, expect, it } from "vitest";
import {
  DEFAULT_TEMPLATES,
  dobToWords,
  getMissingRequiredFields,
  renderTemplate,
} from "./documents";

describe("document template helpers", () => {
  it("converts ISO date of birth to words", () => {
    expect(dobToWords("2015-08-15")).toBe("Fifteenth August Two Thousand Fifteen");
    expect(dobToWords("1999-01-01")).toBe("First January Nineteen Ninety-Nine");
    expect(dobToWords("invalid")).toBe("");
  });

  it("renders placeholders and blocks issue when required fields are empty", () => {
    const spec = DEFAULT_TEMPLATES.bonafide;
    const partial = {
      student_name: "Aarav Patil",
      admission_no: "VM-001",
      class: "",
      academic_year: "2026-27",
      dob: "2015-08-15",
      dob_in_words: dobToWords("2015-08-15"),
    };

    expect(getMissingRequiredFields(spec.fields, partial)).toEqual(["class"]);

    const rendered = renderTemplate(spec.body, { ...partial, class: "Class 5" });
    expect(rendered).toContain("Aarav Patil");
    expect(rendered).toContain("Class 5");
    expect(rendered).toContain("Fifteenth August Two Thousand Fifteen");
  });
});
