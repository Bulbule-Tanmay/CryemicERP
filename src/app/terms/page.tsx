import { en } from "@/i18n/en";

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-sm leading-6 text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">{en.legal.termsTitle}</h1>
      <p className="mt-4">
        CryemicERP is provided to schools for managing student records, certificates, attendance,
        leave requests, and notices.
      </p>
      <ul className="mt-4 list-disc space-y-2 pl-5">
        <li>Each school is responsible for verifying certificate formats and student data accuracy.</li>
        <li>Schools retain ownership of all uploaded data and may export it at any time.</li>
        <li>Accounts with unpaid or suspended status may be restricted until resolved.</li>
      </ul>
    </main>
  );
}
