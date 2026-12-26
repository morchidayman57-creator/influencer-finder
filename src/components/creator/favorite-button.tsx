"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { buttonClass } from "@/components/ui/button";
import { setFavorite } from "@/features/favorites/actions";
import { cn } from "@/lib/cn";

export function FavoriteButton({ creatorId, name, initial, full }: { creatorId: string; name: string; initial: boolean; full?: boolean }) {
  const t = useTranslations("explore.favorite");
  const e = useTranslations("errors");
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button type="button" aria-pressed={saved} aria-label={full ? undefined : t(saved ? "removeName" : "addName", { name })} disabled={pending}
      className={full ? buttonClass({ variant: "secondary" }, "w-full") : "grid size-10 place-items-center rounded-full bg-white/95 text-navy shadow-sm transition-transform hover:scale-105"}
      onClick={() => start(async () => {
        setSaved(!saved);
        const result = await setFavorite(creatorId, !saved);
        if (!result.ok) {
          setSaved(saved);
          toast.error(e(result.error ?? "unexpected"));
        } else toast.success(t(saved ? "removed" : "added"));
      })}>
      <Heart className={cn("size-5", saved && "fill-bad text-bad")} aria-hidden />{full && t(saved ? "remove" : "add")}
    </button>
  );
}
