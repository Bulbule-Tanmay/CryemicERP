"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import {
  DEFAULT_TEMPLATES,
  DOCUMENT_TYPE_LABELS,
  type DocumentType,
  type TemplateFieldDef,
} from "@/lib/documents";
import { getSupabaseClient } from "@/lib/supabase/client";

interface TemplateRow {
  id: string;
  type: DocumentType;
  title: string;
  body: string;
  fields: TemplateFieldDef[];
  version: number;
}

export default function TemplatesPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;

  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [selectedType, setSelectedType] = useState<DocumentType>("bonafide");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [requiredKeys, setRequiredKeys] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { data: rows, error: qErr } = await supabase
        .from("document_templates")
        .select("id, type, title, body, fields, version")
        .eq("school_id", schoolId);
      if (qErr) {
        setError(qErr.message);
        return;
      }
      setTemplates((rows ?? []) as TemplateRow[]);
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    void loadTemplates();
  }, [loadTemplates]);

  useEffect(() => {
    const existing = templates.find((t) => t.type === selectedType);
    const fallback = DEFAULT_TEMPLATES[selectedType];
    const source = existing ?? fallback;
    setTitle(source.title);
    setBody(source.body);
    setRequiredKeys(
      source.fields
        .filter((f) => f.required)
        .map((f) => f.key)
        .join(", ")
    );
  }, [selectedType, templates]);

  async function initDefaults() {
    if (!schoolId) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const supabase = getSupabaseClient();
      const rows = (Object.keys(DEFAULT_TEMPLATES) as DocumentType[]).map((type) => ({
        school_id: schoolId,
        type,
        title: DEFAULT_TEMPLATES[type].title,
        body: DEFAULT_TEMPLATES[type].body,
        fields: DEFAULT_TEMPLATES[type].fields,
      }));
      const { error: upErr } = await supabase
        .from("document_templates")
        .upsert(rows, { onConflict: "school_id,type" });
      if (upErr) {
        setError(upErr.message);
        return;
      }
      await loadTemplates();
      setStatusMsg(en.common.saved);
    } finally {
      setSaving(false);
    }
  }

  async function saveTemplate(e: FormEvent) {
    e.preventDefault();
    if (!schoolId) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const reqSet = new Set(
        requiredKeys
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
      const baseFields = DEFAULT_TEMPLATES[selectedType].fields;
      const updatedFields: TemplateFieldDef[] = baseFields.map((f) => ({
        ...f,
        required: reqSet.has(f.key),
      }));

      const existing = templates.find((t) => t.type === selectedType);
      const supabase = getSupabaseClient();
      const { error: upErr } = await supabase.from("document_templates").upsert(
        {
          school_id: schoolId,
          type: selectedType,
          title: title.trim(),
          body: body.trim(),
          fields: updatedFields,
          version: (existing?.version ?? 0) + 1,
        },
        { onConflict: "school_id,type" }
      );
      if (upErr) {
        setError(upErr.message);
        return;
      }
      await loadTemplates();
      setStatusMsg(en.common.saved);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-semibold text-slate-900">{en.templates.title}</h1>
          <button
            type="button"
            disabled={saving}
            onClick={() => void initDefaults()}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {en.templates.initDefaults}
          </button>
        </div>

        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}
        {statusMsg ? (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-700">{statusMsg}</p>
        ) : null}

        {loading ? (
          <p className="text-sm text-slate-500">{en.common.loading}</p>
        ) : (
          <form onSubmit={saveTemplate} className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    selectedType === type
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 text-slate-700"
                  }`}
                >
                  {DOCUMENT_TYPE_LABELS[type]}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {en.templates.templateTitle}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {en.templates.templateBody}
              </label>
              <textarea
                rows={5}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                {en.templates.requiredFields}
              </label>
              <input
                type="text"
                value={requiredKeys}
                onChange={(e) => setRequiredKeys(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {saving ? en.common.saving : en.common.save}
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
