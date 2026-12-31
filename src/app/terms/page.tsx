import Link from "next/link";
import { Card } from "@/components/ui";
import { en } from "@/i18n/en";

export default function TermsPage() {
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
          <h1 className="text-2xl font-semibold text-[#0F172A]">{en.legal.termsTitle}</h1>
          <p className="mt-4 text-[14px] leading-6 text-[#475569]">
            CryemicERP is provided to schools for managing student records, certificates,
            attendance, leave requests, and notices.
          </p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-[14px] leading-6 text-[#475569]">
            <li>Each school is responsible for verifying certificate formats and student data accuracy.</li>
            <li>Schools retain ownership of all uploaded data and may export it at any time.</li>
            <li>Accounts with unpaid or suspended status may be restricted until resolved.</li>
          </ul>
        </Card>
      </div>
    </main>
  );
}
