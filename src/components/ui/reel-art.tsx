import { useId, type ReactNode } from "react";
import type { Category } from "@/lib/constants";

/**
 * One small poster per content category, drawn as a 9:16 reel frame.
 * They fill the hero wall and stand in for creators who have no photo yet.
 */
const SCENES: Record<Category, { sky: [string, string]; art: ReactNode }> = {
  gaming: { sky: ["#2b1e78", "#6d4bff"], art: <>
    <circle cx="45" cy="50" r="26" fill="#ff7aa8" />
    <path d="M10 118c0-22 12-32 35-32s35 10 35 32c0 14-13 17-18 6-3-6-6-8-17-8s-14 2-17 8c-5 11-18 8-18-6z" fill="#fff" />
    <path d="M27 98v12M21 104h12" stroke="#2b1e78" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="58" cy="108" r="3.4" fill="#ff7aa8" /><circle cx="66" cy="100" r="3.4" fill="#33c9b0" /></> },
  lifestyle: { sky: ["#ffc9a3", "#ff8f6b"], art: <>
    <path d="M18 118V60a27 27 0 0 1 54 0v58z" fill="#fff3e4" /><circle cx="54" cy="66" r="11" fill="#ffb01f" />
    <path d="M45 33v85M18 80h54" stroke="#ff8f6b" strokeWidth="3" />
    <path d="M30 138c-2-22 2-32 15-40 1 18-3 30-15 40zM30 138c0-16-6-25-17-29 0 14 5 24 17 29z" fill="#1f7a64" /><path d="M20 136h20l-3 20H23z" fill="#8a3b2c" /></> },
  fashion: { sky: ["#f6d3e6", "#d56fae"], art: <>
    <path d="M45 40c0-7 9-6 8-13-1-5-9-5-10 0" fill="none" stroke="#50163b" strokeWidth="3" strokeLinecap="round" />
    <path d="M45 40 20 56h50z" fill="none" stroke="#50163b" strokeWidth="3" strokeLinejoin="round" />
    <path d="M32 54c4 7 22 7 26 0l5 6-6 24 16 48c-18 8-38 8-56 0l16-48-6-24z" fill="#50163b" /><path d="M33 84h24" stroke="#ffc24b" strokeWidth="4" /></> },
  beauty: { sky: ["#ffe2dc", "#f58a92"], art: <>
    <circle cx="45" cy="62" r="30" fill="#fff6f2" /><circle cx="45" cy="62" r="23" fill="#ffc7c2" />
    <path d="M37 100V80l16-9v29z" fill="#c41f4b" /><path d="M35 100h20v14H35z" fill="#ffc24b" /><path d="M32 114h26v32H32z" fill="#3a1830" /></> },
  fitness: { sky: ["#0d5e56", "#24b394"], art: <>
    <circle cx="45" cy="46" r="24" fill="#ffd45e" />
    <path d="M31 92c-6-26 34-26 28 0" fill="none" stroke="#0b2b2f" strokeWidth="8" /><circle cx="45" cy="112" r="25" fill="#0b2b2f" />
    <circle cx="45" cy="112" r="10" fill="#24b394" /></> },
  sports: { sky: ["#f9b233", "#ec6a1f"], art: <>
    <path d="M0 104h90v56H0z" fill="#7d2d12" /><path d="M0 104h90M45 104v56" stroke="#fff" strokeWidth="2.5" /><ellipse cx="45" cy="134" rx="17" ry="10" fill="none" stroke="#fff" strokeWidth="2.5" />
    <circle cx="45" cy="60" r="23" fill="#fff4df" /><path d="M23 54c14 7 30 7 44 0M45 37v46M30 42c8 10 8 26 0 36M60 42c-8 10-8 26 0 36" fill="none" stroke="#ec6a1f" strokeWidth="2.5" /></> },
  technology: { sky: ["#0f2a5f", "#2f86ff"], art: <>
    <rect x="24" y="38" width="42" height="82" rx="8" fill="#eaf3ff" /><rect x="29" y="46" width="32" height="60" rx="3" fill="#0f2a5f" />
    <path d="M35 92V76M43 92V62M51 92V70" stroke="#6ff0d0" strokeWidth="5" strokeLinecap="round" /><circle cx="45" cy="113" r="3" fill="#0f2a5f" />
    <path d="M10 56h14M10 80h14M66 68h14M66 96h14" stroke="#9cc8ff" strokeWidth="2.5" /><circle cx="10" cy="56" r="3" fill="#9cc8ff" /><circle cx="80" cy="68" r="3" fill="#9cc8ff" /></> },
  education: { sky: ["#dff3d8", "#6cbf84"], art: <>
    <circle cx="45" cy="54" r="21" fill="#ffd45e" /><path d="M38 50c0-9 14-9 14 0 0 5-4 6-4 11h-6c0-5-4-6-4-11z" fill="#fff" />
    <rect x="17" y="124" width="56" height="13" rx="2" fill="#174d3b" /><rect x="22" y="110" width="50" height="13" rx="2" fill="#f27a54" /><rect x="15" y="96" width="50" height="13" rx="2" fill="#fff" /><path d="M22 96v13M29 110v13M24 124v13" stroke="#174d3b" strokeOpacity=".35" strokeWidth="3" /></> },
  travel: { sky: ["#8fd8ff", "#fbe3b5"], art: <>
    <circle cx="62" cy="48" r="13" fill="#ff7d5c" /><path d="M-6 116 28 58l24 40 14-20 32 38z" fill="#2c5a8c" /><path d="m28 58 9 15-9-3-8 2z" fill="#fff" />
    <path d="M0 108h90v52H0z" fill="#1f8a78" /><path d="M41 108h6l22 52H20z" fill="#f4ecd8" /><path d="M44 116v8M44 131v10M44 148v10" stroke="#1f8a78" strokeWidth="2.5" /></> },
  food: { sky: ["#ffe7a8", "#ff9d3c"], art: <>
    <path d="M33 72c-6-9 6-13 0-23M45 68c-6-9 6-13 0-23M57 72c-6-9 6-13 0-23" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M24 90c4-12 38-12 42 0z" fill="#e3432f" /><circle cx="36" cy="86" r="5" fill="#58a83c" /><circle cx="52" cy="84" r="4.5" fill="#ffd45e" />
    <path d="M11 90h68c0 25-13 38-34 38S11 115 11 90z" fill="#7a2b17" /><rect x="33" y="127" width="24" height="7" rx="2" fill="#4d180b" /></> },
  comedy: { sky: ["#3b1140", "#a32564"], art: <>
    <path d="M45-4 4 160h82z" fill="#ffd9a0" fillOpacity=".28" /><ellipse cx="45" cy="146" rx="34" ry="8" fill="#ffd9a0" fillOpacity=".55" />
    <rect x="33" y="46" width="24" height="42" rx="12" fill="#fff" /><path d="M33 60h24M33 68h24" stroke="#a32564" strokeWidth="2.5" /><path d="M25 74c0 28 40 28 40 0M45 95v50M33 146h24" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></> },
  business: { sky: ["#1c2350", "#6a63ff"], art: <>
    <path d="M12 160V96h18v64zM36 160V72h18v88zM60 160V48h18v112z" fill="#eceaff" /><path d="M17 104h8M17 114h8M41 82h8M41 92h8M41 102h8M65 60h8M65 70h8M65 80h8M65 90h8" stroke="#6a63ff" strokeWidth="3.5" />
    <path d="m12 72 22-20 14 9 26-31" fill="none" stroke="#ffc24b" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M63 28h13v13" fill="none" stroke="#ffc24b" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></> },
};

export function ReelArt({ category, className }: { category: Category; className?: string }) {
  const { sky, art } = SCENES[category];
  const id = useId();
  return (
    <svg viewBox="0 0 90 160" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0.3" y2="1"><stop stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient></defs>
      <path d="M0 0h90v160H0z" fill={`url(#${id})`} />{art}
    </svg>
  );
}
