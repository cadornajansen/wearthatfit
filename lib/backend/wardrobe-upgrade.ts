import { sideViewsEnabled } from "@/lib/backend/side-views"
import { checked, database, uuid } from "@/lib/backend/store"
import type { Garment } from "@/lib/studio-wardrobe"

export type SideViewItem = {
  id: string
  name: string
  garment?: Garment
  running?: boolean
}

export type WardrobeUpgradeStatus = {
  owner: string
  enabled: boolean
  seen: boolean
  total: number
  ready: number
  failed: SideViewItem[]
  waiting?: SideViewItem[]
  completed?: SideViewItem[]
}

export function wardrobeUpgradeAvailable(owner: string): boolean {
  return (
    (process.env.NODE_ENV === "development" ||
      process.env.WARDROBE_RAILS === "true") &&
    sideViewsEnabled(owner)
  )
}

export async function loadWardrobeUpgrade(
  owner: string,
  wardrobe?: Garment[]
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
    const summary: WardrobeUpgradeStatus = { ...status, owner }
    if (!wardrobe || !summary.enabled || !summary.total) return summary
    return await queueDetails(summary, wardrobe)
  } catch {
    // A rollout or an unavailable queue must not block access to the clothes.
    console.warn("Wardrobe side view status is unavailable")
    return null
  }
}

async function queueDetails(
  status: WardrobeUpgradeStatus,
  wardrobe: Garment[]
): Promise<WardrobeUpgradeStatus> {
  const photos = wardrobe.filter((piece) => piece.art.kind === "photo")
  const completed = photos
    .filter((piece) => piece.hangerSrc)
    .map((garment) => ({
      id: garment.id,
      name: garment.name,
      garment,
    }))
  if (status.ready === status.total) return { ...status, completed }

  // Retry IDs identify jobs. Match by the original asset, never by a repeated name.
  const { data, error } = await database()
    .from("ai_jobs")
    .select("id,source_id,status")
    .eq("owner_id", status.owner)
    .eq("kind", "side_preview")
    .is("reviewed_at", null)
    .in("status", ["running", "failed"])
  if (error) return { ...status, completed }

  const bySource = new Map<string, Garment>()
  for (const piece of photos) {
    if (piece.art.kind === "photo" && !piece.hangerSrc)
      bySource.set(piece.art.src, piece)
  }
  const failedPieces = new Map<string, Garment>()
  const running = new Set<string>()
  for (const job of data) {
    if (!uuid(job.source_id) || !uuid(job.id)) continue
    const piece = bySource.get("/api/media/" + job.source_id)
    if (!piece) continue
    if (job.status === "running") running.add(piece.id)
    else failedPieces.set(job.id, piece)
  }
  const failed = status.failed.map((job) => ({
    ...job,
    garment: failedPieces.get(job.id),
  }))
  const retryIds = new Set(failed.map((job) => job.garment?.id))
  const waiting = [...bySource.values()]
    .filter((piece) => !retryIds.has(piece.id))
    .map((garment) => ({
      id: garment.id,
      name: garment.name,
      garment,
      running: running.has(garment.id),
    }))
  // A worker may have finished between the wardrobe and status reads.
  return {
    ...status,
    failed,
    completed,
    waiting:
      waiting.length === status.total - status.ready - failed.length
        ? waiting
        : undefined,
  }
}
