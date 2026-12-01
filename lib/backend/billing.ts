import { createPolar } from "@polar-sh/sdk/2026-10"
import { InputError } from "./http"
import type { PaidTier } from "@/lib/pricing"

let client: ReturnType<typeof createPolar> | undefined

export function polar(): ReturnType<typeof createPolar> {
  if (!process.env.POLAR_ACCESS_TOKEN || !process.env.POLAR_WEBHOOK_SECRET)
    throw new InputError("Checkout is temporarily unavailable.", 503)
  return (client ??= createPolar({
    accessToken: process.env.POLAR_ACCESS_TOKEN,
    timeout: 20,
    environment:
      process.env.POLAR_SERVER === "sandbox" ? "sandbox" : "production",
  }))
}

export function productId(tier: PaidTier): string {
  const id =
    tier === "pro"
      ? process.env.POLAR_PRO_PRODUCT_ID
      : process.env.POLAR_INFLUENCER_PRODUCT_ID
  if (!id) throw new InputError("This plan is temporarily unavailable.", 503)
  return id
}

export function productTier(id: string | null): PaidTier | null {
  if (id && id === process.env.POLAR_PRO_PRODUCT_ID) return "pro"
  if (id && id === process.env.POLAR_INFLUENCER_PRODUCT_ID) return "influencer"
  return null
}

export function launchDiscount(tier: PaidTier): string {
  const id =
    tier === "pro"
      ? process.env.POLAR_PRO_LAUNCH_DISCOUNT_ID
      : process.env.POLAR_INFLUENCER_LAUNCH_DISCOUNT_ID
  if (!id)
    throw new InputError("The launch offer is temporarily unavailable.", 503)
  return id
}

export async function hasPaidBefore(owner: string): Promise<boolean> {
  const previous = await polar().orders.list({
    external_customer_id: owner,
    product_id: [productId("pro"), productId("influencer")],
    status: ["paid", "partially_refunded", "refunded"],
    limit: 1,
  })
  return previous.items.length > 0
}
