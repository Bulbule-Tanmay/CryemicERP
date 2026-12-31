"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TableSkeleton } from "@/components/Skeleton";
import { Button, Card, Input, PageTitle, Textarea } from "@/components/ui";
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
      <div className="space-y-6">
        <PageTitle
          title={en.templates.title}
          action={
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => void initDefaults()}
            >
              {en.templates.initDefaults}
            </Button>
          }
        />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}
        {statusMsg ? (
          <p className="rounded-lg bg-[#EFF6FF] px-3 py-2 text-[13px] font-medium text-[#1D4ED8]">
            {statusMsg}
          </p>
        ) : null}

        <Card>
          {loading ? (
            <TableSkeleton rows={4} />
          ) : (
            <form onSubmit={saveTemplate} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(DOCUMENT_TYPE_LABELS) as DocumentType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSelectedType(type)}
                    className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      selectedType === type
                        ? "bg-[#2563EB] text-white"
                        : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    {DOCUMENT_TYPE_LABELS[type]}
                  </button>
                ))}
              </div>

              <Input
                label={en.templates.templateTitle}
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />

              <Textarea
                label={en.templates.templateBody}
                rows={5}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />

              <Input
                label={en.templates.requiredFields}
                type="text"
                value={requiredKeys}
                onChange={(e) => setRequiredKeys(e.target.value)}
              />

              <Button type="submit" disabled={saving}>
                {saving ? en.common.saving : en.common.save}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
