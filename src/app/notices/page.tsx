"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  Textarea,
} from "@/components/ui";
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
        <PageTitle title={en.notices.title} />

        {error ? (
          <p className="rounded-lg bg-[#FEF2F2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
            {error}
          </p>
        ) : null}

        {canPost ? (
          <Card>
            <h2 className="text-[15px] font-semibold text-[#0F172A]">{en.notices.postTitle}</h2>
            <form onSubmit={publishNotice} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label={en.notices.noticeTitle}
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <Select
                  label={en.attendance.classLabel}
                  value={classId}
                  required={role === "teacher"}
                  onChange={(e) => setClassId(e.target.value)}
                >
                  {role === "school_admin" ? (
                    <option value="">{en.notices.allSchool}</option>
                  ) : null}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Textarea
                label={en.notices.noticeBody}
                required
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              <Button type="submit" disabled={posting}>
                {posting ? en.common.saving : en.notices.postButton}
              </Button>
            </form>
          </Card>
        ) : null}

        <Card>
          {loading ? (
            <TableSkeleton rows={5} />
          ) : notices.length === 0 ? (
            <EmptyState title={en.common.empty} />
          ) : (
            <div>
              {notices.map((n) => (
                <ListRow key={n.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-[#0F172A]">{n.title}</h3>
                    <span className="text-[12px] text-[#64748B]">
                      {n.classes?.name ?? en.notices.allSchool} · {n.created_at.slice(0, 10)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[14px] text-[#475569]">{n.body}</p>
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
