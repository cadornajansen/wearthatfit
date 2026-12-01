import type { Garment } from "@/lib/studio-wardrobe"

export type PlannerOutfit = {
  id: string
  title: string
  top: Garment | null
  pants: Garment | null
}
export type PlannerEntry = { day: string; outfit: PlannerOutfit; worn: boolean }
export type DraftPick = { day: string; outfitId: string; pinned: boolean }
export type DraftWeek = {
  entries: PlannerEntry[]
  lastWorn: Record<string, string>
  today: string
}
export type DayEdit = {
  day: string
  action: "set" | "wear" | "clear"
  expected: string | null
  outfitId: string | null
}
export type PlannerResult =
  { ok: true } | { ok: false; message: string; day?: string }

const dayLength = 86_400_000
const manilaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})
export function plannerToday(): string {
  return manilaDate.format(new Date())
}
export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value))
    return false
  const date = new Date(value)
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}
export function addDays(day: string, count: number): string {
  return new Date(Date.parse(day) + count * dayLength)
    .toISOString()
    .slice(0, 10)
}
export function mondayOf(day: string): string {
  return addDays(day, -((new Date(day).getUTCDay() + 6) % 7))
}
export function firstDraftWeek(today: string): string {
  const monday = mondayOf(today)
  return today >= addDays(monday, 5) ? addDays(monday, 7) : monday
}
export function shiftMonth(day: string, offset: number): string {
  const target = new Date(day.slice(0, 7) + "-01")
  target.setUTCMonth(target.getUTCMonth() + offset + 1, 0)
  target.setUTCDate(Math.min(Number(day.slice(8)), target.getUTCDate()))
  return target.toISOString().slice(0, 10)
}
export function monthGrid(day: string): string[] {
  const first = day.slice(0, 7) + "-01"
  const start = mondayOf(first)
  const last = addDays(shiftMonth(first, 1), -1)
  const end = addDays(mondayOf(last), 6)
  const count = 1 + (Date.parse(end) - Date.parse(start)) / dayLength
  return Array.from({ length: count }, (_, index) => addDays(start, index))
}
export function dayLabel(
  day: string,
  options: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat("en-PH", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(day))
}

/** Rank only saved looks. Existing plans and pinned picks also count as neighbors. */
export function suggestWeek(
  monday: string,
  weekends: boolean,
  week: DraftWeek,
  outfits: PlannerOutfit[],
  previous: DraftPick[] = [],
  random: () => number = Math.random
): DraftPick[] {
  if (!outfits.length) return []
  const days = Array.from({ length: weekends ? 7 : 5 }, (_, i) =>
    addDays(monday, i)
  )
  const occupied = new Map(
    week.entries.map((entry) => [entry.day, entry.outfit])
  )
  const open = days.filter((day) => day >= week.today && !occupied.has(day))
  const byId = new Map(outfits.map((outfit) => [outfit.id, outfit]))
  const picks = new Map<string, DraftPick>()
  for (const pick of previous) {
    const outfit = byId.get(pick.outfitId)
    if (open.includes(pick.day) && pick.pinned && outfit) {
      picks.set(pick.day, pick)
      occupied.set(pick.day, outfit)
    }
  }
  const uses = new Map<string, number>()
  for (const day of days) {
    const outfit = occupied.get(day)
    if (outfit) uses.set(outfit.id, (uses.get(outfit.id) ?? 0) + 1)
  }
  for (const day of open) {
    if (picks.has(day)) continue
    const neighbors = [
      occupied.get(addDays(day, -1))?.top?.id,
      occupied.get(addDays(day, 1))?.top?.id,
    ]
    const [choice] = outfits
      .map((outfit) => ({
        outfit,
        uses: uses.get(outfit.id) ?? 0,
        clashes: outfit.top
          ? neighbors.filter((id) => outfit.top?.id === id).length
          : 0,
        lastWorn: week.lastWorn[outfit.id] ?? "",
        unchanged: Number(
          previous.some(
            (pick) => pick.day === day && pick.outfitId === outfit.id
          )
        ),
        tie: random(),
      }))
      .sort(
        (a, b) =>
          a.uses - b.uses ||
          a.clashes - b.clashes ||
          a.lastWorn.localeCompare(b.lastWorn) ||
          a.unchanged - b.unchanged ||
          a.tie - b.tie
      )
    picks.set(day, { day, outfitId: choice.outfit.id, pinned: false })
    occupied.set(day, choice.outfit)
    uses.set(choice.outfit.id, choice.uses + 1)
  }
  return open.map((day) => picks.get(day)!)
}
