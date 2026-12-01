import type { PlannerEntry, PlannerOutfit } from "@/lib/planner"
import { asGarment } from "./studio"
import { checked, database } from "./store"

const outfitFields =
  "id,title,outfit_items(garments(id,name,slot,style,favorite,archived,catalog_key,asset_id))"
type OutfitRow = {
  id: string
  title: string
  outfit_items: { garments: Parameters<typeof asGarment>[0] }[]
}
function asOutfit(row: OutfitRow): PlannerOutfit {
  const pieces = row.outfit_items.map((item) => asGarment(item.garments))
  return {
    id: row.id,
    title: row.title,
    top: pieces.find((g) => g.slot === "top") ?? null,
    pants: pieces.find((g) => g.slot === "pants") ?? null,
  }
}
export async function plannerOutfits(owner: string): Promise<PlannerOutfit[]> {
  const db = database()
  const outfits: PlannerOutfit[] = []
  let after: string | undefined
  for (;;) {
    const query = db
      .from("outfits")
      .select(outfitFields)
      .eq("owner_id", owner)
      .eq("archived", false)
      .order("id")
      .limit(500)
    if (after) query.gt("id", after)
    const rows = checked(await query) as unknown as OutfitRow[]
    outfits.push(...rows.map(asOutfit))
    if (rows.length < 500)
      return outfits.sort((a, b) => a.title.localeCompare(b.title))
    after = rows[rows.length - 1].id
  }
}
export async function plannerEntries(
  owner: string,
  start: string,
  end: string
): Promise<PlannerEntry[]> {
  const rows = checked(
    await database()
      .from("outfit_days")
      .select("day,worn,outfits!inner(" + outfitFields + ")")
      .eq("owner_id", owner)
      .gte("day", start)
      .lte("day", end)
      .order("day")
  ) as unknown as {
    day: string
    worn: boolean
    outfits: OutfitRow
  }[]
  return rows.map((row) => ({
    day: row.day,
    worn: row.worn,
    outfit: asOutfit(row.outfits),
  }))
}
export async function latestPlannedDay(
  owner: string
): Promise<string | undefined> {
  return checked(
    await database()
      .from("outfit_days")
      .select("day")
      .eq("owner_id", owner)
      .order("day", { ascending: false })
      .limit(1)
  )[0]?.day
}
export async function lastWornDates(
  owner: string
): Promise<Record<string, string>> {
  const db = database()
  const dates: Record<string, string> = {}
  let before: string | undefined
  for (;;) {
    const query = db
      .from("outfit_days")
      .select("day,outfit_id")
      .eq("owner_id", owner)
      .eq("worn", true)
      .order("day", { ascending: false })
      .limit(500)
    if (before) query.lt("day", before)
    const rows = checked(await query)
    for (const row of rows) dates[row.outfit_id] ??= row.day
    if (rows.length < 500) return dates
    before = rows[rows.length - 1].day
  }
}
