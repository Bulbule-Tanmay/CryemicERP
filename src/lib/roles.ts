export type UserRole =
  | "super_admin"
  | "school_admin"
  | "clerk"
  | "teacher"
  | "student_parent";

export type SchoolStatus = "active" | "suspended";

export interface SchoolInfo {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  logo_path: string | null;
  status: SchoolStatus;
  clerk_enabled: boolean;
}

export interface ProfileInfo {
  id: string;
  user_id: string;
  school_id: string | null;
  student_id: string | null;
  role: UserRole;
  username: string;
  full_name: string;
  active: boolean;
  must_change_password: boolean;
}

export type NavKey =
  | "dashboard"
  | "schools"
  | "classes"
  | "students"
  | "import"
  | "documents"
  | "templates"
  | "attendance"
  | "exams"
  | "calendar"
  | "timetable"
  | "leave"
  | "notices"
  | "export"
  | "settings"
  | "changePassword";

export type NavGroup = "workspace" | "admin" | "account";

export interface NavItem {
  key: NavKey;
  href: string;
  group: NavGroup;
}

export function getNavItems(role: UserRole, clerkEnabled: boolean): NavItem[] {
  if (role === "super_admin") {
    return [
      { key: "dashboard", href: "/dashboard", group: "workspace" },
      { key: "schools", href: "/schools", group: "admin" },
      { key: "changePassword", href: "/change-password", group: "account" },
    ];
  }

  if (role === "school_admin") {
    return [
      { key: "dashboard", href: "/dashboard", group: "workspace" },
      { key: "students", href: "/students", group: "workspace" },
      { key: "documents", href: "/documents", group: "workspace" },
      { key: "attendance", href: "/attendance", group: "workspace" },
      { key: "exams", href: "/exams", group: "workspace" },
      { key: "calendar", href: "/calendar", group: "workspace" },
      { key: "timetable", href: "/timetable", group: "workspace" },
      { key: "leave", href: "/leave", group: "workspace" },
      { key: "notices", href: "/notices", group: "workspace" },
      { key: "settings", href: "/settings", group: "admin" },
      { key: "changePassword", href: "/change-password", group: "account" },
    ];
  }

  if (role === "clerk") {
    if (!clerkEnabled) return [];
    return [
      { key: "dashboard", href: "/dashboard", group: "workspace" },
      { key: "students", href: "/students", group: "workspace" },
      { key: "documents", href: "/documents", group: "workspace" },
      { key: "changePassword", href: "/change-password", group: "account" },
    ];
  }

  if (role === "teacher") {
    return [
      { key: "dashboard", href: "/dashboard", group: "workspace" },
      { key: "attendance", href: "/attendance", group: "workspace" },
      { key: "exams", href: "/exams", group: "workspace" },
      { key: "calendar", href: "/calendar", group: "workspace" },
      { key: "timetable", href: "/timetable", group: "workspace" },
      { key: "leave", href: "/leave", group: "workspace" },
      { key: "notices", href: "/notices", group: "workspace" },
      { key: "students", href: "/students", group: "workspace" },
      { key: "changePassword", href: "/change-password", group: "account" },
    ];
  }

  return [
    { key: "dashboard", href: "/dashboard", group: "workspace" },
    { key: "attendance", href: "/attendance", group: "workspace" },
    { key: "exams", href: "/exams", group: "workspace" },
    { key: "calendar", href: "/calendar", group: "workspace" },
    { key: "timetable", href: "/timetable", group: "workspace" },
    { key: "documents", href: "/documents", group: "workspace" },
    { key: "leave", href: "/leave", group: "workspace" },
    { key: "notices", href: "/notices", group: "workspace" },
    { key: "changePassword", href: "/change-password", group: "account" },
  ];
}

export function canAccessRoute(
  role: UserRole,
  pathname: string,
  clerkEnabled: boolean
): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (
    normalized === "/login" ||
    normalized === "/change-password" ||
    normalized === "/" ||
    normalized === "/privacy" ||
    normalized === "/terms"
  ) {
    return true;
  }
  if (role === "clerk" && !clerkEnabled) {
    return false;
  }
  if (normalized === "/schools") {
    return role === "super_admin";
  }
  if (
    normalized === "/settings" ||
    normalized === "/classes" ||
    normalized === "/templates" ||
    normalized === "/export"
  ) {
    return role === "school_admin";
  }
  if (normalized === "/import") {
    return role === "school_admin" || role === "clerk";
  }
  if (normalized === "/students" || normalized === "/student") {
    return role === "school_admin" || role === "clerk" || role === "teacher";
  }
  if (normalized === "/documents" || normalized === "/document") {
    return role === "school_admin" || role === "clerk" || role === "student_parent";
  }
  if (
    normalized === "/attendance" ||
    normalized === "/leave" ||
    normalized === "/notices" ||
    normalized === "/exams" ||
    normalized === "/calendar" ||
    normalized === "/timetable"
  ) {
    return role === "school_admin" || role === "teacher" || role === "student_parent";
  }
  if (normalized === "/dashboard") {
    return true;
  }
  return false;
}
