"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import {
  Button,
  Card,
  EmptyState,
  Input,
  ListRow,
  PageTitle,
  Select,
} from "@/components/ui";
import { en } from "@/i18n/en";
import {
  DEFAULT_TEMPLATES,
  DOCUMENT_TYPE_LABELS,
  dobToWords,
  getMissingRequiredFields,
  renderTemplate,
  type DocumentType,
  type TemplateFieldDef,
} from "@/lib/documents";
import { localDateISO } from "@/lib/dates";
import { getSupabaseClient } from "@/lib/supabase/client";

interface StudentOption {
  id: string;
  admission_no: string;
  gr_no: string;
  mother_name: string;
  previous_school: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  dob: string;
  admission_date: string;
  phone: string;
  address: string;
}

interface SignatoryOption {
  id: string;
  name: string;
  designation: string;
}

interface TemplateOption {
  id: string;
  type: DocumentType;
  title: string;
  body: string;
  fields: TemplateFieldDef[];
}

interface RegisterRow {
  id: string;
  type: DocumentType;
  serial_no: string | null;
  status: "draft" | "issued" | "cancelled";
  issued_at: string | null;
  created_at: string;
  data_snapshot: Record<string, string>;
}

const PAGE_SIZE = 25;

export default function DocumentsPage() {
  const { data } = useAuth();
  const router = useRouter();
  const schoolId = data?.school?.id ?? null;
  const role = data?.profile.role;
  const canDraft = role === "school_admin" || role === "clerk";
  const canIssue = role === "school_admin";

  const [studentQuery, setStudentQuery] = useState("");
  const [studentResults, setStudentResults] = useState<StudentOption[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(null);

  const [docType, setDocType] = useState<DocumentType>("bonafide");
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [signatories, setSignatories] = useState<SignatoryOption[]>([]);
  const [signatoryId, setSignatoryId] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  const [register, setRegister] = useState<RegisterRow[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetaAndRegister = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      const regPromise = supabase
        .from("issued_documents")
        .select("id, type, serial_no, status, issued_at, created_at, data_snapshot", {
          count: "exact",
        })
        .eq("school_id", schoolId)
        .order("created_at", { ascending: false })
        .range(from, to);

      if (canDraft) {
        const [{ data: tData }, { data: sData }, regRes] = await Promise.all([
          supabase
            .from("document_templates")
            .select("id, type, title, body, fields")
            .eq("school_id", schoolId),
          supabase
            .from("signatories")
            .select("id, name, designation")
            .eq("school_id", schoolId)
            .eq("active", true),
          regPromise,
        ]);
        setTemplates((tData ?? []) as TemplateOption[]);
        const sigs = (sData ?? []) as SignatoryOption[];
        setSignatories(sigs);
        if (!signatoryId && sigs[0]) {
          setSignatoryId(sigs[0].id);
        }
        setRegister((regRes.data ?? []) as RegisterRow[]);
        setTotal(regRes.count ?? 0);
      } else {
        const regRes = await regPromise;
        setRegister((regRes.data ?? []) as RegisterRow[]);
        setTotal(regRes.count ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [schoolId, page, canDraft, signatoryId]);

  useEffect(() => {
    void loadMetaAndRegister();
  }, [loadMetaAndRegister]);

  useEffect(() => {
    if (!schoolId || !canDraft || studentQuery.trim().length === 0) {
      setStudentResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const supabase = getSupabaseClient();
      const q = studentQuery.trim();
      const { data: rows } = await supabase
        .from("students")
        .select(
          "id, admission_no, first_name, middle_name, last_name, dob, admission_date, phone, address, gr_no, mother_name, previous_school"
        )
        .eq("school_id", schoolId)
        .or(`admission_no.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`)
        .limit(10);
      setStudentResults((rows ?? []) as StudentOption[]);
    }, 200);
    return () => clearTimeout(timer);
  }, [schoolId, canDraft, studentQuery]);

  async function selectStudent(st: StudentOption) {
    setSelectedStudent(st);
    setStudentResults([]);
    if (!schoolId) return;

    const supabase = getSupabaseClient();
    const [{ data: enr }, { data: guardians }] = await Promise.all([
      supabase
        .from("enrollments")
        .select("classes(name), academic_years!inner(name, is_current)")
        .eq("academic_years.is_current", true)
        .eq("school_id", schoolId)
        .eq("student_id", st.id)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("guardians")
        .select("name")
        .eq("school_id", schoolId)
        .eq("student_id", st.id),
    ]);

    const fullName = [st.first_name, st.middle_name, st.last_name].filter(Boolean).join(" ");
    const className = (enr?.classes as { name?: string } | null)?.name ?? "";
    const yearName = (enr?.academic_years as { name?: string } | null)?.name ?? "";
    const parentsNames = (guardians ?? []).map((g) => g.name).join(" / ");

    setFieldValues({
      student_name: fullName,
      admission_no: st.admission_no,
      register_no: st.gr_no || st.admission_no,
      mother_name: st.mother_name,
      previous_school: st.previous_school,
      dob: st.dob,
      dob_in_words: dobToWords(st.dob),
      admission_date: st.admission_date,
      leaving_date: localDateISO(),
      phone: st.phone,
      address: st.address,
      class: className,
      academic_year: yearName,
      parents_names: parentsNames,
      nationality: "Indian",
      progress: "Good",
      conduct: "Good",
    });
  }

  const activeTemplate =
    templates.find((t) => t.type === docType) ?? {
      id: null,
      ...DEFAULT_TEMPLATES[docType],
    };

  async function createDraft(): Promise<string | null> {
    if (!schoolId || !selectedStudent) return null;
    const supabase = getSupabaseClient();
    const { data: created, error: insErr } = await supabase
      .from("issued_documents")
      .insert({
        school_id: schoolId,
        student_id: selectedStudent.id,
        template_id: activeTemplate.id,
        type: docType,
        status: "draft",
        data_snapshot: {
          ...fieldValues,
          __template_title: activeTemplate.title,
          __template_body: activeTemplate.body,
        },
      })
      .select("id")
      .single();

    if (insErr || !created) {
      setError(insErr?.message ?? en.common.errorGeneric);
      return null;
    }
    return created.id as string;
  }

  async function handleSaveDraft() {
    setError(null);
    setSubmitting(true);
    try {
      const id = await createDraft();
      if (id) {
        await loadMetaAndRegister();
        router.push(`/document?id=${id}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleIssueNow() {
    setError(null);
    const missing = getMissingRequiredFields(activeTemplate.fields, fieldValues);
    if (missing.length > 0) {
      setError(`${en.documents.missingRequiredPrefix} ${missing.join(", ")}`);
      return;
    }
    if (!signatoryId) {
      setError(en.documents.noSignatory);
      return;
    }

    setSubmitting(true);
    try {
      const docId = await createDraft();
      if (!docId) return;

      const supabase = getSupabaseClient();
      const { error: rpcErr } = await supabase.rpc("issue_document", {
        p_document_id: docId,
        p_signatory_id: signatoryId,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      router.push(`/document?id=${docId}`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(docId: string) {
    const reason = window.prompt(en.documents.cancelReasonPrompt);
    if (!reason || reason.trim().length === 0) return;
    const supabase = getSupabaseClient();
    const { error: updErr } = await supabase
      .from("issued_documents")
      .update({
        status: "cancelled",
        cancel_reason: reason.trim(),
        cancelled_by: data?.profile.id ?? null,
        cancelled_at: new Date().toISOString(),
      })
      .eq("id", docId);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    await loadMetaAndRegister();
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell wide>
      <div className="space-y-6">
        <PageTitle
          title={en.documents.title}
          action={
            canIssue ? (
              <Link
                href="/templates"
                className="inline-flex h-10 items-center rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-4 text-[14px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                {en.nav.templates}
              </Link>
            ) : null
          }
        />

        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]"
          >
            {error}
          </p>
        ) : null}

        {canDraft ? (
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.documents.newTitle}</h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="relative">
                <Input
                  label={en.documents.selectStudent}
                  type="search"
                  placeholder={en.documents.searchStudent}
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                />
                {studentResults.length > 0 ? (
                  <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] shadow-lg">
                    {studentResults.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => void selectStudent(st)}
                        className="block w-full px-3 py-2 text-left text-[13px] text-[#0F172A] hover:bg-[#F1F5F9]"
                      >
                        <span className="font-mono text-[#64748B]">{st.admission_no}</span> —{" "}
                        {st.first_name} {st.last_name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <Select
                label={en.documents.documentType}
                value={docType}
                onChange={(e) => setDocType(e.target.value as DocumentType)}
              >
                {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((t) => (
                  <option key={t} value={t}>
                    {DOCUMENT_TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            </div>

            {selectedStudent ? (
              <div className="mt-5 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeTemplate.fields.map((f) => (
                    <Input
                      key={f.key}
                      label={`${f.label}${f.required ? " *" : ""}`}
                      type="text"
                      value={fieldValues[f.key] ?? ""}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                      }
                    />
                  ))}
                </div>

                {canIssue ? (
                  <div className="sm:max-w-xs">
                    <Select
                      label={en.documents.signatory}
                      value={signatoryId}
                      onChange={(e) => setSignatoryId(e.target.value)}
                    >
                      {signatories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.designation})
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}

                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[13px] leading-6 text-[#0F172A]">
                  <p className="font-semibold">{activeTemplate.title}</p>
                  <p className="mt-1 text-[#475569]">
                    {renderTemplate(activeTemplate.body, fieldValues)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => void handleSaveDraft()}
                  >
                    {en.documents.saveDraft}
                  </Button>
                  {canIssue ? (
                    <Button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleIssueNow()}
                    >
                      {en.documents.issueNow}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </Card>
        ) : null}

        <Card>
          <h2 className="pb-2 text-[15px] font-semibold text-[#0F172A]">
            {en.documents.registerTitle}
          </h2>
          {loading ? (
            <TableSkeleton rows={5} />
          ) : register.length === 0 ? (
            <EmptyState title={en.common.empty} />
          ) : (
            <div>
              {register.map((doc) => (
                <ListRow
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[14px] font-medium text-[#0F172A]">
                      {doc.data_snapshot?.student_name ?? "—"} · {DOCUMENT_TYPE_LABELS[doc.type]}
                    </p>
                    <p className="text-[12px] text-[#64748B]">
                      <span className="font-mono">
                        {doc.serial_no
                          ? `${en.documents.serialLabel}: ${doc.serial_no}`
                          : en.documents.draftLabel}
                      </span>{" "}
                      · {doc.status.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/document?id=${doc.id}${doc.status === "issued" ? "&reprint=1" : ""}`}
                      className="inline-flex h-8 items-center rounded-lg border border-[#E2E8F0] px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F8FAFC]"
                    >
                      {en.documents.openPrint}
                    </Link>
                    {canIssue && doc.status === "issued" ? (
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => void handleCancel(doc.id)}
                        className="h-8 px-3 text-[12px]"
                      >
                        {en.documents.cancelDoc}
                      </Button>
                    ) : null}
                  </div>
                </ListRow>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-[13px] text-[#64748B]">
            <Button
              type="button"
              variant="secondary"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              {en.common.previous}
            </Button>
            <span>
              {en.common.pageOf} {page + 1} {en.common.of} {totalPages}
            </span>
            <Button
              type="button"
              variant="secondary"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              {en.common.next}
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
