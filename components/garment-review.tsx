"use client"
import { useStudioServices } from "@/components/studio-services"
import Image from "next/image"
import { GarmentImage } from "@/components/garment-image"
import { Pencil } from "lucide-react"
import { useState, type FormEvent, type ReactElement } from "react"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { message } from "@/lib/studio-client"
import type { Candidate, StudioJob } from "@/lib/backend/types"
import type { Garment } from "@/lib/studio-wardrobe"

export const scanButton =
  "min-h-11 rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-neutral-800 disabled:opacity-45"

export function GarmentReview({
  job,
  onFinish,
}: {
  job: StudioJob
  onFinish: (pieces: Garment[]) => void
}): ReactElement {
  const { studioAction, mediaUrl } = useStudioServices()
  const [pieces, setPieces] = useState(() =>
    job.results.flatMap((r) =>
      r.scanVersion === 1 && r.name && r.slot && r.style
        ? [
            {
              assetId: r.assetId,
              name: r.name,
              slot: r.slot,
              style: r.style,
              keep: true,
            },
          ]
        : []
    )
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const selected = pieces.filter((p) => p.keep)
  const update = (
    id: string,
    patch: Partial<Pick<Candidate, "name" | "style">> & { keep?: boolean }
  ) =>
    setPieces((all) =>
      all.map((p) => (p.assetId === id ? { ...p, ...patch } : p))
    )
  async function finish(event: FormEvent, discard = false): Promise<void> {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError("")
    try {
      const saved = await studioAction<Garment[]>("review", {
        job: job.id,
        pieces: discard
          ? []
          : selected.map(({ assetId, name, slot, style }) => ({
              assetId,
              name: name.trim(),
              slot,
              style,
            })),
      })
      onFinish(saved)
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      onSubmit={finish}
      className="grid gap-3 [@media(max-height:450px)]:gap-1"
    >
      {job.source_id && (
        <a
          href={mediaUrl(job.source_id)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit items-center gap-2 rounded-md text-xs text-neutral-600 underline-offset-4 hover:underline focus-visible:outline-2"
        >
          <Image
            alt=""
            src={mediaUrl(job.source_id)}
            width={24}
            height={24}
            unoptimized
            className="size-6 rounded object-cover"
          />
          View original photo <span aria-hidden="true">↗</span>
        </a>
      )}
      {pieces.length === 0 && (
        <p className="text-sm">
          Choose a new scan to review this photo with the current garment
          checks.
        </p>
      )}
      {pieces.length > 0 && (
        <div
          className={pieces.length === 1 ? "grid" : "grid grid-cols-2 gap-2.5"}
        >
          {pieces.map((piece) => (
            <fieldset key={piece.assetId} disabled={busy} className="min-w-0">
              <label className="group relative grid cursor-pointer gap-1 overflow-hidden rounded-2xl bg-[#eeefeb] p-2.5 text-xs font-medium focus-within:ring-2 focus-within:ring-blue-600">
                <span className="flex items-center justify-between gap-1">
                  {piece.slot === "top" ? "Top" : "Pants"}
                  <input
                    type="checkbox"
                    checked={piece.keep}
                    className="size-4 accent-neutral-900"
                    onChange={(e) =>
                      update(piece.assetId, { keep: e.target.checked })
                    }
                  />
                </span>
                <GarmentImage
                  src={mediaUrl(piece.assetId)}
                  slot={piece.slot}
                  className={`h-[clamp(4rem,18dvh,9.5rem)] w-full transition-[opacity,scale] duration-200 motion-reduce:transition-none [@media(max-height:450px)]:h-12 ${piece.keep ? "opacity-100 motion-safe:group-hover:scale-[1.025]" : "scale-95 opacity-40"}`}
                />
              </label>
              <div className="mt-2 grid gap-1">
                <label className="flex min-w-0 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 focus-within:border-neutral-500">
                  <span className="sr-only">Name for {piece.slot}</span>
                  <input
                    disabled={!piece.keep}
                    required
                    maxLength={60}
                    value={piece.name}
                    onChange={(e) =>
                      update(piece.assetId, { name: e.target.value })
                    }
                    className="h-9 w-full min-w-0 bg-transparent text-sm font-medium outline-none disabled:opacity-45"
                  />
                  <Pencil
                    size={12}
                    aria-hidden="true"
                    className="shrink-0 text-neutral-500"
                  />
                </label>
                <Select
                  value={piece.style}
                  disabled={!piece.keep || busy}
                  onValueChange={(style) => {
                    if (style === "Formal" || style === "Streetwear")
                      update(piece.assetId, { style })
                  }}
                >
                  <SelectTrigger
                    aria-label={"Style for " + piece.slot}
                    className="w-full rounded-lg bg-transparent px-2.5 text-xs text-neutral-600 hover:bg-black/5"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent
                    alignItemWithTrigger={false}
                    align="start"
                    className="min-w-0 rounded-xl"
                  >
                    <SelectItem value="Streetwear">Streetwear</SelectItem>
                    <SelectItem value="Formal">Formal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </fieldset>
          ))}
        </div>
      )}
      <p role="alert" className="text-sm text-red-700 empty:hidden">
        {error}
      </p>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={(e) => void finish(e, true)}
          className="min-h-11 px-2 text-sm text-neutral-600"
        >
          Discard
        </button>
        {pieces.length > 0 && (
          <button
            disabled={
              busy || !selected.length || selected.some((p) => !p.name.trim())
            }
            className={scanButton}
          >
            {busy
              ? "Saving…"
              : "Add " +
                selected.length +
                (selected.length === 1 ? " item" : " items")}
          </button>
        )}
      </div>
    </form>
  )
}
