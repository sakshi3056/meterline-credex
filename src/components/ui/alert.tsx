import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { AlertIcon, CheckIcon, InfoIcon } from "./icons";

type Tone = "info" | "success" | "warning" | "error";

const TONES: Record<Tone, { box: string; Icon: typeof InfoIcon }> = {
  info: { box: "border-line bg-surface text-ink-800", Icon: InfoIcon },
  success: {
    box: "border-brand-200 bg-brand-50 text-brand-800",
    Icon: CheckIcon,
  },
  warning: {
    box: "border-amber-700/20 bg-amber-50 text-ink-800",
    Icon: AlertIcon,
  },
  error: {
    box: "border-danger-600/30 bg-danger-50 text-danger-700",
    Icon: AlertIcon,
  },
};

interface AlertProps {
  tone: Tone;
  title: string;
  children?: ReactNode;
  className?: string;
}

/** Errors are announced immediately; everything else politely. */
export function Alert({ tone, title, children, className }: AlertProps) {
  const { box, Icon } = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-xl border p-4", box, className)}
    >
      <Icon className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 text-sm">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-1 text-pretty">{children}</div>}
      </div>
    </div>
  );
}
