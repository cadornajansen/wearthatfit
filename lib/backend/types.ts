import type { Fit, Garment, Slot, Style } from "@/lib/studio-wardrobe"
export type PieceDetails = { name: string; slot: Slot; style: Exclude<Style,"All"> }
export type Candidate = PieceDetails & { assetId: string }
export type JobResult = { assetId: string; name?: string; slot?: Slot; style?: Exclude<Style,"All"> }
export type StudioJob = {id:string;kind:"extract"|"outfit_image";outfit_id:string|null;status:"queued"|"running"|"ready"|"failed";results:JobResult[];error:string|null;reviewed_at:string|null}
export type SavedOutfit = Fit & {id:string; parent:string|null}
export type MoodFields = {title:string;palette:string;silhouette:string;stylingNotes:string}
export type PostSnapshot = {title:string;pieces:PieceDetails[]} & Partial<Omit<MoodFields,"title">>
export type PublicPost = {id:string;author_id:string;cover_asset_id:string;thumbnail_id:string;caption:string;published_snapshot:PostSnapshot;parent_post_id:string|null;published_at:string;profiles:{handle:string;display_name:string}}
export type StudioData = {wardrobe:Garment[]; saved:SavedOutfit[]; jobs:StudioJob[]; handle:string; userId:string; reference:PublicPost|null; initialFit:Fit}
