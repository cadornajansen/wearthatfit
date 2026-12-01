"use server"

import { revalidatePath } from "next/cache"
import { requireViewer } from "@/lib/backend/auth"
import { plannerEntries, lastWornDates } from "@/lib/backend/planner"
import { studioPlan } from "@/lib/backend/plans"
import { database, uuid } from "@/lib/backend/store"
import {
  addDays,
  dayLabel,
  mondayOf,
  plannerToday,
  validDay,
  type DayEdit,
  type DraftWeek,
  type PlannerResult,
} from "@/lib/planner"

export async function readDraftWeek(week: string): Promise<DraftWeek> {
  const user = await requireViewer("/planner")
  if (
    !validDay(week) ||
    mondayOf(week) !== week ||
    !(await studioPlan(user.id)).pro
  ) {
    throw new Error("This week is unavailable.")
  }
  const [entries, lastWorn] = await Promise.all([
    plannerEntries(user.id, addDays(week, -1), addDays(week, 7)),
    lastWornDates(user.id),
  ])
  return { entries, lastWorn, today: plannerToday() }
}
export async function savePlanner(
  week: string | null,
  changes: DayEdit[]
): Promise<PlannerResult> {
  const user = await requireViewer("/planner")
  const validWeek = week === null || (validDay(week) && mondayOf(week) === week)
  if (
    !validWeek ||
    !Array.isArray(changes) ||
    !changes.length ||
    changes.length > (week ? 7 : 1) ||
    changes.some(
      (change) =>
        !change ||
        !validDay(change.day) ||
        !["wear", "clear", "set"].includes(change.action) ||
        (change.expected !== null && !uuid(change.expected)) ||
        (change.action === "set" && !uuid(change.outfitId))
    ) ||
    new Set(changes.map((change) => change.day)).size !== changes.length
  ) {
    return { ok: false, message: "Choose a valid date and saved outfit." }
  }
  const { error } = await database().rpc("save_planner_days", {
    p_owner: user.id,
    p_week: week,
    p_changes: changes,
  })
  if (!error) {
    revalidatePath("/planner")
    return { ok: true }
  }
  const day = validDay(error.details) ? error.details : undefined
  const label = day
    ? dayLabel(day, { month: "short", day: "numeric" })
    : "This date"
  if (error.code === "P4103")
    return {
      ok: false,
      day,
      message:
        label +
        " changed in your calendar." +
        (week
          ? " Your other picks are still here."
          : " Check the updated outfit."),
    }
  if (error.code === "P4104")
    return {
      ok: false,
      day,
      message:
        "The saved outfit for " +
        label +
        " is unavailable. Choose another look.",
    }
  if (error.code === "P4101")
    return {
      ok: false,
      message:
        "Planning requires Pro or Influencer. Your history is still available.",
    }
  if (error.code === "P4102")
    return { ok: false, day, message: "Check the date and try again." }
  console.error("Planner save failed", error.code)
  return { ok: false, message: "Couldn’t save your plan. Please try again." }
}
