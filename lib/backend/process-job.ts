import { checked, database } from "./store.ts"
import { assetBytes, outfitImages, storeImage } from "./images.ts"
import type { StudioJob } from "./types.ts"
import { edit, extractGarments, PhotoIssue } from "./garment-scan.ts"
import {
  maintainSidePreviews,
  processSidePreview,
  reserveNextSidePreview,
  type SideJob,
} from "./side-views.ts"

type Job = {
  id: string
  owner_id: string
  kind: "extract" | "outfit_image"
  source_id: string
  outfit_id: string
}

async function work(job: Job) {
  const db = database()
  if (job.kind === "outfit_image") {
    const images = await outfitImages(job.owner_id, job.outfit_id)
    const result = await edit(
      images,
      "Create one editorial clothing flat lay on a neutral background. Include exactly the two referenced garments, retaining their details. No person, mannequin, text or extra pieces."
    )
    return [{ assetId: await storeImage(job.owner_id, "generated", result) }]
  }
  if (job.kind !== "extract") throw new Error("Unknown job type")
  const source = await assetBytes(job.owner_id, job.source_id)
  async function reportStage(
    scanStage: NonNullable<StudioJob["scan_stage"]>
  ): Promise<void> {
    const { error } = await db
      .from("ai_jobs")
      .update({ scan_stage: scanStage })
      .eq("id", job.id)
      .eq("status", "running")
    if (error)
      console.warn(
        "Could not report garment scan progress",
        job.id,
        error.message
      )
  }
  await reportStage("categorizing")
  const pieces = await extractGarments(source, () => reportStage("preparing"))
  return Promise.all(
    pieces.map(async ({ preview, ...piece }) => ({
      ...piece,
      scanVersion: 1,
      assetId: await storeImage(job.owner_id, "candidate", preview),
    }))
  )
}

export async function processNextJob(id?: string): Promise<boolean> {
  const db = database()
  const claim = id
    ? await db
        .from("ai_jobs")
        .update({ status: "running", started_at: new Date().toISOString() })
        .eq("status", "queued")
        .eq("id", id)
        .select("*")
    : await db.rpc("claim_studio_job")
  const jobs = checked(claim) as Job[]
  if (jobs.length) return processClaimedJob(jobs[0])
  return id ? false : processNextSidePreview()
}

export async function processNextSidePreview(): Promise<boolean> {
  await maintainSidePreviews().catch(() =>
    console.warn("Side view cleanup will retry.")
  )
  const job = await reserveNextSidePreview()
  return job ? processClaimedJob({ ...job, kind: "side_preview" }) : false
}

async function processClaimedJob(
  job: Job | (SideJob & { kind: "side_preview" })
): Promise<boolean> {
  let update
  try {
    if (job.kind === "side_preview") {
      await processSidePreview(job)
      return true
    }
    update = { status: "ready", results: await work(job) }
  } catch (error) {
    console.error(
      "AI job failed",
      job.id,
      error instanceof Error ? error.message : "unknown error"
    )
    update = {
      status: "failed",
      error:
        error instanceof PhotoIssue
          ? error.message
          : "The image could not be processed. You can start a new request.",
    }
  }
  const { error } = await database()
    .from("ai_jobs")
    .update(update)
    .eq("id", job.id)
    .eq("status", "running")
  if (error) throw error
  return true
}
