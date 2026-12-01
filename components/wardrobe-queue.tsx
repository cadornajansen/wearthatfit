"use client"

import { useEffect, type ReactElement } from "react"
import { useRouter } from "next/navigation"
import { Inbox, LoaderCircle } from "lucide-react"
import { GarmentReview } from "@/components/garment-review"
import type { StudioJob } from "@/lib/backend/types"

export function WardrobeQueue({ jobs }: { jobs: StudioJob[] }): ReactElement {
  const router = useRouter()
  const processing = jobs.some(
    (job) => job.status === "queued" || job.status === "running"
  )
  useEffect(() => {
    if (!processing) return
    const timer = window.setInterval(() => router.refresh(), 4000)
    return () => window.clearInterval(timer)
  }, [processing, router])

  return <QueueContents jobs={jobs} onFinish={() => router.refresh()} />
}

export function QueueContents({
  jobs,
  onFinish,
}: {
  jobs: StudioJob[]
  onFinish: () => void
}): ReactElement {
  const pending = jobs.filter(
    (job) => job.status === "queued" || job.status === "running"
  )
  const ready = jobs.filter(
    (job) =>
      job.kind === "extract" && job.status === "ready" && !job.reviewed_at
  )
  const failed = jobs.filter(
    (job) => job.status === "failed" && !job.reviewed_at
  )
  const processing = pending.length > 0
  if (!ready.length && !processing && !failed.length)
    return (
      <section className="grid max-w-xl justify-items-center gap-2 rounded-2xl border border-black/8 bg-white px-5 py-12 text-center">
        <Inbox aria-hidden="true" className="mb-1 text-neutral-500" />
        <h2 className="text-lg font-semibold">Your queue is clear</h2>
        <p className="text-sm text-neutral-600">
          Photos you scan in Studio will appear here for review.
        </p>
      </section>
    )
  return (
    <div className="grid max-w-5xl gap-8">
      {ready.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold tracking-tight">
            Ready to review{" "}
            <span className="text-neutral-500">{ready.length}</span>
          </h2>
          <div className="grid items-start gap-4 md:grid-cols-2">
            {ready.map((job) => (
              <div
                key={job.id}
                className="rounded-2xl border border-black/8 bg-white p-4 sm:p-5"
              >
                <GarmentReview job={job} onFinish={onFinish} />
              </div>
            ))}
          </div>
        </section>
      )}
      {[
        { title: "In progress", items: pending },
        { title: "Couldn’t process", items: failed },
      ].map(
        ({ title, items }) =>
          items.length > 0 && (
            <section key={title} className="max-w-2xl">
              <h2 className="mb-3 text-xl font-semibold tracking-tight">
                {title}
              </h2>
              <ul className="divide-y divide-black/8 rounded-2xl border border-black/8 bg-white px-4">
                {items.map((job) => (
                  <li
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm"
                  >
                    <span className="font-medium">
                      {job.kind === "extract"
                        ? "Garment scan"
                        : "Outfit flat lay"}
                    </span>
                    <span className="flex items-center gap-2 text-neutral-600">
                      {job.status === "running" && (
                        <LoaderCircle
                          aria-hidden="true"
                          size={15}
                          className="motion-safe:animate-spin"
                        />
                      )}
                      {job.status === "failed"
                        ? job.error || "Processing failed"
                        : job.status === "queued"
                          ? "Waiting to start"
                          : job.scan_stage === "preparing"
                            ? "Preparing cutouts"
                            : "Processing photo"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )
      )}
    </div>
  )
}
