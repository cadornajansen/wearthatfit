import Link from "next/link"

export function PlannerEntrySummary({
  entry,
}: {
  entry?: { outfits: { title: string }; worn: boolean } | null
}) {
  return (
    <p className="mb-2 text-sm text-neutral-600">
      {entry
        ? entry.outfits.title + (entry.worn ? " · Worn" : "")
        : "No outfit planned"}
    </p>
  )
}

export function PlannerFeedback({
  notice,
  emptyLibrary,
  emptyWeek,
}: {
  notice: boolean
  emptyLibrary: boolean
  emptyWeek: boolean
}) {
  return (
    <>
      {notice && (
        <p role="alert" className="mb-3">
          Your change could not be saved. Check the outfit and your plan, then
          try again.
        </p>
      )}
      {emptyLibrary && (
        <Link href="/studio" className="underline">
          Save your first outfit in Studio
        </Link>
      )}
      {emptyWeek && (
        <p className="text-sm text-neutral-600">
          You have no saved outfits in this week.
        </p>
      )}
    </>
  )
}
