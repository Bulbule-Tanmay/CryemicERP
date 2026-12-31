import { en } from "@/i18n/en";

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12 text-sm leading-6 text-slate-700">
      <h1 className="text-2xl font-bold text-slate-900">{en.legal.privacyTitle}</h1>
      <p className="mt-4">
        CryemicERP processes school, staff, student, guardian, attendance, and certificate records
        strictly on behalf of each subscribing school.
      </p>
      <ul className="mt-4 list-disc space-y-2 pl-5">
        <li>No advertisements, behavioral tracking, or third-party data resale.</li>
        <li>Aadhaar numbers are never collected or stored.</li>
        <li>All school data is isolated via PostgreSQL Row Level Security and private storage.</li>
        <li>Parental consent records are maintained by each school (DPDP compliance readiness).</li>
      </ul>
    </main>
  );
}
