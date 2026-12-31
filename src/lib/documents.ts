export type DocumentType =
  | "bonafide"
  | "leaving_certificate"
  | "character_certificate"
  | "id_card";

export interface TemplateFieldDef {
  key: string;
  label: string;
  required: boolean;
}

export interface DefaultTemplateSpec {
  type: DocumentType;
  title: string;
  body: string;
  fields: TemplateFieldDef[];
}

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  bonafide: "Bonafide Certificate",
  leaving_certificate: "Transfer / Leaving Certificate",
  character_certificate: "Character Certificate",
  id_card: "Student ID Card",
};

export const DEFAULT_TEMPLATES: Record<DocumentType, DefaultTemplateSpec> = {
  bonafide: {
    type: "bonafide",
    title: "BONAFIDE CERTIFICATE",
    body: "This is to certify that {student_name} (Admission No: {admission_no}) is a bonafide student of this school studying in {class} during the academic year {academic_year}. According to our school General Register, their date of birth is {dob} ({dob_in_words}).",
    fields: [
      { key: "student_name", label: "Student Name", required: true },
      { key: "admission_no", label: "General Register / Admission No", required: true },
      { key: "class", label: "Class", required: true },
      { key: "academic_year", label: "Academic Year", required: true },
      { key: "dob", label: "Date of Birth", required: true },
      { key: "dob_in_words", label: "Date of Birth (in words)", required: true },
      { key: "purpose", label: "Purpose", required: false },
    ],
  },
  leaving_certificate: {
    type: "leaving_certificate",
    title: "SCHOOL LEAVING CERTIFICATE",
    body: "Certified that {student_name}, child of {parents_names}, Nationality: {nationality}, Mother Tongue: {mother_tongue}, Place of Birth: {place_of_birth}, Date of Birth: {dob} ({dob_in_words}), was admitted to this school on {admission_date} (General Register No: {register_no}) from {previous_school} and left on {leaving_date} while studying in {class}. Progress: {progress}. Conduct: {conduct}. Reason for leaving: {reason}. Remarks: {remarks}.",
    fields: [
      { key: "register_no", label: "General Register Number", required: true },
      { key: "student_name", label: "Student Name", required: true },
      { key: "parents_names", label: "Parents' Names", required: true },
      { key: "nationality", label: "Nationality", required: true },
      { key: "mother_tongue", label: "Mother Tongue", required: true },
      { key: "place_of_birth", label: "Place of Birth", required: true },
      { key: "dob", label: "Date of Birth", required: true },
      { key: "dob_in_words", label: "Date of Birth (in words)", required: true },
      { key: "previous_school", label: "Previous School", required: true },
      { key: "admission_date", label: "Admission Date", required: true },
      { key: "leaving_date", label: "Leaving Date", required: true },
      { key: "class", label: "Class", required: true },
      { key: "progress", label: "Progress", required: true },
      { key: "conduct", label: "Conduct", required: true },
      { key: "reason", label: "Reason for Leaving", required: true },
      { key: "remarks", label: "Remarks", required: false },
    ],
  },
  character_certificate: {
    type: "character_certificate",
    title: "CHARACTER CERTIFICATE",
    body: "This is to certify that {student_name} (Admission No: {admission_no}), child of {parents_names}, has been a student of this school in {class} from {admission_date} to {leaving_date}. During this period, their character and conduct have been {conduct}.",
    fields: [
      { key: "student_name", label: "Student Name", required: true },
      { key: "admission_no", label: "Admission No", required: true },
      { key: "parents_names", label: "Parents' Names", required: true },
      { key: "class", label: "Class", required: true },
      { key: "admission_date", label: "Admission Date", required: true },
      { key: "leaving_date", label: "Leaving Date", required: false },
      { key: "conduct", label: "Conduct", required: true },
    ],
  },
  id_card: {
    type: "id_card",
    title: "STUDENT IDENTITY CARD",
    body: "{student_name} | Class: {class} | Adm No: {admission_no} | DOB: {dob} | Phone: {phone}",
    fields: [
      { key: "student_name", label: "Student Name", required: true },
      { key: "admission_no", label: "Admission No", required: true },
      { key: "class", label: "Class", required: true },
      { key: "dob", label: "Date of Birth", required: true },
      { key: "phone", label: "Emergency Phone", required: true },
      { key: "address", label: "Address", required: false },
    ],
  },
};

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const ORDINALS = [
  "",
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
  "Ninth",
  "Tenth",
  "Eleventh",
  "Twelfth",
  "Thirteenth",
  "Fourteenth",
  "Fifteenth",
  "Sixteenth",
  "Seventeenth",
  "Eighteenth",
  "Nineteenth",
  "Twentieth",
  "Twenty-First",
  "Twenty-Second",
  "Twenty-Third",
  "Twenty-Fourth",
  "Twenty-Fifth",
  "Twenty-Sixth",
  "Twenty-Seventh",
  "Twenty-Eighth",
  "Twenty-Ninth",
  "Thirtieth",
  "Thirty-First",
];

function twoDigitWords(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  const t = TENS[Math.floor(n / 10)] ?? "";
  const o = ONES[n % 10] ?? "";
  return o ? `${t}-${o}` : t;
}

function yearToWords(year: number): string {
  if (year >= 2000 && year < 2100) {
    const rem = year - 2000;
    return rem === 0 ? "Two Thousand" : `Two Thousand ${twoDigitWords(rem)}`;
  }
  if (year >= 1900 && year < 2000) {
    const rem = year - 1900;
    return rem === 0 ? "Nineteen Hundred" : `Nineteen ${twoDigitWords(rem)}`;
  }
  return String(year);
}

/**
 * Converts an ISO date (YYYY-MM-DD) into English words for Indian school certificates.
 */
export function dobToWords(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return "";
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const dayWord = ORDINALS[day];
  const monthWord = MONTHS[month - 1];
  if (!dayWord || !monthWord) return "";
  return `${dayWord} ${monthWord} ${yearToWords(year)}`;
}

/**
 * Replaces `{placeholder}` tokens in a template body with snapshot values.
 */
export function renderTemplate(body: string, data: Record<string, string>): string {
  return body.replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key: string) => {
    const val = data[key];
    return val !== undefined && val.trim().length > 0 ? val.trim() : `[${key}]`;
  });
}

/**
 * Returns required field keys whose values are missing or blank.
 */
export function getMissingRequiredFields(
  fields: TemplateFieldDef[],
  data: Record<string, string>
): string[] {
  return fields
    .filter((f) => f.required && (!data[f.key] || data[f.key]!.trim().length === 0))
    .map((f) => f.key);
}
