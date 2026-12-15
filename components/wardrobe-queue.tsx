"use client"

import { useEffect, useState, type ReactElement } from "react"
import { useRouter } from "next/navigation"
import { Inbox, LoaderCircle } from "lucide-react"
import { GarmentReview } from "@/components/garment-review"
import {
  preparingSideViews,
  updateSideViews,
} from "@/components/wardrobe-upgrade"
import { message } from "@/lib/studio-client"
import type { StudioJob } from "@/lib/backend/types"
import type { WardrobeUpgradeStatus } from "@/lib/backend/wardrobe-upgrade"

type QueueProps = {
  jobs: StudioJob[]
  upgrade?: WardrobeUpgradeStatus | null
}

export function WardrobeQueue({ jobs, upgrade }: QueueProps): ReactElement {
  const router = useRouter()
  const processing =
    preparingSideViews(upgrade) ||
    jobs.some((job) => job.status === "queued" || job.status === "running")
  useEffect(() => {
    if (!processing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) router.refresh()
    }, 4000)
    return () => window.clearInterval(timer)
  }, [processing, router])

  return (
    <QueueContents
      jobs={jobs}
      upgrade={upgrade}
      onFinish={() => router.refresh()}
    />
  )
}

function SideViewProgress({
  status,
  onFinish,
}: {
  status: WardrobeUpgradeStatus
  onFinish: () => void
}): ReactElement {
  const [retrying, setRetrying] = useState("")
  const [error, setError] = useState("")
  async function retry(job: string): Promise<void> {
    setRetrying(job)
    setError("")
    try {
      await updateSideViews(status.owner, { action: "retry", job })
      onFinish()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setRetrying("")
    }
  }
  return (
    <section className="max-w-2xl">
      <h2
        aria-live="polite"
        className="mb-2 text-xl font-semibold tracking-tight"
      >
        {status.ready} of {status.total} side views ready
      </h2>
      <progress
        aria-label="Side views ready"
        max={status.total}
        value={status.ready}
        className="block h-1.5 w-full overflow-hidden rounded-full accent-[#245be0]"
      />
      {preparingSideViews(status) && (
        <p className="mt-2 text-sm text-neutral-600">
          You can leave this page. We’ll keep working through your pieces in the
          background.
        </p>
      )}
      {status.failed.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold">
            Couldn’t create a side view
          </h3>
          <ul className="divide-y divide-black/8">
            {status.failed.map(({ id, name }) => (
              <li
                key={id}
                className="flex items-center justify-between gap-2 py-1 text-sm"
              >
                <span className="min-w-0 break-words">{name}</span>
                <button
                  type="button"
                  disabled={!!retrying}
                  onClick={() => void retry(id)}
                  aria-label={`Retry side view for ${name}`}
                  className="min-h-11 shrink-0 rounded-lg px-3 font-medium text-[#244fa9] hover:bg-black/5 focus-visible:outline-2 disabled:opacity-60"
                >
                  {retrying === id ? "Retrying…" : "Retry"}
                </button>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-800">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  )
}

export function QueueContents({
  jobs,
  upgrade,
  onFinish,
}: QueueProps & {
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
  const showSides = upgrade?.enabled && upgrade.total > 0
  if (!ready.length && !processing && !failed.length && !showSides)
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
      {showSides && <SideViewProgress status={upgrade} onFinish={onFinish} />}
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
