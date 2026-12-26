import { z } from "zod";
import { CONTENT_FORMATS, PLATFORMS } from "@/lib/constants";
import { currency, isoDate, optionalText } from "@/lib/validation/fields";

const terms = {
  description: z.string().trim().min(10, "too_short").max(3000, "too_long"),
  budget: z.string().trim().min(1, "required").transform(Number).pipe(z.number({ error: "number_invalid" }).min(0, "number_invalid").max(100_000_000, "number_invalid")),
  currency,
  deliverables: z.string().trim().min(3, "too_short").max(2000, "too_long"),
  deadline: isoDate.refine((v) => v >= new Date().toISOString().slice(0, 10), "deadline_past"),
  additional_info: optionalText(2000),
};
export const proposalSchema = z.object({
  creator_id: z.uuid(), campaign_id: z.literal("").transform(() => null).or(z.uuid()).optional(),
  campaign_name: z.string().trim().min(2, "too_short").max(120, "too_long"),
  platform: z.enum(PLATFORMS, { error: "required" }), content_format: z.enum(CONTENT_FORMATS, { error: "required" }), ...terms,
});
export const revisionSchema = z.object({ id: z.uuid(), note: optionalText(1000), ...terms });
export const responseSchema = z.object({ id: z.uuid(), action: z.enum(["accept", "reject", "request_changes", "cancel", "complete"]), seen: z.string().min(10).max(40), note: optionalText(1000) });
export const reviewSchema = z.object({ request_id: z.uuid(), rating: z.coerce.number({ error: "required" }).int().min(1, "required").max(5), comment: optionalText(1000) });
