import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-iris text-white shadow-sm hover:bg-iris-dark",
  secondary: "border border-line bg-white text-ink hover:border-iris/50 hover:bg-lilac/50",
  ghost: "text-ink hover:bg-lilac",
  danger: "bg-bad text-white hover:bg-[#9d1239]",
  "danger-quiet": "text-bad hover:bg-bad-soft",
  light: "bg-white text-navy hover:bg-lilac",
  outline: "border border-white/35 text-white hover:bg-white/10",
};
const SIZES = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-[0.95rem]", lg: "h-13 px-7 text-base", icon: "size-10" };

type Style = { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

export const buttonClass = ({ variant = "primary", size = "md" }: Style = {}, className?: string) =>
  cn("inline-flex shrink-0 items-center justify-center gap-2 rounded-control font-semibold whitespace-nowrap transition-colors disabled:opacity-55",
    VARIANTS[variant], SIZES[size], className);

export function Button({ variant, size, className, pending, children, disabled, type = "button", ...props }:
  ComponentProps<"button"> & Style & { pending?: boolean }) {
  return (
    <button type={type} className={buttonClass({ variant, size }, className)} disabled={disabled || pending} aria-busy={pending || undefined} {...props}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Style) {
  return <Link className={buttonClass({ variant, size }, className as string)} {...props} />;
}
