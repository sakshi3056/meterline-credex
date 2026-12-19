import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/cn";
import type { FieldMark } from "@/lib/workload/draft";
import { controlClass } from "./control";
import { AlertIcon, SparkIcon } from "./icons";

export function MarkBadge({ mark }: { mark: FieldMark }) {
  if (mark === "inferred") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-700/20">
        <SparkIcon className="size-3" />
        Inferred
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-700">
      Needs input
    </span>
  );
}

interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  mark?: FieldMark;
  className?: string;
  children: ReactNode;
}

/** Label, hint and error wrapper. Controls link to it via `${id}-hint` / `${id}-error`. */
export function Field({
  id,
  label,
  hint,
  error,
  mark,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <label htmlFor={id} className="text-sm font-medium text-ink-900">
          {label}
        </label>
        {mark && <MarkBadge mark={mark} />}
      </div>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-ink-500">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          className="flex items-start gap-1.5 text-xs font-medium text-danger-700"
        >
          <AlertIcon className="mt-px size-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

interface ControlProps {
  invalid?: boolean;
  mark?: FieldMark;
}

export function Input({
  invalid,
  mark,
  suffix,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & ControlProps & { suffix?: string }) {
  return (
    <div className="relative">
      <input
        aria-invalid={invalid || undefined}
        className={controlClass({
          invalid,
          mark,
          className: cn("h-10", suffix && "pr-16", className),
        })}
        {...props}
      />
      {suffix && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-500">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function Select({
  invalid,
  mark,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & ControlProps) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={controlClass({
        invalid,
        mark,
        className: cn("h-10 pr-8", className),
      })}
      {...props}
    />
  );
}

export function Textarea({
  invalid,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & ControlProps) {
  return (
    <textarea
      aria-invalid={invalid || undefined}
      className={controlClass({
        invalid,
        className: cn("py-2.5 leading-6", className),
      })}
      {...props}
    />
  );
}
