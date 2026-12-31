import { describe, expect, it } from "vitest";
import { canAccessRoute, getNavItems } from "./roles";

describe("role navigation and route access", () => {
  it("shows schools only to super_admin", () => {
    expect(getNavItems("super_admin", false).map((i) => i.key)).toEqual([
      "dashboard",
      "schools",
      "changePassword",
    ]);
    expect(canAccessRoute("super_admin", "/schools", false)).toBe(true);
    expect(canAccessRoute("school_admin", "/schools", false)).toBe(false);
    expect(canAccessRoute("teacher", "/schools", false)).toBe(false);
  });

  it("groups school_admin nav cleanly without crowding primary sidebar", () => {
    expect(getNavItems("school_admin", true).map((i) => i.key)).toEqual([
      "dashboard",
      "students",
      "documents",
      "attendance",
      "exams",
      "calendar",
      "timetable",
      "leave",
      "notices",
      "settings",
      "changePassword",
    ]);
    expect(canAccessRoute("school_admin", "/exams", true)).toBe(true);
    expect(canAccessRoute("teacher", "/timetable", true)).toBe(true);
    expect(canAccessRoute("student_parent", "/calendar", true)).toBe(true);
    expect(canAccessRoute("clerk", "/exams", true)).toBe(false);
    expect(canAccessRoute("school_admin", "/settings", true)).toBe(true);
    expect(canAccessRoute("school_admin", "/export", true)).toBe(true);
    expect(canAccessRoute("clerk", "/export", true)).toBe(false);
    expect(canAccessRoute("teacher", "/attendance", true)).toBe(true);
    expect(canAccessRoute("student_parent", "/leave", true)).toBe(true);
  });

  it("blocks clerk when clerk_enabled is false", () => {
    expect(getNavItems("clerk", false)).toEqual([]);
    expect(canAccessRoute("clerk", "/dashboard", false)).toBe(false);
    expect(canAccessRoute("clerk", "/dashboard", true)).toBe(true);
    expect(canAccessRoute("clerk", "/import", true)).toBe(true);
  });
});
