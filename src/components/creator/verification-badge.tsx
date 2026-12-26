import { BadgeCheck, CircleDashed, PencilLine, PlugZap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/misc";
import type { VerificationStatus } from "@/lib/constants";

const STYLE: Record<VerificationStatus, { tone: Tone; icon: typeof BadgeCheck }> = {
  not_verified: { tone: "neutral", icon: CircleDashed }, self_reported: { tone: "warn", icon: PencilLine },
  connected: { tone: "brand", icon: PlugZap }, verified: { tone: "good", icon: BadgeCheck },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const t = useTranslations("options.verification");
  const { tone, icon: Icon } = STYLE[status];
  return <Badge tone={tone}><Icon className="size-3.5" aria-hidden />{t(status)}</Badge>;
}
