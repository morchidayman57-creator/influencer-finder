import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("min-w-0 rounded-card border border-line bg-white p-5 shadow-soft sm:p-6", className)} {...props} />;
}

export function CardTitle({ children, aside, className }: { children: ReactNode; aside?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex items-center justify-between gap-3", className)}>
      <h2 className="text-lg font-semibold">{children}</h2>
      {aside}
    </div>
  );
}

const TONES = {
  neutral: "bg-[#edf0f5] text-slate", brand: "bg-lilac text-iris-dark", good: "bg-good-soft text-good",
  warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", dark: "bg-navy text-white",
};
export type Tone = keyof typeof TONES;
export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", TONES[tone], className)} {...props} />;
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-[65ch] text-slate">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-field/50 bg-white/60 px-6 py-14 text-center">
      <Icon className="size-7 text-iris" strokeWidth={1.75} aria-hidden />
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      {children && <p className="mt-1.5 max-w-md text-slate">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Notice({ tone = "brand", children, className }: { tone?: "brand" | "warn" | "bad" | "good"; children: ReactNode; className?: string }) {
  return <div className={cn("rounded-card px-5 py-4 text-sm leading-relaxed", TONES[tone], className)}>{children}</div>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-control bg-[#e4e8f1]", className)} />;
}

export function Avatar({ src, name, className }: { src: string | null; name: string; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0] ?? "").join("").toUpperCase();
  return (
    <span className={cn("relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-lilac text-sm font-bold text-iris-dark", className)}>
      {src ? <Image src={src} alt="" fill sizes="160px" className="object-cover" /> : <span aria-hidden>{initials || "?"}</span>}
    </span>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: ReactNode; hint?: ReactNode; href?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-card border border-line bg-white p-5 shadow-soft">
      <dt className="text-sm text-slate">{label}</dt>
      <dd className="mt-1 font-display text-3xl font-semibold tabular-nums">{value}</dd>
      {hint && <p className="mt-1 text-sm text-slate">{hint}</p>}
      {href && <div className="mt-auto pt-3 text-sm font-semibold text-iris-dark">{href}</div>}
    </div>
  );
}
