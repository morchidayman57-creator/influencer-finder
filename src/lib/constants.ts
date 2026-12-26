import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type AccountType = Enums["account_type"];
export type Platform = Enums["social_platform"];
export type VerificationStatus = Enums["verification_status"];
export type CollaborationStatus = Enums["collaboration_status"];
export type CampaignStatus = Enums["campaign_status"];

export const PLATFORMS = ["tiktok", "instagram", "youtube"] as const satisfies readonly Platform[];
export const PLATFORM_NAMES: Record<Platform, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube" };

export const CATEGORIES = ["gaming", "lifestyle", "fashion", "beauty", "fitness", "sports", "technology", "education", "travel", "food", "comedy", "business"] as const;
export type Category = (typeof CATEGORIES)[number];

export const FOLLOWER_RANGES = {
  "1k-10k": [1_000, 10_000],
  "10k-50k": [10_000, 50_000],
  "50k-100k": [50_000, 100_000],
  "100k-500k": [100_000, 500_000],
  "500k-1m": [500_000, 1_000_000],
  "1m-plus": [1_000_000, null],
} as const satisfies Record<string, readonly [number, number | null]>;
export type FollowerRange = keyof typeof FOLLOWER_RANGES;
export const FOLLOWER_RANGE_KEYS = Object.keys(FOLLOWER_RANGES) as [FollowerRange, ...FollowerRange[]];

export const SORTS = ["relevant", "followers", "views", "price", "recent"] as const;
export const CONTENT_FORMATS = ["video", "short", "post", "story", "live", "other"] as const;
export const COMPANY_SIZES = ["1", "2-10", "11-50", "51-200", "201-1000", "1000+"] as const;
export const INDUSTRIES = ["fashion", "beauty", "food", "technology", "gaming", "travel", "health", "finance", "education", "entertainment", "retail", "agency", "nonprofit", "other"] as const;
export const CONTACT_PREFERENCES = ["messages_and_proposals", "proposals_only", "closed"] as const;
export const CAMPAIGN_STATUSES = ["draft", "active", "paused", "completed", "archived"] as const;
export const REPORT_REASONS = ["spam", "scam", "harassment", "fraud", "inappropriate", "other"] as const;
export const SUPPORT_TOPICS = ["general", "account", "billing", "safety", "privacy"] as const;

export const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "CAD", "AUD", "NZD", "JPY", "CNY", "INR", "BRL", "MXN", "ZAR", "MAD", "TND", "XOF", "AED", "SAR", "SEK", "NOK", "DKK", "PLN", "CZK", "TRY", "SGD", "HKD", "KRW"] as const;
export const LANGUAGES = ["en", "fr", "es", "de", "it", "pt", "nl", "pl", "sv", "da", "no", "fi", "cs", "ro", "el", "tr", "ru", "uk", "ar", "he", "fa", "hi", "bn", "ur", "id", "ms", "th", "vi", "zh", "ja", "ko", "sw"] as const;

// ISO 3166-1 alpha-2. Names come from Intl.DisplayNames in the reader's language.
export const COUNTRIES = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GF GH GM GN GP GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MQ MR MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE YT ZA ZM ZW".split(" ");

export const MESSAGE_PAGE = 50;
