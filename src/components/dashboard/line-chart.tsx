"use client";

import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

export type Point = { label: string; value: number };

const W = 720, H = 220, L = 38, R = 14, T = 16, B = 26;

/** One series over time: a 2px line, a crosshair readout by pointer or arrow keys, and the same data as a table. */
export function LineChart({ points, name }: { points: Point[]; name: string }) {
  const t = useTranslations("common.chart");
  const [at, setAt] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const id = useId();
  const peak = Math.max(...points.map((p) => p.value), 0);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2500, 5000, 10_000, 50_000, 100_000].find((s) => s * 4 >= peak) ?? Math.ceil(peak / 4);
  const top = step * Math.max(1, Math.ceil(peak / step));
  const x = (i: number) => L + (i / Math.max(points.length - 1, 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const every = Math.ceil(points.length / 6);
  const active = at === null ? null : points[at];

  return (
    <figure>
      <div className="relative">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full touch-pan-y rounded-control" role="img" tabIndex={0} aria-labelledby={id}
          onPointerMove={(e) => {
            const box = svg.current!.getBoundingClientRect();
            const px = ((e.clientX - box.left) / box.width) * W;
            setAt(Math.min(points.length - 1, Math.max(0, Math.round(((px - L) / (W - L - R)) * (points.length - 1)))));
          }}
          onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (move) { e.preventDefault(); setAt((c) => Math.min(points.length - 1, Math.max(0, (c ?? points.length - 1) + move))); }
          }}>
          <title id={id}>{name}</title>
          {ticks.map((v) => <g key={v}><path d={`M${L} ${y(v)}H${W - R}`} stroke="var(--color-line)" /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="var(--color-slate)" className="tabular-nums">{v}</text></g>)}
          {points.map((p, i) => i % every === 0 && i < points.length - every / 2 && <text key={p.label} x={x(i)} y={H - 6} textAnchor={i ? "middle" : "start"} fontSize="12" fill="var(--color-slate)">{p.label}</text>)}
          <path d={`${line}L${x(points.length - 1)} ${y(0)}L${L} ${y(0)}Z`} fill="var(--color-iris)" fillOpacity="0.1" />
          <path d={line} fill="none" stroke="var(--color-iris)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {active && at !== null && <><path d={`M${x(at)} ${T}V${H - B}`} stroke="var(--color-field)" /><circle cx={x(at)} cy={y(active.value)} r="5" fill="var(--color-iris)" stroke="#fff" strokeWidth="2" /></>}
        </svg>
        {active && at !== null && (
          <div role="status" className="pointer-events-none absolute top-0 rounded-control border border-line bg-white px-3 py-1.5 text-sm shadow-soft" style={{ left: `${(x(at) / W) * 100}%`, transform: `translateX(${at > points.length / 2 ? "calc(-100% - 10px)" : "10px"})` }}>
            <strong className="tabular-nums">{active.value}</strong> <span className="text-slate">{active.label}</span>
          </div>
        )}
      </div>
      <details className="mt-3 text-sm">
        <summary className="inline-block font-medium text-iris-dark">{t("table")}</summary>
        <div className="mt-2 max-h-52 overflow-y-auto"><table className="w-full max-w-xs"><thead><tr className="text-left text-slate"><th className="py-1 font-medium">{t("date")}</th><th className="py-1 text-right font-medium">{name}</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.label} className="border-t border-line"><td className="py-1">{p.label}</td><td className="py-1 text-right tabular-nums">{p.value}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
