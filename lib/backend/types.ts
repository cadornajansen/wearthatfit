import type { Fit, Garment, Slot, Style } from "@/lib/studio-wardrobe"
export type PieceDetails = {
  name: string
  slot: Slot
  style: Exclude<Style, "All">
}
export type Candidate = PieceDetails & { assetId: string }
export type JobResult = {
  scanVersion?: number
  assetId: string
  name?: string
  slot?: Slot
  style?: Exclude<Style, "All">
}
export type StudioJob = {
  id: string
  kind: "extract" | "outfit_image"
  source_id: string | null
  outfit_id: string | null
  status: "queued" | "running" | "ready" | "failed"
  scan_stage: "categorizing" | "preparing" | null
  results: JobResult[]
  error: string | null
  reviewed_at: string | null
}
export type SavedOutfit = Fit & {
  id: string
  parent: string | null
  title: string
  favorite: boolean
}
export type MoodFields = {
  title: string
  palette: string
  silhouette: string
  stylingNotes: string
}
export type PostSnapshot = { title: string; pieces: PieceDetails[] } & Partial<
  Omit<MoodFields, "title">
>
export type PublicPost = {
  id: string
  author_id: string
  cover_asset_id: string
  thumbnail_id: string
  caption: string
  published_snapshot: PostSnapshot
  parent_post_id: string | null
  published_at: string
  profiles: { handle: string; display_name: string }
}
export type ProfileFields = {
  handle: string
  display_name: string
  bio: string
}
export type WorkspaceProfile = {
  handle: string
  displayName: string
  avatarId: string | null
  wardrobeOnboardingPending: boolean
  setup: ProfileFields | null
}
export type StudioData = WorkspaceProfile & {
  wardrobe: Garment[]
  canImportStarterSamples: boolean
  saved: SavedOutfit[]
  jobs: StudioJob[]
  userId: string
  uploadTermsAccepted: boolean
  reference: PublicPost | null
  initialFit: Fit | null
}
