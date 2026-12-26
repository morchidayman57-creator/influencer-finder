import { cn } from "@/lib/cn";

/** Two overlapping reel frames; the shared area is the match. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs><linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#635bff" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
      <rect x="2" y="3" width="17" height="24" rx="5" fill="url(#logo-g)" />
      <rect x="13" y="5" width="17" height="24" rx="5" fill="#b9b0ff" />
      <path d="M13 10a5 5 0 0 1 5-5h1v17a5 5 0 0 1-5 5h-1z" fill="#fff" />
    </svg>
  );
}

export function Logo({ dark, className }: { dark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-[1.05rem] font-bold tracking-tight whitespace-nowrap", dark ? "text-white" : "text-navy", className)}>
      <LogoMark />Influencer Finder
    </span>
  );
}
