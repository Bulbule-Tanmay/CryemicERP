"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { en } from "@/i18n/en";
import { getNavItems } from "@/lib/roles";
import { getSupabaseClient } from "@/lib/supabase/client";

interface CommandOption {
  id: string;
  label: string;
  hint?: string;
  href: string;
}

export function CommandMenu({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { data } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [studentHits, setStudentHits] = useState<CommandOption[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const role = data?.profile.role;
  const schoolId = data?.school?.id ?? null;
  const clerkEnabled = data?.school?.clerk_enabled ?? false;
  const canSearchStudents =
    role === "school_admin" || role === "clerk" || role === "teacher";

  useEffect(() => {
    if (!open) {
      setQuery("");
      setStudentHits([]);
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !schoolId || !canSearchStudents || query.trim().length < 2) {
      setStudentHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      const supabase = getSupabaseClient();
      const q = query.trim();
      const { data: rows } = await supabase
        .from("students")
        .select("id, admission_no, first_name, last_name")
        .eq("school_id", schoolId)
        .or(`admission_no.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`)
        .limit(6);

      setStudentHits(
        (rows ?? []).map((st) => ({
          id: `st-${st.id}`,
          label: `${st.first_name} ${st.last_name}`.trim(),
          hint: st.admission_no,
          href: `/student?id=${st.id}`,
        }))
      );
    }, 180);

    return () => clearTimeout(timer);
  }, [open, schoolId, canSearchStudents, query]);

  if (!open || !role) return null;

  const navOptions: CommandOption[] = getNavItems(role, clerkEnabled)
    .map((item) => ({
      id: `nav-${item.key}`,
      label: en.nav[item.key],
      hint: en.commandMenu.goTo,
      href: item.href,
    }))
    .filter((o) =>
      query.trim() ? o.label.toLowerCase().includes(query.trim().toLowerCase()) : true
    );

  const options = [...studentHits, ...navOptions];

  function selectOption(opt: CommandOption | undefined) {
    if (!opt) return;
    onClose();
    router.push(opt.href);
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-20 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={en.commandMenu.title}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-[var(--border-subtle)] px-4 py-3">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => Math.min(options.length - 1, i + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              }
              if (e.key === "Enter") {
                e.preventDefault();
                selectOption(options[activeIndex]);
              }
            }}
            placeholder={en.commandMenu.placeholder}
            className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <div className="max-h-72 overflow-y-auto p-2">
          {options.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
              {en.common.empty}
            </p>
          ) : (
            options.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectOption(opt)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
                  idx === activeIndex
                    ? "bg-[var(--bg-muted)] text-[var(--text-primary)]"
                    : "text-[var(--text-primary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                <span className="font-medium">{opt.label}</span>
                {opt.hint ? (
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                    {opt.hint}
                  </span>
                ) : null}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
