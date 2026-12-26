import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function Faq() {
  const t = await getTranslations("home.faq");
  return (
    <div className="divide-y divide-line border-y border-line">
      {(t.raw("items") as { q: string; a: string }[]).map((item) => (
        <details key={item.q} className="group">
          <summary className="flex list-none items-center justify-between gap-6 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{item.q}<Plus className="size-5 shrink-0 text-iris transition-transform group-open:rotate-45" aria-hidden /></summary>
          <p className="max-w-[65ch] pb-6 leading-relaxed text-slate">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
