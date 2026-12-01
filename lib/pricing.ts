export type Currency = "php" | "usd"
export type PaidTier = "pro" | "influencer"
export type PlanTier = "free" | PaidTier

const prices = {
  pro: { php: [24900, 19900], usd: [499, 399] },
  influencer: { php: [64900, 49900], usd: [1299, 999] },
} as const

export const planFeatures = {
  free: [
    "5 tops and 5 pairs of pants",
    "10 photo scans a day",
    "Create, save, share and remix outfits",
  ],
  pro: [
    "50 tops and 50 pairs of pants",
    "1,000 scans per paid month",
    "Process up to 3 photos at once",
    "Weekly outfit planner and wear history",
    "Pro profile badge",
  ],
  influencer: [
    "Unlimited tops and pairs of pants",
    "5,000 scans per paid month",
    "Publish shareable outfit lookbooks",
    "Private saves and remix counts per outfit",
    "Weekly outfit planner and wear history",
    "Influencer profile badge",
  ],
} as const

export function getCurrency(country: string | null): Currency {
  return !country || country.toUpperCase() === "PH" ? "php" : "usd"
}

export function getPriceMinor(
  tier: PaidTier,
  currency: Currency,
  promotional: boolean
): number {
  return prices[tier][currency][promotional ? 1 : 0]
}

export function getPrice(
  tier: PlanTier,
  currency: Currency,
  promotional = false
): string {
  const amount =
    tier === "free" ? 0 : getPriceMinor(tier, currency, promotional) / 100
  return (currency === "php" ? "₱" : "US$") + amount
}

export type RegionalPricing = {
  currency: Currency
  offerActive: boolean
  endsAt: string | null
}

export function getRegionalPricing(
  country: string | null,
  now = Date.now()
): RegionalPricing {
  const start = Date.parse(process.env.LAUNCH_OFFER_STARTS_AT ?? "")
  const end = start + 7 * 24 * 60 * 60 * 1000
  return {
    currency: getCurrency(country),
    offerActive: start <= now && now < end,
    endsAt: Number.isFinite(end) ? new Date(end).toISOString() : null,
  }
}

export function isLaunchOfferActive(): boolean {
  return getRegionalPricing(null).offerActive
}

export function manilaDeadline(iso: string): string {
  return (
    new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso)) + " Manila time"
  )
}
