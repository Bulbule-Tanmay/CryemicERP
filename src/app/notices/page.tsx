"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import { getSupabaseClient } from "@/lib/supabase/client";

interface NoticeRow {
  id: string;
  title: string;
  body: string;
  created_at: string;
  classes: { name: string } | null;
}

interface ClassOption {
  id: string;
  name: string;
}

const PAGE_SIZE = 25;

export default function NoticesPage() {
  const { data } = useAuth();
  const schoolId = data?.school?.id ?? null;
  const profileId = data?.profile.id ?? null;
  const role = data?.profile.role;
  const canPost = role === "school_admin" || role === "teacher";

  const [notices, setNotices] = useState<NoticeRow[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [classId, setClassId] = useState("");
  const [posting, setPosting] = useState(false);

  const loadData = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const from = page * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;
      const [{ data: nData, count, error: nErr }, { data: cData }] = await Promise.all([
        supabase
          .from("notices")
          .select("id, title, body, created_at, classes(name)", { count: "exact" })
          .eq("school_id", schoolId)
          .order("created_at", { ascending: false })
          .range(from, to),
        supabase.from("classes").select("id, name").eq("school_id", schoolId).order("sort_order"),
      ]);
      if (nErr) {
        setError(nErr.message);
        return;
      }
      setNotices((nData ?? []) as unknown as NoticeRow[]);
      setTotal(count ?? 0);
      const cls = (cData ?? []) as ClassOption[];
      setClasses(cls);
      if (role === "teacher" && !classId && cls[0]) {
        setClassId(cls[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [schoolId, page, role, classId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function publishNotice(e: FormEvent) {
    e.preventDefault();
    if (!schoolId || !profileId || !canPost) return;
    setPosting(true);
    setError(null);
    try {
      const supabase = getSupabaseClient();
      const { error: insErr } = await supabase.from("notices").insert({
        school_id: schoolId,
        class_id: classId || null,
        title: title.trim(),
        body: body.trim(),
        published_by: profileId,
      });
      if (insErr) {
        setError(insErr.message);
        return;
      }
      setTitle("");
      setBody("");
      await loadData();
    } finally {
      setPosting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <AppShell>
      <div className="space-y-6">
        <h1 className="text-lg font-semibold text-slate-900">{en.notices.title}</h1>
        {error ? (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
        ) : null}

        {canPost ? (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">{en.notices.postTitle}</h2>
            <form onSubmit={publishNotice} className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder={en.notices.noticeTitle}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
                <select
                  value={classId}
                  required={role === "teacher"}
                  onChange={(e) => setClassId(e.target.value)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {role === "school_admin" ? (
                    <option value="">{en.notices.allSchool}</option>
                  ) : null}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={3}
                placeholder={en.notices.noticeBody}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                disabled={posting}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
              >
                {posting ? en.common.saving : en.notices.postButton}
              </button>
            </form>
          </section>
        ) : null}

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {loading ? (
            <p className="text-sm text-slate-500">{en.common.loading}</p>
          ) : notices.length === 0 ? (
            <p className="text-sm text-slate-500">{en.common.empty}</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {notices.map((n) => (
                <article key={n.id} className="py-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{n.title}</h3>
                    <span className="text-xs text-slate-500">
                      {n.classes?.name ?? en.notices.allSchool} · {n.created_at.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{n.body}</p>
                </article>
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
