import {
  FitSaveButton,
  SaveError,
  type FitSaveState,
} from "@/components/fit-save-feedback"
import { fitKey, type SaveFailure } from "@/hooks/use-saved-fits"
import { motion, useReducedMotion } from "motion/react"
import { playStudioSound } from "@/lib/studio-sound"
import {
  Bookmark,
  Trash2,
  Check,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react"
import { useEffect, useRef, useState, type ReactElement } from "react"

import type { SavedOutfit } from "@/lib/backend/types"
import type { Slot } from "@/lib/studio-wardrobe"
import { GarmentArt } from "@/components/studio-rack"

type ControlsProps = {
  currentId?: string
  saveState: FitSaveState
  isPending: (row: SavedOutfit) => boolean
  savedFits: SavedOutfit[]
  locks: Record<Slot, boolean>
  onLock: (slot: Slot) => void
  onDelete: (fit: SavedOutfit) => void
  onSave: () => void
  onRestore: (fit: SavedOutfit) => void
  failures: SaveFailure[]
  onRetry: (change: SaveFailure["change"]) => void
}

const darkFocus =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#aecaff]"

export function StudioControls({
  currentId,
  saveState,
  isPending,
  savedFits,
  locks,
  onLock,
  onDelete,
  onSave,
  onRestore,
  failures,
  onRetry,
}: ControlsProps): ReactElement {
  const [expanded, setExpanded] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const reducedMotion = useReducedMotion()
  const [visibleRows, setVisibleRows] = useState<ReadonlySet<string>>(new Set())
  const rowIds = savedFits.map((row) => fitKey(row, row.parent)).join("|")

  useEffect(() => {
    const root = list.current
    if (!root) return
    const visible = new Set<string>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLLIElement).dataset.fitId!
          if (
            entry.isIntersecting &&
            entry.intersectionRect.height > 0 &&
            entry.intersectionRect.width > 0
          )
            visible.add(id)
          else visible.delete(id)
        }
        setVisibleRows(new Set(visible))
      },
      { root, rootMargin: "52px 0px", threshold: 0 }
    )
    // Keep every row and keyboard control available. Mount images within one row of the scrollport.
    for (const row of root.children) observer.observe(row)
    return () => observer.disconnect()
  }, [rowIds])

  return (
    <div className="relative col-start-1 row-start-2 h-14 min-h-0 lg:flex lg:h-auto lg:flex-col">
      <aside
        aria-labelledby="fit-controls-title"
        onKeyDown={(event) => {
          if (
            event.key === "Escape" &&
            expanded &&
            toggle.current?.offsetWidth
          ) {
            setExpanded(false)
            toggle.current.focus()
          }
        }}
        className="absolute inset-x-0 bottom-0 isolate z-20 flex max-h-[90dvh] flex-col overflow-clip rounded-[1.4rem] border border-[#111210] bg-linear-to-br from-[#363735] via-[#232422] to-[#191a19] p-1 text-[#fafaf7] shadow-[inset_0_1px_0_#5c5d59,inset_0_-2px_1px_#111210,0_9px_22px_-13px_#17191785] lg:static lg:max-h-full lg:p-1.5"
      >
        <div className="flex min-h-0 flex-col rounded-[1.05rem] border border-white/7 bg-[linear-gradient(125deg,#ffffff03,transparent_48%)] px-4 shadow-[0_1px_1px_#0005] lg:px-5 lg:pt-5 lg:pb-3">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="fit-controls-title"
              className="grow text-[1.4rem] leading-none font-medium tracking-[-0.05em]"
            >
              <span className="hidden lg:inline">Fit controls</span>
              <button
                type="button"
                ref={toggle}
                aria-expanded={expanded}
                aria-controls="fit-controls-body"
                onClick={() => {
                  playStudioSound(expanded ? "fold" : "open")
                  setExpanded(!expanded)
                }}
                className={`flex min-h-11 w-full items-center justify-between rounded-lg text-sm font-medium tracking-normal lg:hidden ${darkFocus}`}
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal size={16} aria-hidden="true" /> Fit
                  controls
                </span>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={expanded ? "" : "rotate-180"}
                />
              </button>
            </h2>
            <span
              aria-hidden="true"
              className="hidden h-2.5 w-9 rounded-xs bg-[repeating-linear-gradient(90deg,#121310_0_2px,#454643_2px_3px,transparent_3px_5px)] lg:block"
            />
          </div>
          <div
            id="fit-controls-body"
            className={`${expanded ? "flex" : "hidden"} min-h-0 flex-col pb-2 lg:flex lg:pb-0`}
          >
            <div className="mt-4">
              <FitSaveButton state={saveState} onClick={onSave} />
            </div>
            {failures.map(({ change, reason }) => (
              <SaveError
                key={change.key}
                text={`${change.row.title} · ${reason}`}
                retry={() => onRetry(change)}
              />
            ))}
            <section
              aria-labelledby="saved-fits-title"
              className="mt-6 flex min-h-0 flex-col border-t border-white/12 pt-4"
            >
              <div className="mb-2.5 flex items-center justify-between">
                <h3 id="saved-fits-title" className="text-sm font-medium">
                  Saved fits
                </h3>
                <span className="font-mono text-[0.67rem] text-[#b4b6ae]">
                  {String(savedFits.length).padStart(2, "0")}
                </span>
              </div>
              <div className="flex min-h-0 flex-col overflow-clip rounded-xl border border-black/35 bg-[#181917] shadow-[inset_0_1px_4px_#0005,0_1px_0_#ffffff0d]">
                {savedFits.length === 0 ? (
                  <EmptySavedFits />
                ) : (
                  <ul
                    ref={list}
                    className="max-h-[18rem] min-h-0 [scrollbar-width:thin] [scrollbar-color:#666761_transparent] space-y-1 overflow-y-auto overscroll-contain p-1.5"
                  >
                    {savedFits.map((pair) => {
                      const current = pair.id === currentId
                      const key = fitKey(pair, pair.parent)
                      const pending = isPending(pair)
                      return (
                        <motion.li
                          key={key}
                          data-fit-id={key}
                          initial={
                            pending && !reducedMotion
                              ? { y: -8, opacity: 0 }
                              : false
                          }
                          animate={{ y: 0, opacity: 1 }}
                          transition={{ duration: 0.24, ease: "easeOut" }}
                          className="group/fit flex items-center rounded-lg focus-within:bg-white/7 hover:bg-white/7"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onRestore(pair)
                              if (toggle.current?.offsetWidth) {
                                setExpanded(false)
                                toggle.current.focus()
                              }
                            }}
                            disabled={pair.top.archived || pair.pants.archived}
                            title={
                              pair.top.archived || pair.pants.archived
                                ? "A piece in this outfit was removed from your rack"
                                : pair.title
                            }
                            aria-label={`Open fit: ${pair.top.name} and ${pair.pants.name}`}
                            aria-pressed={current}
                            className={`flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left ${darkFocus}`}
                          >
                            <span className="flex h-10 w-14 shrink-0 items-center justify-center">
                              {visibleRows.has(key) && (
                                <>
                                  <GarmentArt
                                    garment={pair.top}
                                    thumbnail
                                    className="w-7"
                                  />
                                  <GarmentArt
                                    garment={pair.pants}
                                    thumbnail
                                    className="w-5"
                                  />
                                </>
                              )}
                            </span>
                            <span className="min-w-0 grow leading-snug">
                              <span className="block truncate text-xs font-medium">
                                {pair.title}
                              </span>
                              <span className="block truncate text-[0.7rem] text-[#b4b5af]">
                                {pair.pants.name}
                              </span>
                            </span>
                            {current && (
                              <Check
                                size={14}
                                aria-hidden="true"
                                className="shrink-0"
                              />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete saved fit: ${pair.top.name} and ${pair.pants.name}`}
                            disabled={pending}
                            onClick={() => onDelete(pair)}
                            className={`mr-1 grid size-9 shrink-0 place-items-center rounded-md text-[#bfc0b9] group-focus-within/fit:opacity-100 group-hover/fit:opacity-100 hover:bg-white/10 hover:text-white motion-safe:transition-opacity [@media(hover:hover)]:opacity-0 ${darkFocus}`}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </motion.li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </section>
            <section className="mt-3 shrink-0 border-t border-white/12 pt-1.5">
              <button
                type="button"
                aria-expanded={settingsOpen}
                aria-controls="studio-settings"
                onClick={() => {
                  playStudioSound(settingsOpen ? "fold" : "open")
                  setSettingsOpen(!settingsOpen)
                }}
                className={`flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-1 text-sm font-medium [&::-webkit-details-marker]:hidden ${darkFocus}`}
              >
                <SlidersHorizontal size={15} aria-hidden="true" /> Settings{" "}
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={`ml-auto text-[#b4b6af] motion-safe:transition-transform motion-safe:duration-300 ${settingsOpen ? "rotate-180" : ""}`}
                />
              </button>
              <div
                id="studio-settings"
                inert={!settingsOpen}
                className={`grid motion-safe:transition-[grid-template-rows,opacity] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(.22,1,.36,1)] ${settingsOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
              >
                <div className="min-h-0 overflow-hidden">
                  <p className="py-1 text-xs leading-relaxed text-[#c3c5bc]">
                    Keep a piece in place when you remix.
                  </p>
                  {(["top", "pants"] as const).map((slot) => (
                    <label
                      key={slot}
                      className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-white/7 text-sm"
                    >
                      Lock {slot}
                      <span className="relative grid size-5 place-items-center">
                        <input
                          type="checkbox"
                          checked={locks[slot]}
                          onChange={() => {
                            playStudioSound(locks[slot] ? "unlock" : "lock")
                            onLock(slot)
                          }}
                          className={`peer absolute inset-0 size-full cursor-pointer appearance-none rounded-md bg-[#41423f] shadow-[inset_0_2px_4px_#0009] checked:bg-[#bed0ea] motion-safe:transition-colors ${darkFocus}`}
                        />
                        <Check
                          size={14}
                          strokeWidth={3}
                          aria-hidden="true"
                          className="pointer-events-none relative scale-75 text-[#212932] [stroke-dasharray:24] [stroke-dashoffset:24] peer-checked:scale-100 peer-checked:[stroke-dashoffset:0] motion-safe:transition-[scale,stroke-dashoffset] motion-safe:duration-200"
                        />
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      </aside>
    </div>
  )
}

export function EmptySavedFits(): ReactElement {
  return (
    <div className="flex min-h-0 flex-col items-center justify-center gap-2 px-3 py-5 text-center">
      <Bookmark
        size={19}
        strokeWidth={1.3}
        aria-hidden="true"
        className="text-[#92948c]"
      />
      <p className="text-xs text-[#bbbbb4]">
        Your saved fits will appear here.
      </p>
    </div>
  )
}
