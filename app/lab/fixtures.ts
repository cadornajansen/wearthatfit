import type { StudioData, StudioJob, SavedOutfit } from "@/lib/backend/types"
import { studioWardrobe } from "@/lib/studio-wardrobe"
import type { Membership } from "@/components/studio-plan-summary"
import type { ContextType } from "react"
import type { StudioServices } from "@/components/studio-services"

export const photo = "/moods/court-blue.webp"
export const expiry = "2027-01-01T12:00:00Z"
export const profile = { display_name: "Jules", handle: "jules", bio: "" }
export const outfit: SavedOutfit = {
  id: "sample-fit",
  title: "Grey hoodie + washed jeans",
  top: studioWardrobe[0],
  pants: studioWardrobe[3],
  parent: null,
  favorite: false,
}
export const emptyStudio: StudioData = {
  handle: profile.handle,
  displayName: profile.display_name,
  avatarId: null,
  setup: null,
  wardrobeOnboardingPending: false,
  wardrobe: [],
  canImportStarterSamples: true,
  saved: [],
  jobs: [],
  userId: "sample",
  uploadTermsAccepted: false,
  reference: null,
  initialFit: null,
}

export function membership(
  tier: "free" | "pro" | "influencer",
  founder = false
): Membership {
  return {
    pricing: { currency: "usd", offerActive: false, endsAt: null },
    plan: {
      tier,
      billingTier: founder ? "free" : tier,
      pro: tier !== "free",
      canUseLaunchOffer: false,
      founderPassExpiresAt: founder ? expiry : null,
      founderWelcomePending: founder,
      start: "2026-12-02T12:00:00Z",
      reset: expiry,
      slots: tier === "influencer" ? null : tier === "pro" ? 50 : 5,
      concurrency: tier === "free" ? 1 : 3,
      allowance: tier === "free" ? 10 : tier === "pro" ? 1000 : 5000,
      used: 2,
      reserved: 1,
    },
  }
}

export type ScanExample =
  | "agreement"
  | "upload"
  | "sending"
  | "queued"
  | "reading"
  | "categorizing"
  | "preparing"
  | "paused"
  | "failed"
  | "review"

export function scanState(stage: ScanExample) {
  const status =
    stage === "review"
      ? "ready"
      : stage === "failed"
        ? "failed"
        : stage === "queued"
          ? "queued"
          : "running"
  const job: StudioJob = {
    id: stage,
    kind: "extract",
    source_id: "source",
    outfit_id: null,
    reviewed_at: null,
    status,
    scan_stage:
      stage === "categorizing" || stage === "preparing" ? stage : null,
    error:
      stage === "failed"
        ? "We couldn’t identify a garment in this photo."
        : null,
    results: [outfit.top, outfit.pants].map((piece) => ({
      scanVersion: 1,
      assetId: piece.id,
      name: piece.name,
      slot: piece.slot,
      style: piece.style,
    })),
  }
  const waiting = [
    "queued",
    "reading",
    "categorizing",
    "preparing",
    "paused",
  ].includes(stage)
  return {
    job,
    waiting,
    scanning: waiting || stage === "sending",
    busy: stage === "sending",
    needsAgreement: stage === "agreement",
    review: stage === "review",
    error:
      stage === "paused"
        ? "Connection interrupted. Checking again shortly."
        : "",
  }
}

export const services: ContextType<typeof StudioServices> = {
  mediaUrl(id) {
    const piece = studioWardrobe.find((piece) => piece.id === id)
    return piece && piece.art.kind !== "sheet" ? piece.art.src : photo
  },
  async uploadImage() {
    return "sample-upload"
  },
  async studioAction<T>(
    action: string,
    fields: Record<string, unknown>
  ): Promise<T> {
    if (action === "profile" && fields.handle === "taken")
      throw new Error("This handle is already in use.")
    const result =
      action === "review"
        ? []
        : action === "preview"
          ? { cover: "cover", thumb: "thumb", signature: "sample" }
          : action === "publish"
            ? { id: "sample-post" }
            : {}
    return Response.json(result).json() as Promise<T>
  },
  async request(input, init) {
    if (input === "/api/jobs") return Response.json({ id: "sample-job" })
    if (input === "/checkout") {
      const { action } = JSON.parse(String(init?.body))
      return Response.json(
        action === "confirm"
          ? { kind: "scheduled" }
          : {
              kind: "scheduled-quote",
              amount: 900,
              currency: "usd",
              effectiveAt: expiry,
            }
      )
    }
    throw new Error("This action is unavailable in the lab.")
  },
}
