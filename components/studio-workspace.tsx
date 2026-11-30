"use client"

import { playStudioSound } from "@/lib/studio-sound"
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
  deleteFit,
  readSavedFits,
  studioWardrobe,
  saveFit,
  type Fit,
  type Garment,
  type Slot,
  type Style,
} from "@/lib/studio-wardrobe"

const starterFit: Fit = {
  top: studioWardrobe.find((piece) => piece.slot === "top")!,
  pants: studioWardrobe.find((piece) => piece.slot === "pants")!,
}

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
  onShowHeader,
}: {
  onShowHeader?: () => void
}): ReactElement {
  const [style, setStyle] = useState<Style>("All")
  const [fit, setFit] = useState<Fit>(starterFit)
  const positions = useRef<Record<Slot, number>>({ top: 0, pants: 0 })
  const reportPosition = useCallback((slot: Slot, value: number): void => {
    positions.current[slot] = value
  }, [])
  const [roll, setRoll] = useState<RemixRoll | null>(null)
  const [locks, setLocks] = useState({ top: false, pants: false })
  const [addedItems, setAddedItems] = useState<Garment[]>([])
  const [savedFits, setSavedFits] = useState<Fit[]>([])
  const [storageError, setStorageError] = useState("")
  const [announcement, setAnnouncement] = useState("")

  useEffect(() => {
    function refresh(): void {
      try {
        setSavedFits(readSavedFits())
        setStorageError("")
      } catch {
        setStorageError(
          "Saved fits are unavailable in this browser. You can still use the racks."
        )
      }
    }
    refresh()
    window.addEventListener("storage", refresh)
    return () => window.removeEventListener("storage", refresh)
  }, [])

  // A saved photo becomes a rack item again when its fit is restored after reload.
  const pieces = [
    ...studioWardrobe,
    ...savedFits.flatMap((pair) =>
      [pair.top, pair.pants].filter((piece) => piece.art.kind === "photo")
    ),
    ...addedItems,
    fit.top,
    fit.pants,
  ]
  const wardrobe = Array.from(
    new Map(pieces.map((piece) => [piece.id, piece])).values()
  )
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

  function save(): void {
    try {
      setSavedFits(saveFit(fit))
      playStudioSound("save")
      setStorageError("")
      setAnnouncement("Fit saved on this device.")
    } catch {
      setStorageError(
        "This browser couldn’t save the fit. Check that local storage is enabled and has space."
      )
    }
  }

  function removeSavedFit(pair: Fit): void {
    try {
      setSavedFits(deleteFit(pair))
      playStudioSound("remove")
      setStorageError("")
      setAnnouncement(
        `Removed ${pair.top.name} and ${pair.pants.name} from saved fits.`
      )
    } catch {
      setStorageError("Couldn�t delete this saved fit. Try again.")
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
    setFit(pair)
    setAnnouncement(`Restored ${pair.top.name} and ${pair.pants.name}.`)
  }

  return (
    <div className="relative grid h-full min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,19.5rem)] lg:grid-rows-[minmax(0,1fr)] lg:gap-7 xl:gap-9">
      <div className="@container/wardrobe flex min-h-0 min-w-0 flex-col">
        <div className="relative z-40 mb-2 grid shrink-0 grid-cols-[1fr_auto] items-center gap-x-1.5 gap-y-2 @min-[45rem]/wardrobe:grid-cols-[1fr_minmax(0,1.25fr)_1fr] @min-[45rem]/wardrobe:gap-3">
          <div className="flex items-center gap-1.5 max-[399px]:gap-1 sm:gap-2 max-[399px]:[&>button]:gap-1.5 max-[399px]:[&>button]:px-2">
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
            <button
              type="button"
              onClick={remix}
              disabled={!canRemix}
              aria-describedby={canRemix ? undefined : "remix-hint"}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#20211e] bg-[linear-gradient(120deg,#ffffff08,transparent_50%),linear-gradient(#41423f,#292a27_49%,#242522_51%,#191a18)] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_#747570,inset_0_-1px_0_#121310,0_2px_3px_#0002] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#245be0] active:translate-y-px active:shadow-[inset_0_2px_4px_#0009] disabled:opacity-55 sm:px-5"
            >
              <Shuffle size={16} aria-hidden="true" /> Remix
            </button>
            <StudioAddItem onAdd={addItem} />
          </div>
          <StudioOutfitHeading fit={fit} />
          <div className="col-start-2 row-start-1 justify-self-end @min-[45rem]/wardrobe:col-start-3">
            <StudioStyleFilter style={style} onChange={selectStyle} />
          </div>
        </div>
        {!canRemix && (
          <p id="remix-hint" className="mb-3 text-sm text-[#5c6059]">
            Unlock a piece in Settings to remix this fit.
          </p>
        )}
        <div className="[container-type:size] relative isolate grid min-h-0 flex-1 grid-rows-[minmax(0,42fr)_minmax(0,58fr)] overflow-x-clip overflow-y-visible after:pointer-events-none after:absolute after:inset-0 after:z-30 after:bg-[linear-gradient(to_right,#f6f6f4,transparent_19%,transparent_81%,#f6f6f4)]">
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
      </div>
      <StudioControls
        fit={fit}
        savedFits={savedFits}
        locks={locks}
        onLock={(slot) =>
          setLocks((current) => ({ ...current, [slot]: !current[slot] }))
        }
        onDelete={removeSavedFit}
        onSave={save}
        onRestore={restore}
        storageError={storageError}
      />
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </div>
  )
}
