import type { User } from "@supabase/supabase-js"
import { hasUploadAgreement } from "./auth"
import {
  studioWardrobe,
  legacyWardrobe,
  type Garment,
} from "@/lib/studio-wardrobe"
import { checked, database } from "./store"
import type {
  PublicPost,
  StudioData,
  StudioJob,
  SavedOutfit,
  WorkspaceProfile,
} from "./types"

export const catalog = [...studioWardrobe, ...legacyWardrobe]
const catalogMap = new Map(catalog.map((g) => [g.id, g]))
type GarmentRow = {
  favorite: boolean
  archived: boolean
  id: string
  catalog_key: string | null
  asset_id: string | null
  side_asset_id?: string | null
  name: string
  slot: Garment["slot"]
  style: Garment["style"]
}
export function asGarment(row: GarmentRow): Garment {
  const sample = row.catalog_key ? catalogMap.get(row.catalog_key) : undefined
  const art = row.catalog_key
    ? sample?.art
    : { kind: "photo" as const, src: "/api/media/" + row.asset_id }
  if (!art) throw new Error("Unknown sample garment")
  return {
    favorite: row.favorite,
    archived: row.archived,
    id: row.id,
    name: row.name,
    style: row.style,
    slot: row.slot,
    art,
    hangerSrc:
      sample?.hangerSrc ??
      (row.side_asset_id ? "/api/media/" + row.side_asset_id : undefined),
  }
}
export async function workspaceProfile(user: User): Promise<WorkspaceProfile> {
  const db = database()
  const generatedHandle = "wear_" + user.id.replaceAll("-", "").slice(0, 24)
  const query = () =>
    db
      .from("profiles")
      .select(
        "handle,display_name,bio,avatar_id,setup_complete,wardrobe_onboarding_pending"
      )
      .eq("id", user.id)
      // A profile can be created between reads during the same server render.
      .abortSignal(new AbortController().signal)
      .maybeSingle()
  let result = await query()
  if (!result.error && !result.data) {
    const { error } = await db
      .from("profiles")
      .upsert(
        {
          id: user.id,
          handle: generatedHandle,
          display_name: generatedHandle,
          wardrobe_onboarding_pending: true,
        },
        { onConflict: "id", ignoreDuplicates: true }
      )
    if (error) throw error
    result = await query()
  }
  const row = checked(result)
  const googleName = user.user_metadata?.full_name
  return {
    handle: row.handle,
    displayName: row.display_name,
    avatarId: row.avatar_id,
    wardrobeOnboardingPending: row.wardrobe_onboarding_pending,
    setup: row.setup_complete
      ? null
      : {
          handle: row.handle === generatedHandle ? "" : row.handle,
          display_name:
            row.display_name === generatedHandle
              ? typeof googleName === "string"
                ? googleName.slice(0, 60)
                : ""
              : row.display_name,
          bio: row.bio,
        },
  }
}
export async function catalogGarment(
  owner: string,
  key: string
): Promise<Garment> {
  const piece = catalogMap.get(key)
  if (!piece) throw new Error("Unknown sample piece")
  const db = database()
  checked(
    await db
      .from("garments")
      .upsert(
        {
          owner_id: owner,
          catalog_key: key,
          name: piece.name,
          slot: piece.slot,
          style: piece.style,
        },
        { onConflict: "owner_id,catalog_key", ignoreDuplicates: true }
      )
      .select("id")
  )
  const row = checked(
    await db
      .from("garments")
      .select("*")
      .eq("owner_id", owner)
      .eq("catalog_key", key)
      .single()
  )
  return asGarment(row as GarmentRow)
}
export const postFields =
  "id,author_id,caption,cover_asset_id,thumbnail_id,published_snapshot,parent_post_id,published_at,profiles!posts_author_id_fkey(handle,display_name)"
export async function livePost(id: string): Promise<PublicPost | null> {
  const { data, error } = await database()
    .from("posts")
    .select(postFields)
    .eq("id", id)
    .is("withdrawn_at", null)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as unknown as PublicPost | null
}

async function loadGarmentRows(owner: string): Promise<GarmentRow[]> {
  const db = database()
  const pageSize = 500
  const pieces = new Map<string, GarmentRow>()
  let last: GarmentRow | undefined
  for (;;) {
    const query = db
      .from("garments")
      // asGarment also handles older databases without side_asset_id.
      .select("*")
      .eq("owner_id", owner)
      .order("name")
      .order("id")
      .limit(pageSize)

    if (last) {
      // PostgREST's quoted filters escape backslashes and double quotes.
      const name = '"' + last.name.replace(/["\\]/g, "\\$&") + '"'
      query.or(`name.gt.${name},and(name.eq.${name},id.gt.${last.id})`)
    }
    const page = checked(await query) as GarmentRow[]
    for (const row of page) pieces.set(row.id, row)
    if (page.length < pageSize) return Array.from(pieces.values())
    last = page[page.length - 1]
  }
}

export async function loadStudio(
  user: User,
  reference: PublicPost | null,
  sample: string[]
): Promise<StudioData> {
  const profile = await workspaceProfile(user)
  const selected = await Promise.all(
    sample.map((key) => catalogGarment(user.id, key))
  )
  const db = database()
  const [garmentRows, fits, jobs] = await Promise.all([
    loadGarmentRows(user.id),
    db
      .from("outfits")
      .select(
        "id,title,favorite,remixed_from_post_id,outfit_items(garment_id,slot)"
      )
      .eq("owner_id", user.id)
      .eq("archived", false)
      .order("created_at", { ascending: false }),
    db
      .from("ai_jobs")
      .select(
        "id,kind,source_id,outfit_id,status,scan_stage,results,error,reviewed_at"
      )
      .eq("owner_id", user.id)
      .in("kind", ["extract", "outfit_image"])
      .order("created_at", { ascending: false })
      .limit(100),
  ])
  const ownedCatalogKeys = new Set(garmentRows.map((row) => row.catalog_key))
  const allPieces = garmentRows.map(asGarment)
  const byId = new Map(allPieces.map((g) => [g.id, g]))
  const saved: SavedOutfit[] = checked(fits).map((f) => {
    const parts = f.outfit_items.map((i) => byId.get(i.garment_id)!)
    return {
      title: f.title,
      favorite: f.favorite,
      id: f.id,
      parent: f.remixed_from_post_id,
      top: parts.find((g) => g.slot === "top")!,
      pants: parts.find((g) => g.slot === "pants")!,
    }
  })
  const wardrobe = allPieces.filter((item) => !item.archived)
  const initial = (slot: Garment["slot"]) =>
    selected.find((item) => item.slot === slot && !item.archived) ??
    wardrobe.find((item) => item.slot === slot)
  const top = initial("top"),
    pants = initial("pants")
  return {
    wardrobe,
    canImportStarterSamples: studioWardrobe.some(
      (piece) => !ownedCatalogKeys.has(piece.id)
    ),
    saved,
    jobs: checked(jobs) as StudioJob[],
    ...profile,
    userId: user.id,
    uploadTermsAccepted: hasUploadAgreement(user),
    reference,
    initialFit: top && pants ? { top, pants } : null,
  }
}
