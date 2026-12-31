"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function PageTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-1 text-[14px] text-[#64748B]">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="flex flex-wrap items-center gap-2">{action}</div> : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function ListRow({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`border-b border-[#E2E8F0] py-3.5 last:border-b-0 ${className}`}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger";
}

export function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex h-10 items-center justify-center rounded-lg px-4 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] disabled:cursor-not-allowed disabled:opacity-45";
  const styles =
    variant === "primary"
      ? "bg-[#2563EB] text-[#FFFFFF] hover:bg-[#1D4ED8]"
      : variant === "danger"
        ? "border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
        : "border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8FAFC]";

  return (
    <button className={`${base} ${styles} ${className}`} {...props}>
      {children}
    </button>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Input({ label, id, className = "", ...props }: InputProps) {
  const inputId = id ?? (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined);
  return (
    <div className="min-w-0">
      {label ? (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
        >
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        className={`h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-[14px] text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#2563EB] disabled:bg-[#F8FAFC] disabled:text-[#64748B] ${className}`}
        {...props}
      />
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
}

export function Select({ label, id, className = "", children, ...props }: SelectProps) {
  const selectId = id ?? (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined);
  return (
    <div className="min-w-0">
      {label ? (
        <label
          htmlFor={selectId}
          className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
        >
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        className={`h-10 w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 text-[14px] text-[#0F172A] focus-visible:border-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#2563EB] disabled:bg-[#F8FAFC] disabled:text-[#64748B] ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
}

export function Textarea({ label, id, className = "", ...props }: TextareaProps) {
  const areaId = id ?? (label ? label.toLowerCase().replace(/[^a-z0-9]+/g, "-") : undefined);
  return (
    <div className="min-w-0">
      {label ? (
        <label
          htmlFor={areaId}
          className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
        >
          {label}
        </label>
      ) : null}
      <textarea
        id={areaId}
        className={`w-full rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-[14px] text-[#0F172A] placeholder:text-[#64748B] focus-visible:border-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#2563EB] ${className}`}
        {...props}
      />
    </div>
  );
}

export type AttendanceStatusValue = "present" | "late" | "absent";

const STATUS_OPTIONS: {
  value: AttendanceStatusValue;
  short: string;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "present",
    short: "P",
    label: "Present",
    activeClass: "bg-[#EFF6FF] text-[#1D4ED8] border-[#2563EB]",
  },
  {
    value: "late",
    short: "L",
    label: "Late",
    activeClass: "bg-[#FDF0D5] text-[#8A5300] border-[#8A5300]",
  },
  {
    value: "absent",
    short: "A",
    label: "Absent",
    activeClass: "bg-[#FDE8E9] text-[#A8202B] border-[#A8202B]",
  },
];

export function StatusToggle({
  value,
  onChange,
  studentName,
}: {
  value: AttendanceStatusValue;
  onChange: (next: AttendanceStatusValue) => void;
  studentName: string;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label={studentName}>
      {STATUS_OPTIONS.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-label={`${studentName}: ${opt.label}`}
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={`flex h-10 w-10 items-center justify-center rounded-full border text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
              selected
                ? opt.activeClass
                : "border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            }`}
          >
            {opt.short}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="py-10 text-center">
      <p className="text-[14px] font-medium text-[#0F172A]">{title}</p>
      {description ? (
        <p className="mt-1 text-[13px] text-[#64748B]">{description}</p>
      ) : null}
    </div>
  );
}
