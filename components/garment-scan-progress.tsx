import { Shirt } from "lucide-react"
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
  let status = "Reading photo"
  if (paused) status = "Scan updates paused"
  else if (submitting) status = "Sending photo"
  else if (job?.status === "queued") status = "Photo queued"
  else if (stage === "categorizing") status = "Categorizing garments"
  else if (stage === "preparing") status = "Preparing cutouts"

  return (
    <div className="mt-2 grid gap-3">
      <div
        aria-hidden="true"
        className="relative isolate grid h-(--scan-height) w-full place-items-center overflow-hidden rounded-2xl bg-[#e8e8e3] [--scan-height:clamp(7rem,36dvh,17rem)]"
      >
        {photo ? (
          <div className="relative grid w-fit max-w-full overflow-hidden">
            {/* The private photo's intrinsic dimensions also size the scan overlay. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt=""
              decoding="async"
              className="block h-auto max-h-(--scan-height) w-auto max-w-full"
            />
            {!submitting && !paused && job?.status === "running" && (
              <div className="pointer-events-none absolute inset-0 hidden motion-safe:block motion-safe:animate-garment-sweep">
                <div className="absolute inset-x-0 bottom-0 h-[18%] max-h-12 bg-linear-to-t from-sky-300/30 via-sky-200/10 to-transparent">
                  <div className="absolute inset-0 bg-[repeating-linear-gradient(to_top,rgba(210,242,255,.38)_0_1px,transparent_1px_4px)] mask-[linear-gradient(to_top,black,transparent)]" />
                </div>
                <div className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-sky-300 via-white to-sky-300 shadow-[0_0_3px_1px_#89caff,0_0_9px_2px_#4694ff80] before:absolute before:bottom-0 before:left-0 before:h-[3px] before:w-1.5 before:bg-white after:absolute after:right-0 after:bottom-0 after:h-[3px] after:w-1.5 after:bg-white" />
              </div>
            )}
          </div>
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
        </div>
      </div>
      <p
        role="status"
        aria-atomic="true"
        className="flex items-center gap-2.5 text-sm font-medium text-neutral-900"
      >
        <span
          aria-hidden="true"
          className={`ml-1 size-2 shrink-0 rounded-full ring-4 ${paused ? "bg-neutral-500 ring-neutral-200" : "bg-[#4266be] ring-[#e4ecff]"}`}
        />
        {status}
      </p>
    </div>
  )
}
