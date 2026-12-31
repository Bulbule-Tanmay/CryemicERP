"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/components/AuthProvider";
import { CommandMenu } from "@/components/CommandMenu";
import { NavIcon } from "@/components/Icons";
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
  const [mobileOpen, setMobileOpen] = useState(false);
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
    setMobileOpen(false);
  }, [pathname]);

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
      <div className="mx-auto max-w-3xl px-4 py-16">
        <TableSkeleton rows={6} />
      </div>
    );
  }

  const clerkEnabled = data.school?.clerk_enabled ?? false;
  const allItems = getNavItems(data.profile.role, clerkEnabled);
  const workspaceItems = allItems.filter((i) => i.group === "workspace");
  const adminItems = allItems.filter((i) => i.group === "admin");

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link href="/dashboard" className="flex items-center gap-3 px-2">
          {data.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.logoUrl}
              alt={data.school?.name ?? en.appName}
              className="h-8 w-8 rounded-lg border border-[#E2E8F0] object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-xs font-semibold text-white">
              {(data.school?.name ?? en.appName).slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-[#0F172A]">
              {data.school?.name ?? en.appName}
            </p>
            <p className="truncate text-[12px] text-[#64748B]">
              {en.roles[data.profile.role]}
            </p>
          </div>
        </Link>

        <nav className="space-y-5" aria-label="Main navigation">
          <div>
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              {en.shell.workspaceGroup}
            </p>
            <div className="mt-1.5 space-y-0.5">
              {workspaceItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                      active
                        ? "bg-[#EFF6FF] text-[#2563EB]"
                        : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                    }`}
                  >
                    <NavIcon name={item.key} />
                    <span>{en.nav[item.key]}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {adminItems.length > 0 ? (
            <div>
              <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                {en.shell.adminGroup}
              </p>
              <div className="mt-1.5 space-y-0.5">
                {adminItems.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                        active
                          ? "bg-[#EFF6FF] text-[#2563EB]"
                          : "text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
                      }`}
                    >
                      <NavIcon name={item.key} />
                      <span>{en.nav[item.key]}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[#E2E8F0] pt-4">
        <div className="px-2">
          <p className="truncate text-[13px] font-semibold text-[#0F172A]">
            {data.profile.full_name}
          </p>
          <p className="truncate text-[12px] text-[#64748B]">@{data.profile.username}</p>
        </div>
        <div className="flex items-center gap-1 px-1">
          <Link
            href="/change-password"
            className="flex flex-1 items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-medium text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <NavIcon name="changePassword" className="h-3.5 w-3.5" />
            <span>{en.nav.changePassword}</span>
          </Link>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-md px-2 py-1.5 text-[12px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            {en.common.signOut}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <aside className="no-print hidden w-60 shrink-0 border-r border-[#E2E8F0] bg-[#FFFFFF] md:block">
        {sidebarContent}
      </aside>

      {mobileOpen ? (
        <div
          className="no-print fixed inset-0 z-40 flex bg-slate-900/30 md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-64 border-r border-[#E2E8F0] bg-[#FFFFFF] shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex h-14 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#FFFFFF] px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={en.shell.openMenu}
              className="rounded-lg border border-[#E2E8F0] px-2.5 py-1.5 text-[13px] font-medium text-[#0F172A] md:hidden"
            >
              {en.shell.menuLabel}
            </button>
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[13px] text-[#64748B] transition-colors hover:border-[#2563EB] hover:text-[#0F172A]"
            >
              <span>{en.commandMenu.trigger}</span>
              <kbd className="hidden rounded border border-[#E2E8F0] bg-[#FFFFFF] px-1.5 py-0.5 text-[11px] font-medium sm:inline">
                Ctrl K
              </kbd>
            </button>
          </div>

          <span className="hidden text-[13px] font-medium text-[#64748B] sm:inline">
            {data.school?.name ?? en.appName}
          </span>
        </header>

        <main
          className={`mx-auto w-full flex-1 px-4 py-6 sm:px-6 sm:py-8 ${
            wide ? "max-w-5xl" : "max-w-3xl"
          }`}
        >
          {children}
        </main>
      </div>

      <CommandMenu open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
