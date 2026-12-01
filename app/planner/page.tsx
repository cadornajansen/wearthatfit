import type { ReactElement } from "react"
import {
  PlannerPreview,
  PlannerWorkspace,
} from "@/components/planner-workspace"
import { WorkspaceHeader } from "@/components/workspace-header"
import { requireViewer } from "@/lib/backend/auth"
import {
  latestPlannedDay,
  plannerEntries,
  plannerOutfits,
} from "@/lib/backend/planner"
import { studioPlan } from "@/lib/backend/plans"
import { workspaceProfile } from "@/lib/backend/studio"
import { monthGrid, plannerToday, validDay } from "@/lib/planner"

export const metadata = { title: "Outfit planner", robots: { index: false } }

export default async function Planner({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; week?: string; notice?: string }>
}): Promise<ReactElement> {
  const query = await searchParams
  const requested = validDay(query.day)
    ? query.day
    : validDay(query.week)
      ? query.week
      : undefined
  const user = await requireViewer(
    requested ? "/planner?day=" + requested : "/planner"
  )
  const [profile, plan] = await Promise.all([
    workspaceProfile(user),
    studioPlan(user.id),
  ])
  const lastDay = plan.pro ? undefined : await latestPlannedDay(user.id)
  const today = plannerToday()
  const selected = requested ?? lastDay ?? today
  const dates = monthGrid(selected)
  const canRead = plan.pro || Boolean(lastDay)
  const [outfits, entries] = await Promise.all([
    plan.pro ? plannerOutfits(user.id) : [],
    canRead ? plannerEntries(user.id, dates[0], dates[dates.length - 1]) : [],
  ])
  return (
    <div className="min-h-dvh bg-[#f6f6f3] text-[#22251f] lg:flex lg:h-dvh lg:min-h-0 lg:flex-col lg:overflow-hidden">
      <WorkspaceHeader profile={profile} activePath="/planner" />
      <main className="mx-auto w-full max-w-[94rem] px-3 pt-6 pb-8 sm:px-6 sm:pt-8 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden lg:px-10">
        {query.notice && (
          <p role="alert" className="mb-3 text-sm">
            Your last change couldn’t be saved. Check the date and try again.
          </p>
        )}
        {canRead ? (
          <PlannerWorkspace
            initialDay={selected}
            today={today}
            editable={plan.pro}
            outfits={outfits}
            entries={entries}
          />
        ) : (
          <>
            <h1 className="text-4xl font-semibold tracking-tight">
              Outfit planner
            </h1>
            <PlannerPreview today={today} />
          </>
        )}
      </main>
    </div>
  )
}
