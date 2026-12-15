import { makeHangingViews } from "./garment-scan.ts"
import { assetBytes, storeSideImage } from "./images.ts"
import { checked, database, uuid } from "./store.ts"

export type SideJob = { id: string; owner_id: string; source_id: string }
type SideLimits = { p_cost: number; p_daily: number; p_budget: number }

function sideLimits(): SideLimits | null {
  const limits = {
    p_cost: Number(process.env.AI_SIDE_PREVIEW_MAX_CENTS),
    p_daily: Number(process.env.AI_SIDE_PREVIEW_DAILY_LIMIT),
    p_budget: Number(process.env.AI_DAILY_BUDGET_CENTS),
  }
  if (
    process.env.WARDROBE_SIDE_VIEWS !== "true" ||
    !uuid(process.env.WARDROBE_SIDE_OWNER_ID) ||
    !Object.values(limits).every(
      (n) => Number.isInteger(n) && n > 0 && n <= 2_147_483_647
    ) ||
    limits.p_cost > limits.p_budget
  )
    return null
  return limits
}

export function sideViewsEnabled(owner?: string): boolean {
  return (
    sideLimits() !== null &&
    (owner === undefined || owner === process.env.WARDROBE_SIDE_OWNER_ID)
  )
}

// The worker has several lanes. Only poll for additional work once per
// interval when all existing user-initiated jobs have already been claimed.
let nextPoll = 0
export async function reserveNextSidePreview(): Promise<SideJob | null> {
  const limits = sideLimits()
  if (!limits || Date.now() < nextPoll) return null
  nextPoll = Date.now() + 2_000
  const { data, error } = await database().rpc(
    "reserve_next_side_preview",
    limits
  )
  if (error) throw error
  if (data === null) return null
  if (!uuid(data.id) || !uuid(data.owner_id) || !uuid(data.source_id))
    throw new Error("Invalid side view job")
  return { id: data.id, owner_id: data.owner_id, source_id: data.source_id }
}

export async function processSidePreview(job: SideJob): Promise<void> {
  if (!sideViewsEnabled(job.owner_id)) throw new Error("Side views are disabled")
  const db = database()
  async function checkPermission(): Promise<void> {
    const allowed = checked(
      await db.rpc("can_process_side_preview", { p_job: job.id })
    )
    if (!sideViewsEnabled(job.owner_id) || allowed !== true)
      throw new Error("Side view is no longer requested")
  }
  const front = await assetBytes(job.owner_id, job.source_id)
  const hangingViews = await makeHangingViews(front, checkPermission)
  // Mark the attempt before Storage, including the case where upload succeeds
  // but its response is lost. The finish RPC clears this flag atomically.
  checked(
    await db
      .from("ai_jobs")
      .update({ side_has_file: true })
      .eq("id", job.id)
      .eq("status", "running")
      .select("id")
      .single()
  )
  const asset = await storeSideImage(job.owner_id, job.id, hangingViews)
  // A false result means the garment or permission changed during processing.
  // The database already marked that attempt failed and queued it for cleanup.
  checked(
    await db.rpc("finish_side_preview", { p_job: job.id, p_asset: asset })
  )
}

async function removeSideFile(
  job: Pick<SideJob, "id" | "owner_id">
): Promise<void> {
  const db = database()
  const path = `${job.owner_id}/garment_side/${job.id}.webp`
  // The garment foreign key prevents deleting a successfully linked asset.
  const removed = await db
    .from("assets")
    .delete()
    .eq("owner_id", job.owner_id)
    .eq("kind", "garment_side")
    .eq("object_path", path)
  if (removed.error) throw removed.error
  const file = await db.storage.from("studio").remove([path])
  if (file.error) throw file.error
  const cleared = await db
    .from("ai_jobs")
    .update({ side_has_file: false })
    .eq("id", job.id)
    .eq("status", "failed")
  if (cleared.error) throw cleared.error
}

let nextCleanup = 0
export async function maintainSidePreviews(): Promise<void> {
  if (!sideViewsEnabled() || Date.now() < nextCleanup) return
  nextCleanup = Date.now() + 60_000
  const failed = checked(
    await database()
      .from("ai_jobs")
      .select("id,owner_id")
      .eq("kind", "side_preview")
      .eq("status", "failed")
      .eq("side_has_file", true)
      .order("created_at")
      .limit(10)
  )
  for (const job of failed) {
    await removeSideFile(job).catch(() =>
      console.warn("Side view cleanup will retry.", job.id)
    )
  }
}
