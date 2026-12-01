"use client"

import { playStudioSound } from "@/lib/studio-sound"
import Image from "next/image"
import { Minimize, Shuffle } from "lucide-react"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react"

import { StudioAddItem } from "@/components/studio-add-item"
import { StudioControls } from "@/components/studio-controls"
import { StudioOutfitHeading } from "@/components/studio-outfit-heading"
import { StudioRack } from "@/components/studio-rack"
import { StudioStyleFilter } from "@/components/studio-style-filter"
import { wrap, type RemixRoll } from "@/hooks/use-rack-scroll"
import {
  type Fit,
  type Garment,
  type Slot,
  type Style,
} from "@/lib/studio-wardrobe"

import type { StudioData, SavedOutfit } from "@/lib/backend/types"
import { message, studioAction } from "@/lib/studio-client"

function rackFor(wardrobe: Garment[], slot: Slot, style: Style): Garment[] {
  return wardrobe.filter(
    (piece) => piece.slot === slot && (style === "All" || piece.style === style)
  )
}

function nextRollStop(
  choices: Garment[],
  selected: Garment,
  visiblePosition: number,
  direction: 1 | -1
): number {
  // One or two stops keeps a half-second roll readable, even in a large wardrobe.
  const next = Math.round(visiblePosition) + direction
  const stops = [next, next + direction].filter(
    (stop) => choices[wrap(stop, choices.length)].id !== selected.id
  )
  return stops[Math.floor(Math.random() * stops.length)]
}

export function StudioWorkspace({
  data,
  onShowHeader,
}: {
  data: StudioData & { initialFit: Fit }
  onShowHeader?: () => void
}): ReactElement {
  const [style, setStyle] = useState<Style>("All")
  const [fit, setFit] = useState<Fit>(data.initialFit)
  const positions = useRef<Record<Slot, number>>({ top: 0, pants: 0 })
  const reportPosition = useCallback((slot: Slot, value: number): void => {
    positions.current[slot] = value
  }, [])
  const [roll, setRoll] = useState<RemixRoll | null>(null)
  const [locks, setLocks] = useState({ top: false, pants: false })
  const [addedItems, setAddedItems] = useState<Garment[]>([])
  const [savedFits, setSavedFits] = useState<SavedOutfit[]>(data.saved)
  const [storageError, setStorageError] = useState("")
  const [announcement, setAnnouncement] = useState("")

  const [parent, setParent] = useState<string | null>(
    data.reference?.id ?? null
  )
  const wardrobe = [
    ...new Map(
      [...data.wardrobe, ...addedItems].map((g) => [g.id, g])
    ).values(),
  ]
  const tops = rackFor(wardrobe, "top", style)
  const pants = rackFor(wardrobe, "pants", style)
  const canRemix =
    (!locks.top && tops.length > 1) || (!locks.pants && pants.length > 1)

  const previousMatch = useRef([fit.top.id, fit.pants.id])
  const topIndex = tops.findIndex((piece) => piece.id === fit.top.id)
  const pantsIndex = pants.findIndex((piece) => piece.id === fit.pants.id)
  useEffect(() => {
    const [oldTop, oldPants] = previousMatch.current
    if (oldTop === fit.top.id && oldPants === fit.pants.id) return
    previousMatch.current = [fit.top.id, fit.pants.id]
    let frame: number
    function checkLanding(): void {
      const { top, pants: bottom } = positions.current
      if (
        Number.isInteger(top) &&
        wrap(top, tops.length) === topIndex &&
        Number.isInteger(bottom) &&
        wrap(bottom, pants.length) === pantsIndex
      ) {
        playStudioSound("match")
      } else {
        frame = requestAnimationFrame(checkLanding)
      }
    }
    frame = requestAnimationFrame(checkLanding)
    return () => cancelAnimationFrame(frame)
  }, [
    fit.top.id,
    fit.pants.id,
    pants.length,
    pantsIndex,
    tops.length,
    topIndex,
  ])

  function selectStyle(next: Style): void {
    setRoll(null)
    setStyle(next)
    if (next === "All") return
    setFit({
      top: fit.top.style === next ? fit.top : rackFor(wardrobe, "top", next)[0],
      pants:
        fit.pants.style === next
          ? fit.pants
          : rackFor(wardrobe, "pants", next)[0],
    })
  }

  function selectPiece(piece: Garment): void {
    setRoll(null)
    setFit((current) => ({ ...current, [piece.slot]: piece }))
    setAnnouncement(`${piece.name} selected.`)
  }

  function remix(): void {
    playStudioSound("remix")
    const top =
      locks.top || tops.length < 2
        ? null
        : nextRollStop(tops, fit.top, positions.current.top, 1)
    const bottom =
      locks.pants || pants.length < 2
        ? null
        : nextRollStop(pants, fit.pants, positions.current.pants, -1)
    const pair: Fit = {
      top: top === null ? fit.top : tops[wrap(top, tops.length)],
      pants: bottom === null ? fit.pants : pants[wrap(bottom, pants.length)],
    }
    setRoll({ start: performance.now(), targets: { top, pants: bottom } })
    setFit(pair)
    setAnnouncement(`Remixed to ${pair.top.name} and ${pair.pants.name}.`)
  }

  function addItem(piece: Garment): void {
    setAddedItems((current) => [...current, piece])
    if (style !== "All" && piece.style !== style) setStyle("All")
    selectPiece(piece)
  }

  async function save(): Promise<void> {
    try {
      const { id } = await studioAction<{ id: string }>("save", {
        top: fit.top.id,
        pants: fit.pants.id,
        parent,
      })
      setSavedFits((rows) => [
        {
          ...fit,
          parent,
          id,
          title: fit.top.name + " + " + fit.pants.name,
          favorite: false,
        },
        ...rows.filter((r) => r.id !== id),
      ])
      setAnnouncement("Fit saved to your wardrobe.")
      setStorageError("")
      playStudioSound("save")
    } catch (error) {
      setStorageError(message(error))
    }
  }
  async function removeSavedFit(pair: Fit): Promise<void> {
    try {
      const { id } = pair as SavedOutfit
      await studioAction("remove", { outfit: id })
      setSavedFits((rows) => rows.filter((r) => r.id !== id))
      setStorageError("")
      playStudioSound("remove")
    } catch (error) {
      setStorageError(message(error))
    }
  }
  function restore(pair: Fit): void {
    playStudioSound("restore")
    setRoll(null)
    if (
      style !== "All" &&
      (pair.top.style !== style || pair.pants.style !== style)
    )
      setStyle("All")
    setParent((pair as SavedOutfit).parent)
    setFit(pair)
    setAnnouncement(`Restored ${pair.top.name} and ${pair.pants.name}.`)
  }

  const remixButton = (
    <button
      type="button"
      onClick={remix}
      disabled={!canRemix}
      aria-describedby={canRemix ? undefined : "remix-hint"}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#20211e] bg-[linear-gradient(120deg,#ffffff08,transparent_50%),linear-gradient(#41423f,#292a27_49%,#242522_51%,#191a18)] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_#747570,inset_0_-1px_0_#121310,0_2px_3px_#0002] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#245be0] active:translate-y-px active:shadow-[inset_0_2px_4px_#0009] disabled:opacity-55 sm:px-5"
    >
      <Shuffle size={16} aria-hidden="true" /> Remix
    </button>
  )

  return (
    <div className="relative grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,19.5rem)] lg:grid-rows-[minmax(0,1fr)] lg:gap-7 xl:gap-9">
      <div className="@container/wardrobe col-start-1 row-start-1 min-h-0 min-w-0">
        <div className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto_auto_minmax(0,1fr)_auto] items-center gap-x-1.5 @min-[45rem]/wardrobe:grid-cols-[1fr_minmax(0,1.25fr)_1fr] @min-[45rem]/wardrobe:gap-x-3">
          <div className="relative z-40 col-start-1 row-start-1 flex items-center gap-1.5 max-[399px]:gap-1 sm:gap-2 max-[399px]:[&>button]:gap-1.5 max-[399px]:[&>button]:px-2">
            {onShowHeader && (
              <button
                type="button"
                autoFocus
                onClick={onShowHeader}
                aria-label="Show studio header"
                title="Show studio header"
                className="grid min-h-11 w-8 shrink-0 place-items-center rounded-lg hover:bg-black/5 focus-visible:outline-2"
              >
                <Minimize size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="relative z-40 col-start-2 row-start-1 justify-self-end @min-[45rem]/wardrobe:col-start-3">
            <StudioStyleFilter
              available={(["All", "Formal", "Streetwear"] as const).filter(
                (value) =>
                  rackFor(wardrobe, "top", value).length &&
                  rackFor(wardrobe, "pants", value).length
              )}
              style={style}
              onChange={selectStyle}
            />
          </div>
          {data.reference && parent === data.reference.id && (
            <aside className="col-span-full row-start-3 mt-2 flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm">
              <Image
                unoptimized
                width={48}
                height={48}
                alt="Original outfit"
                src={"/api/media/" + data.reference.thumbnail_id}
              />
              <div>
                <a className="underline" href={"/p/" + parent}>
                  {data.reference.published_snapshot.title}
                </a>{" "}
                by @{data.reference.profiles.handle}
                <p>
                  {[
                    data.reference.published_snapshot.palette,
                    data.reference.published_snapshot.silhouette,
                    data.reference.published_snapshot.stylingNotes,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </aside>
          )}
          {!canRemix && (
            <p
              id="remix-hint"
              className="col-span-full row-start-4 mt-2 text-sm text-[#5c6059]"
            >
              Unlock a piece in Settings to remix this fit.
            </p>
          )}
          <div className="[container-type:size] relative isolate col-span-full row-start-5 mt-2 grid min-h-0 grid-rows-[minmax(0,42fr)_minmax(0,58fr)] self-stretch overflow-x-clip overflow-y-visible after:pointer-events-none after:absolute after:inset-0 after:z-30 after:bg-[linear-gradient(to_right,#f6f6f4,transparent_19%,transparent_81%,#f6f6f4)]">
            <StudioRack
              slot="top"
              garments={tops}
              selected={fit.top}
              reportPosition={reportPosition}
              roll={roll}
              locked={locks.top}
              onSelect={selectPiece}
            />
            <StudioRack
              slot="pants"
              garments={pants}
              selected={fit.pants}
              reportPosition={reportPosition}
              roll={roll}
              locked={locks.pants}
              onSelect={selectPiece}
            />
          </div>
          <StudioOutfitHeading fit={fit} />
        </div>
      </div>
      <div className="contents lg:col-start-2 lg:row-start-1 lg:flex lg:min-h-0 lg:flex-col lg:gap-3">
        <div
          className={`relative z-40 col-start-1 row-start-1 flex w-fit items-center gap-1.5 self-start max-[399px]:gap-1 sm:gap-2 lg:order-last lg:grid lg:w-full lg:shrink-0 lg:grid-cols-2 max-[399px]:[&_button[aria-haspopup=dialog]]:px-2 ${onShowHeader ? "max-lg:ml-10" : ""}`}
        >
          <span className="contents lg:hidden max-[399px]:[&>button]:gap-1.5 max-[399px]:[&>button]:px-2">
            {remixButton}
          </span>
          <StudioAddItem
            userId={data.userId}
            uploadTermsAccepted={data.uploadTermsAccepted}
            resumeJob={data.jobs.find(
              (j) =>
                j.kind === "extract" && !j.reviewed_at && j.status !== "failed"
            )}
            onAdd={addItem}
          />
          <span className="hidden lg:contents">{remixButton}</span>
        </div>
        <StudioControls
          fit={fit}
          savedFits={savedFits}
          isSaved={savedFits.some(
            (f) =>
              f.top.id === fit.top.id &&
              f.pants.id === fit.pants.id &&
              f.parent === parent
          )}
          locks={locks}
          onLock={(slot) =>
            setLocks((current) => ({ ...current, [slot]: !current[slot] }))
          }
          onDelete={removeSavedFit}
          onSave={save}
          onRestore={restore}
          storageError={storageError}
        />
      </div>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
