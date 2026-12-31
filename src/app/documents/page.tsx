"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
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
import { getSupabaseClient } from "@/lib/supabase/client";

interface StudentOption {
  id: string;
  admission_no: string;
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
        .select("id, admission_no, first_name, middle_name, last_name, dob, admission_date, phone, address")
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
        .select("classes(name), academic_years(name)")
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
      register_no: st.admission_no,
      dob: st.dob,
      dob_in_words: dobToWords(st.dob),
      admission_date: st.admission_date,
      leaving_date: new Date().toISOString().slice(0, 10),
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
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-lg font-semibold text-slate-900">{en.documents.title}</h1>
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}

        {canDraft ? (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{en.documents.newTitle}</h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="relative">
                <label className="block text-xs font-medium text-slate-700">
                  {en.documents.selectStudent}
                </label>
                <input
                  type="search"
                  placeholder={en.documents.searchStudent}
                  value={studentQuery}
                  onChange={(e) => setStudentQuery(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
                {studentResults.length > 0 ? (
                  <div className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-md border border-slate-200 bg-white shadow-md">
                    {studentResults.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => void selectStudent(st)}
                        className="block w-full px-3 py-2 text-left text-xs hover:bg-slate-100"
                      >
                        {st.admission_no} — {st.first_name} {st.last_name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {en.documents.documentType}
                </label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as DocumentType)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((t) => (
                    <option key={t} value={t}>
                      {DOCUMENT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedStudent ? (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeTemplate.fields.map((f) => (
                    <div key={f.key}>
                      <label className="block text-xs font-medium text-slate-700">
                        {f.label} {f.required ? "*" : ""}
                      </label>
                      <input
                        type="text"
                        value={fieldValues[f.key] ?? ""}
                        onChange={(e) =>
                          setFieldValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                        }
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                      />
                    </div>
                  ))}
                </div>

                {canIssue ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      {en.documents.signatory}
                    </label>
                    <select
                      value={signatoryId}
                      onChange={(e) => setSignatoryId(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm sm:max-w-xs"
                    >
                      {signatories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.designation})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold">{activeTemplate.title}</p>
                  <p className="mt-1">{renderTemplate(activeTemplate.body, fieldValues)}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSaveDraft()}
                    className="rounded-md border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {en.documents.saveDraft}
                  </button>
                  {canIssue ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleIssueNow()}
                      className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {en.documents.issueNow}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">{en.documents.registerTitle}</h2>
          {loading ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.loading}</p>
          ) : register.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-200 text-sm">
              {register.map((doc) => (
                <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-slate-900">
                      {doc.data_snapshot?.student_name ?? "—"} · {DOCUMENT_TYPE_LABELS[doc.type]}
                    </p>
                    <p className="text-xs text-slate-500">
                      {doc.serial_no ? `${en.documents.serialLabel}: ${doc.serial_no}` : en.documents.draftLabel}{" "}
                      · {doc.status.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/document?id=${doc.id}${doc.status === "issued" ? "&reprint=1" : ""}`}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {en.documents.openPrint}
                    </Link>
                    {canIssue && doc.status === "issued" ? (
                      <button
                        type="button"
                        onClick={() => void handleCancel(doc.id)}
                        className="rounded border border-red-300 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50"
                      >
                        {en.documents.cancelDoc}
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-xs text-slate-600">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.previous}
            </button>
            <span>
              {en.common.pageOf} {page + 1} {en.common.of} {totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              {en.common.next}
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
