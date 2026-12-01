import Image from "next/image"
import { Check, Shirt } from "lucide-react"
import type { ReactElement } from "react"
import type { StudioJob } from "@/lib/backend/types"

type Props = {
  photo: string
  job: StudioJob | null
  submitting: boolean
  paused: boolean
}

export function GarmentScanProgress({
  photo,
  job,
  submitting,
  paused,
}: Props): ReactElement {
  const stage = job?.status === "running" ? job.scan_stage : null
  const current = stage === "preparing" ? 2 : stage === "categorizing" ? 1 : 0
  const steps = [
    submitting
      ? "Sending photo"
      : job?.status === "queued"
        ? "Photo queued"
        : current === 0
          ? "Reading photo"
          : "Photo received",
    current === 1
      ? "Categorizing garments"
      : current === 2
        ? "Garments identified"
        : "Categorize garments",
    current === 2 ? "Preparing cutouts" : "Prepare cutouts",
  ]

  return (
    <div className="grid grid-cols-[minmax(5rem,0.85fr)_minmax(0,1fr)] items-center gap-4 sm:gap-6">
      <div
        aria-hidden="true"
        className="relative isolate grid h-[clamp(7rem,23dvh,12rem)] place-items-center overflow-hidden rounded-xl bg-[#e8e8e3]"
      >
        {photo ? (
          <Image
            src={photo}
            alt=""
            fill
            unoptimized
            className="object-contain"
          />
        ) : (
          <Shirt className="size-9 text-neutral-400" strokeWidth={1.25} />
        )}
        <div className="pointer-events-none absolute inset-2.5 overflow-hidden">
          {[
            "top-0 left-0 border-t-2 border-l-2",
            "top-0 right-0 border-t-2 border-r-2",
            "bottom-0 left-0 border-b-2 border-l-2",
            "bottom-0 right-0 border-b-2 border-r-2",
          ].map((corner) => (
            <span
              key={corner}
              className={`absolute size-2.5 border-white/90 drop-shadow-[0_0_1px_#0006] ${corner}`}
            />
          ))}
          {!paused && job?.status === "running" && (
            <div className="absolute inset-0 -translate-y-1/2 motion-safe:animate-garment-sweep">
              <div className="absolute inset-x-0 bottom-0 h-7 border-b-2 border-[#91b6ff] bg-linear-to-t from-[#527eff]/35 to-transparent" />
            </div>
          )}
        </div>
      </div>
      <ol className="min-w-0" aria-label="Scan progress">
        {steps.map((label, index) => (
          <li
            key={index}
            aria-current={index === current ? "step" : undefined}
            className="relative flex min-h-10 items-center gap-2.5 text-xs leading-tight sm:text-sm"
          >
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-2 h-full w-px bg-black/10"
              />
            )}
            <span
              aria-hidden="true"
              className={`relative grid size-[17px] shrink-0 place-items-center rounded-full ${index < current ? "bg-neutral-800 text-white" : index === current ? "border border-[#5377cf] bg-[#e4ecff]" : "border border-neutral-300 bg-[#fafaf7]"}`}
            >
              {index < current ? (
                <Check size={11} strokeWidth={3} />
              ) : index === current ? (
                <span className="size-1.5 rounded-full bg-[#4266be]" />
              ) : null}
            </span>
            <span
              className={
                index === current
                  ? "font-semibold text-neutral-950"
                  : "text-neutral-600"
              }
            >
              {label}
            </span>
          </li>
        ))}
      </ol>
      <p role="status" aria-atomic="true" className="sr-only">
        {paused ? "Scan updates paused." : steps[current]}
      </p>
    </div>
  )
}
