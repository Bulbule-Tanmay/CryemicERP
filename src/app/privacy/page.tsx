import Link from "next/link";
import { Card } from "@/components/ui";
import { en } from "@/i18n/en";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-12 text-[#0F172A]">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/login" className="text-[14px] font-semibold text-[#0F172A]">
            {en.appName}
          </Link>
          <Link href="/login" className="text-[13px] font-medium text-[#2563EB] hover:underline">
            {en.login.submit}
          </Link>
        </div>
        <Card>
          <h1 className="text-2xl font-semibold text-[#0F172A]">{en.legal.privacyTitle}</h1>
          <p className="mt-4 text-[14px] leading-6 text-[#475569]">
            CryemicERP processes school, staff, student, guardian, attendance, and certificate
            records strictly on behalf of each subscribing school.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[14px] leading-6 text-[#475569]">
            <li>No advertisements, behavioral tracking, or third-party data resale.</li>
            <li>Aadhaar numbers are never collected or stored.</li>
            <li>All school data is isolated via PostgreSQL Row Level Security and private storage.</li>
            <li>Parental consent records are maintained by each school (DPDP compliance readiness).</li>
          </ul>
        </Card>
      </div>
    </main>
  );
}
