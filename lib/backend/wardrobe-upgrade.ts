import { sideViewsEnabled } from "@/lib/backend/side-views"
import { checked, database, uuid } from "@/lib/backend/store"

export type WardrobeUpgradeStatus = {
  owner: string
  enabled: boolean
  seen: boolean
  total: number
  ready: number
  failed: { id: string; name: string }[]
}

export function wardrobeUpgradeAvailable(owner: string): boolean {
  return (
    (process.env.NODE_ENV === "development" ||
      process.env.WARDROBE_RAILS === "true") &&
    sideViewsEnabled(owner)
  )
}

export async function loadWardrobeUpgrade(
  owner: string
): Promise<WardrobeUpgradeStatus | null> {
  if (!wardrobeUpgradeAvailable(owner)) return null
  try {
    const status = checked(
      await database().rpc("side_preview_status", { p_owner: owner })
    )
    if (
      typeof status.enabled !== "boolean" ||
      typeof status.seen !== "boolean" ||
      !Number.isSafeInteger(status.total) ||
      !Number.isSafeInteger(status.ready) ||
      status.ready < 0 ||
      !Array.isArray(status.failed) ||
      status.ready + status.failed.length > status.total ||
      !status.failed.every(
        (job: { id?: unknown; name?: unknown } | null) =>
          uuid(job?.id) && typeof job?.name === "string"
      )
    )
      throw new Error("Unexpected side view counts")
    return { ...status, owner }
  } catch {
    // A rollout or an unavailable queue must not block access to the clothes.
    console.warn("Wardrobe side view status is unavailable")
    return null
  }
}
