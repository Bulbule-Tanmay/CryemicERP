"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { CommandMenu } from "@/components/CommandMenu";
import { TableSkeleton } from "@/components/Skeleton";
import { en } from "@/i18n/en";
import { canAccessRoute, getNavItems } from "@/lib/roles";

export function AppShell({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  const { loading, data, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!data) {
      router.replace("/login");
      return;
    }
    if (data.profile.must_change_password && pathname !== "/change-password") {
      router.replace("/change-password");
      return;
    }
    const clerkEnabled = data.school?.clerk_enabled ?? false;
    if (!canAccessRoute(data.profile.role, pathname, clerkEnabled)) {
      router.replace("/dashboard");
    }
  }, [loading, data, pathname, router]);

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-[640px] px-4 py-16">
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const clerkEnabled = data.school?.clerk_enabled ?? false;
  const navItems = getNavItems(data.profile.role, clerkEnabled).filter(
    (i) => i.group !== "account"
  );

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#14213D]">
      <header className="no-print border-b border-[#ECEEF1] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-[960px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="text-[15px] font-semibold tracking-tight text-[#14213D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]"
            >
              {data.school?.name ?? en.appName}
            </Link>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="rounded-[8px] border border-[#ECEEF1] bg-[#FFFFFF] px-3 py-1.5 text-[13px] text-[#666D7A] transition-colors duration-150 hover:border-[#14213D] hover:text-[#14213D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]"
            >
              Search (Ctrl+K)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[13px]">
            <span className="font-semibold text-[#14213D]">{data.profile.full_name}</span>
            <Link
              href="/change-password"
              className="text-[#666D7A] hover:text-[#14213D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]"
            >
              {en.nav.changePassword}
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="text-[#A8202B] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D]"
            >
              {en.common.signOut}
            </button>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="mx-auto flex max-w-[960px] gap-1 overflow-x-auto px-4 pb-2.5 sm:px-6"
        >
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`whitespace-nowrap rounded-[8px] px-3 py-1.5 text-[13px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D] ${
                  active
                    ? "bg-[#EEF0F4] font-semibold text-[#14213D]"
                    : "text-[#666D7A] hover:bg-[#EEF0F4] hover:text-[#14213D]"
                }`}
              >
                {en.nav[item.key]}
              </Link>
            );
          })}
        </nav>
      </header>

      <main
        className={`mx-auto w-full px-4 py-8 sm:px-6 ${
          wide ? "max-w-[960px]" : "max-w-[640px]"
        }`}
      >
        {children}
      </main>

      <CommandMenu open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
