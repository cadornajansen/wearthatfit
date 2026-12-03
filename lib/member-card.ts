import type { StudioPlan } from "@/lib/backend/plans"
import type { PaidTier } from "@/lib/pricing"

export type MemberLevel = PaidTier | "founder"

export type MemberCardIdentity = {
  displayName: string | null
  handle: string | null
  level: MemberLevel
}

export const memberLevelNames: Record<MemberLevel, string> = {
  pro: "Pro",
  influencer: "Influencer",
  founder: "Founder Pass",
}

export function memberLevel(
  plan: Pick<StudioPlan, "billingTier" | "founderPassExpiresAt">
): MemberLevel | null {
  if (plan.billingTier !== "free") return plan.billingTier
  return plan.founderPassExpiresAt &&
    Date.parse(plan.founderPassExpiresAt) > Date.now()
    ? "founder"
    : null
}
