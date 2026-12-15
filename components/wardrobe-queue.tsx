"use client"

import { useEffect, useState, useTransition, type ReactElement } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  ArrowDown,
  GalleryHorizontal,
  Inbox,
  LoaderCircle,
  RotateCcw,
  ScanLine,
  Shirt,
} from "lucide-react"
import { GarmentReview } from "@/components/garment-review"
import { GarmentArt } from "@/components/studio-rack"
import {
  preparingSideViews,
  updateSideViews,
} from "@/components/wardrobe-upgrade"
import { message } from "@/lib/studio-client"
import type { StudioJob } from "@/lib/backend/types"
import type {
  SideViewItem,
  WardrobeUpgradeStatus,
} from "@/lib/backend/wardrobe-upgrade"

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

function RetrySideView({
  owner,
  job,
  label,
  onFinish,
}: {
  owner: string
  job: string
  label: string
  onFinish: () => void
}): ReactElement {
  const [busy, start] = useTransition()
  const [error, setError] = useState("")
  function retry(): void {
    setError("")
    start(async () => {
      try {
        await updateSideViews(owner, { action: "retry", job })
        start(onFinish)
      } catch (cause) {
        setError(message(cause))
      }
    })
  }
  return (
    <>
      <button
        type="button"
        aria-label={`Retry side view for ${label}`}
        disabled={busy}
        onClick={retry}
        className="ml-auto inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[#244fa9] hover:bg-[#edf2ff] focus-visible:outline-2 focus-visible:outline-[#245be0] disabled:opacity-60 motion-safe:transition-colors @max-[21rem]:px-1 @max-[21rem]:[&>svg]:hidden"
      >
        {busy ? (
          <LoaderCircle
            aria-hidden
            size={14}
            className="motion-safe:animate-spin"
          />
        ) : (
          <RotateCcw aria-hidden size={14} />
        )}
        {busy ? "Queuing…" : "Retry"}
      </button>
      {error && (
        <p role="alert" className="w-full text-xs text-red-800">
          {error}
        </p>
      )}
    </>
  )
}

type SideFilter = "failed" | "waiting" | "completed"

function SideViewProgress({
  status,
  reviews,
  onFinish,
}: {
  status: WardrobeUpgradeStatus
  reviews: number
  onFinish: () => void
}): ReactElement {
  const [filter, setFilter] = useState<SideFilter | null>(null)
  const { failed, ready, total } = status
  const queued = total - ready - failed.length
  const groups: {
    key: SideFilter
    label: string
    count: number
    items?: SideViewItem[]
  }[] = [
    {
      key: "failed",
      label: "Needs retry",
      count: failed.length,
      items: failed,
    },
    { key: "waiting", label: "In queue", count: queued, items: status.waiting },
    { key: "completed", label: "Ready", count: ready, items: status.completed },
  ]
  const active =
    groups.find((group) => group.key === filter && group.count) ??
    groups.find((group) => group.count)!
  return (
    <section aria-label="Side views" className="@container min-w-0">
      <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-x-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <GalleryHorizontal size={20} aria-hidden /> Side views
        </h2>
        <span role="status" className="text-sm text-neutral-600 tabular-nums">
          <strong className="font-semibold text-neutral-900">
            {ready} of {total}
          </strong>{" "}
          ready
          <span className="sr-only">
            , {queued} in queue, {failed.length} need retry
          </span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Side views ready"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={ready}
        className="h-1.5 overflow-hidden rounded-full bg-black/10"
      >
        <div
          className="h-full rounded-full bg-[#5079df] motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: (100 * ready) / total + "%" }}
        />
      </div>
      <div className="my-4 flex flex-wrap items-center justify-between gap-x-2">
        <div
          role="group"
          aria-label="Filter side views"
          className="inline-flex max-w-full flex-wrap gap-0.5 rounded-3xl bg-black/[.055] p-1"
        >
          {groups.map(({ key, label, count }) => (
            <button
              key={key}
              type="button"
              aria-pressed={active.key === key}
              disabled={!count}
              onClick={() => setFilter(key)}
              className="flex min-h-9 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-neutral-600 focus-visible:outline-2 focus-visible:outline-[#245be0] enabled:hover:text-black disabled:text-neutral-500 aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:shadow-sm @sm:px-4 @sm:text-sm"
            >
              {label} <span className="tabular-nums">{count}</span>
            </button>
          ))}
        </div>
        {reviews > 0 && (
          <a
            href="#queue-reviews"
            className="inline-flex min-h-11 items-center gap-1 rounded-md text-xs font-semibold text-[#244fa9] focus-visible:outline-2 lg:hidden"
          >
            Review {reviews}
            <ArrowDown size={14} aria-hidden />
          </a>
        )}
      </div>
      {active.key === "waiting" && (
        <p className="mb-4 text-sm text-neutral-600">
          You can leave this page. Pieces are processed one at a time.
        </p>
      )}
      {active.items?.length ? (
        <ul
          className={`grid gap-3 ${active.key === "completed" ? "@sm:grid-cols-2" : "grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-4"}`}
        >
          {active.items.map(({ id, name, garment, running }, index) => (
            <li
              key={id}
              className="flex min-w-0 flex-col rounded-2xl bg-white p-2 @sm:p-3"
            >
              <div className="grid h-32 place-items-center p-2 @sm:h-36">
                {garment?.hangerSrc ? (
                  <Image
                    unoptimized
                    width={1440}
                    height={720}
                    alt={`${name} on a hanger, front and side`}
                    src={garment.hangerSrc}
                    className="h-28 w-full object-contain @sm:h-32"
                  />
                ) : garment ? (
                  <GarmentArt
                    garment={garment}
                    priority="low"
                    className="h-28 w-full @sm:h-32"
                  />
                ) : (
                  <Shirt size={32} aria-hidden className="text-neutral-400" />
                )}
              </div>
              <div className="mt-auto flex min-h-11 flex-wrap items-center justify-between gap-x-1 pl-1.5 text-sm">
                <span className="min-w-0 font-medium wrap-anywhere">
                  {name}
                </span>
                {active.key === "failed" && (
                  <RetrySideView
                    owner={status.owner}
                    job={id}
                    label={`${name}, item ${index + 1} of ${failed.length}`}
                    onFinish={onFinish}
                  />
                )}
                {active.key === "waiting" && (
                  <span className="inline-flex items-center gap-1 text-xs text-neutral-600">
                    {running && (
                      <LoaderCircle
                        size={14}
                        aria-hidden
                        className="motion-safe:animate-spin"
                      />
                    )}
                    {running ? "Creating" : "Waiting"}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-neutral-600">
          Preview details are unavailable. Refresh to check again.
        </p>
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
  const showJobs = ready.length + pending.length + failed.length > 0
  const showSides = upgrade?.enabled && upgrade.total > 0
  if (!showJobs && !showSides)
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
    <div
      className={`grid grid-cols-1 items-start gap-8 ${showSides && showJobs ? "lg:grid-cols-[minmax(0,1.65fr)_minmax(22rem,1fr)] xl:gap-12" : "max-w-5xl"}`}
    >
      {showSides && (
        <SideViewProgress
          status={upgrade}
          reviews={ready.length}
          onFinish={onFinish}
        />
      )}
      {showJobs && (
        <div className="grid min-w-0 gap-8">
          {ready.length > 0 && (
            <section
              id="queue-reviews"
              tabIndex={-1}
              className="@container min-w-0 scroll-mt-4"
            >
              <h2 className="mb-3 flex min-h-9 items-center gap-2 text-xl font-semibold tracking-tight">
                <ScanLine aria-hidden size={20} />
                Ready to review
                <span className="ml-1 text-sm font-normal text-neutral-500 tabular-nums">
                  {ready.length}
                </span>
              </h2>
              <div className="grid max-w-lg items-start gap-4 @3xl:max-w-none @3xl:grid-cols-2">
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
      )}
    </div>
  )
}
