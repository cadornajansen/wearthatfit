import { checked, database } from "./store"
import type { PlanTier } from "@/lib/pricing"
export type StudioPlan = {
  tier: PlanTier
  canUseLaunchOffer: boolean
  /** Shared paid features, including the planner, are available on both paid tiers. */
  pro: boolean
  start: string
  reset: string
  /** A null per-category limit means unlimited tops and pants. */
  slots: number | null
  concurrency: number
  allowance: number
  used: number
  reserved: number
}
export async function studioPlan(owner: string): Promise<StudioPlan> {
  return checked(
    await database().rpc("studio_plan", { p_owner: owner })
  ) as StudioPlan
}
