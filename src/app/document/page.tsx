"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import { Button, EmptyState } from "@/components/ui";
import { en } from "@/i18n/en";
import {
  DEFAULT_TEMPLATES,
  renderTemplate,
  type DocumentType,
} from "@/lib/documents";
import { getSupabaseClient } from "@/lib/supabase/client";

interface IssuedDocumentDetail {
  id: string;
  type: DocumentType;
  serial_no: string | null;
  status: "draft" | "issued" | "cancelled";
  data_snapshot: Record<string, string>;
  signatory_snapshot: {
    name?: string;
    designation?: string;
    signature_path?: string | null;
  };
  issued_at: string | null;
  cancel_reason: string | null;
}

function DocumentPrintInner() {
  const searchParams = useSearchParams();
  const docId = searchParams.get("id");
  const isReprint = searchParams.get("reprint") === "1";
  const { data } = useAuth();
  const school = data?.school;

  const [doc, setDoc] = useState<IssuedDocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const signaturePath = doc?.signatory_snapshot?.signature_path;

  useEffect(() => {
    setSignatureUrl(null);
    if (!signaturePath) return;
    void getSupabaseClient()
      .storage.from("school-files")
      .createSignedUrl(signaturePath, 3600)
      .then(({ data: signed }) => setSignatureUrl(signed?.signedUrl ?? null));
  }, [signaturePath]);

  const loadDoc = useCallback(async () => {
    if (!docId || !school) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { data: row, error: qErr } = await supabase
        .from("issued_documents")
        .select(
          "id, type, serial_no, status, data_snapshot, signatory_snapshot, issued_at, cancel_reason"
        )
        .eq("id", docId)
        .eq("school_id", school.id)
        .maybeSingle<IssuedDocumentDetail>();
      if (qErr) {
        setError(qErr.message);
        return;
      }
      setDoc(row ?? null);
    } finally {
      setLoading(false);
    }
  }, [docId, school]);

  useEffect(() => {
    void loadDoc();
  }, [loadDoc]);

  if (!docId) return <EmptyState title={en.documents.missingId} />;
  if (loading) return <TableSkeleton rows={5} />;
  if (error) {
    return (
      <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
        {error}
      </p>
    );
  }
  if (!doc || !school) return <EmptyState title={en.documents.notFound} />;

  const title = doc.data_snapshot.__template_title || DEFAULT_TEMPLATES[doc.type].title;
  const bodyTemplate = doc.data_snapshot.__template_body || DEFAULT_TEMPLATES[doc.type].body;
  const renderedBody = renderTemplate(bodyTemplate, doc.data_snapshot);
  const watermark =
    doc.status === "cancelled"
      ? en.documents.cancelledWatermark
      : doc.status === "issued" && isReprint
        ? en.documents.reprintWatermark
        : null;

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between">
        <span className="text-[13px] text-[#64748B]">
          {doc.type === "id_card" ? en.documents.idCardHint : ""}
        </span>
        <Button type="button" onClick={() => window.print()}>
          {en.documents.printButton}
        </Button>
      </div>

      {doc.type === "id_card" ? (
        <div className="print-id-card relative overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 shadow-xs">
          {watermark ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-2xl font-bold tracking-widest text-red-500/25">
              {watermark}
            </div>
          ) : null}
          <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-1.5">
            {data.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.logoUrl} alt={school.name} className="h-6 w-6 object-contain" />
            ) : null}
            <div>
              <p className="text-[10px] font-bold uppercase text-[#0F172A]">{school.name}</p>
              <p className="text-[8px] text-[#64748B]">{school.phone}</p>
            </div>
          </div>
          <div className="mt-2 space-y-0.5 text-[10px] text-[#0F172A]">
            <p className="font-semibold">{doc.data_snapshot.student_name}</p>
            <p>Class: {doc.data_snapshot.class}</p>
            <p>Adm No: {doc.data_snapshot.admission_no}</p>
            <p>DOB: {doc.data_snapshot.dob}</p>
            <p>Phone: {doc.data_snapshot.phone}</p>
          </div>
          <div className="mt-2 flex items-end justify-between text-[8px] text-[#64748B]">
            <span>{doc.serial_no ?? en.documents.draftLabel}</span>
            <span>{doc.signatory_snapshot?.designation ?? ""}</span>
          </div>
        </div>
      ) : (
        <article className="print-a4 relative rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-8 shadow-xs">
          {watermark ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-6xl font-bold tracking-widest text-red-500/20">
              {watermark}
            </div>
          ) : null}

          <header className="flex items-center gap-4 border-b border-[#E2E8F0] pb-4">
            {data.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.logoUrl} alt={school.name} className="h-14 w-14 object-contain" />
            ) : null}
            <div>
              <h1 className="text-xl font-bold uppercase text-[#0F172A]">{school.name}</h1>
              <p className="text-xs text-[#64748B]">{school.address}</p>
              <p className="text-xs text-[#64748B]">
                {school.phone} {school.email ? `· ${school.email}` : ""}
              </p>
            </div>
          </header>

          <div className="mt-4 flex justify-between text-xs text-[#64748B]">
            <span>
              {en.documents.serialLabel}:{" "}
              <strong className="text-[#0F172A]">
                {doc.serial_no ?? en.documents.draftLabel}
              </strong>
            </span>
            <span>
              Date:{" "}
              {doc.issued_at
                ? doc.issued_at.slice(0, 10)
                : new Date().toISOString().slice(0, 10)}
            </span>
          </div>

          <h2 className="mt-6 text-center text-lg font-bold tracking-wide underline">{title}</h2>

          <p className="mt-6 whitespace-pre-line text-sm leading-7 text-[#0F172A]">{renderedBody}</p>

          {doc.status === "cancelled" && doc.cancel_reason ? (
            <p className="mt-6 rounded bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C]">
              {en.documents.cancelledLabel}: {doc.cancel_reason}
            </p>
          ) : null}

          <footer className="mt-16 flex justify-end">
            <div className="text-right text-xs text-[#0F172A]">
              {signatureUrl && doc.status === "issued" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signatureUrl} alt="" className="ml-auto h-12 max-w-40 object-contain" />
              ) : null}
              <p className="font-semibold">{doc.signatory_snapshot?.name ?? ""}</p>
              <p className="text-[#64748B]">{doc.signatory_snapshot?.designation ?? ""}</p>
            </div>
          </footer>
        </article>
      )}
    </div>
  );
}

export default function DocumentPrintPage() {
  return (
    <AppShell>
      <Suspense fallback={<TableSkeleton rows={5} />}>
        <DocumentPrintInner />
      </Suspense>
    </AppShell>
  );
}
