"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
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
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ECEEF1] pb-6">
      <div>
        <h1 className="text-[36px] font-semibold leading-[1.15] tracking-[-0.02em] text-[#14213D]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 text-[15px] text-[#666D7A]">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div>{action}</div> : null}
    </div>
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
      className={`border-b border-[#ECEEF1] py-4 transition-colors duration-150 ${className}`}
    >
      {children}
    </div>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary";
}

export function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex h-12 items-center justify-center rounded-[8px] px-5 text-[15px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D] disabled:cursor-not-allowed disabled:opacity-45";
  const styles =
    variant === "primary"
      ? "bg-[#14213D] text-[#FFFFFF] hover:bg-[#1E3158]"
      : "border border-[#ECEEF1] bg-[#FFFFFF] text-[#14213D] hover:bg-[#EEF0F4]";

  return (
    <button className={`${base} ${styles} ${className}`} {...props}>
      {children}
    </button>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function Input({ label, id, className = "", ...props }: InputProps) {
  const inputId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="min-w-0">
      <label
        htmlFor={inputId}
        className="mb-1.5 block text-[13px] font-semibold text-[#14213D]"
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`h-12 w-full rounded-[8px] border border-[#ECEEF1] bg-[#FFFFFF] px-3.5 text-[15px] text-[#14213D] placeholder:text-[#666D7A] focus-visible:border-[#14213D] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#14213D] ${className}`}
        {...props}
      />
    </div>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
}

export function Select({ label, id, className = "", children, ...props }: SelectProps) {
  const selectId = id ?? label.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return (
    <div className="min-w-0">
      <label
        htmlFor={selectId}
        className="mb-1.5 block text-[13px] font-semibold text-[#14213D]"
      >
        {label}
      </label>
      <select
        id={selectId}
        className={`h-12 w-full rounded-[8px] border border-[#ECEEF1] bg-[#FFFFFF] px-3.5 text-[15px] text-[#14213D] focus-visible:border-[#14213D] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#14213D] ${className}`}
        {...props}
      >
        {children}
      </select>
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
    activeClass: "bg-[#EEF0F4] text-[#14213D] border-[#14213D]",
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
    <div className="flex shrink-0 items-center gap-2" role="group" aria-label={studentName}>
      {STATUS_OPTIONS.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-label={`${studentName}: ${opt.label}`}
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={`flex h-11 w-11 items-center justify-center rounded-full border text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14213D] ${
              selected
                ? opt.activeClass
                : "border-[#ECEEF1] bg-[#FFFFFF] text-[#666D7A] hover:bg-[#EEF0F4] hover:text-[#14213D]"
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
    <div className="border-b border-[#ECEEF1] py-12 text-center">
      <p className="text-[15px] font-semibold text-[#14213D]">{title}</p>
      {description ? (
        <p className="mt-1 text-[13px] text-[#666D7A]">{description}</p>
      ) : null}
    </div>
  );
}
