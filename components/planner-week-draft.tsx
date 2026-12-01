"use client"

import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Pin,
  Shuffle,
  X,
} from "lucide-react"
import Link from "next/link"
import {
  useEffect,
  useEffectEvent,
  useState,
  type ReactElement,
  type RefObject,
} from "react"
import { readDraftWeek, savePlanner } from "@/app/planner/actions"
import {
  addDays,
  dayLabel,
  firstDraftWeek,
  mondayOf,
  suggestWeek,
  type DraftPick,
  type DraftWeek,
  type PlannerOutfit,
} from "@/lib/planner"
import {
  Dialog,
  DialogDescription,
  DialogSurface,
  DialogTitle,
} from "./ui/dialog"
import { PlannerFitArt } from "./planner-calendar"

type Leave = { week: string } | "close"
const quietButton =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-black/10 bg-white px-3 text-sm font-medium hover:bg-neutral-100 disabled:opacity-40"
export function PlannerWeekDraft({
  today,
  outfits,
  returnFocus,
  onClose,
  onSave,
}: {
  today: string
  outfits: PlannerOutfit[]
  returnFocus: RefObject<HTMLButtonElement | null>
  onClose: () => void
  onSave: (day: string) => void
}): ReactElement {
  const [monday, setMonday] = useState(() => firstDraftWeek(today))
  const [weekends, setWeekends] = useState(false)
  const [week, setWeek] = useState<DraftWeek | null>(null)
  const [picks, setPicks] = useState<DraftPick[]>([])
  const [dirty, setDirty] = useState(false)
  const [leave, setLeave] = useState<Leave | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [attempt, setAttempt] = useState(0)
  const displayLoadedWeek = useEffectEvent((data: DraftWeek, start: string) => {
    setWeek(data)
    setPicks(suggestWeek(start, weekends, data, outfits))
  })
  useEffect(() => {
    let active = true
    readDraftWeek(monday)
      .then((data) => {
        if (active) displayLoadedWeek(data, monday)
      })
      .catch(() => {
        if (active) setMessage("Couldn’t load this week. Please try again.")
      })
    return () => {
      active = false
    }
  }, [monday, attempt])

  function navigate(intent: Leave): void {
    if (intent === "close") {
      onClose()
      return
    }
    setMonday(intent.week)
    setWeek(null)
    setPicks([])
    setMessage("")
    setDirty(false)
    setLeave(null)
  }
  function requestLeave(intent: Leave): void {
    if (busy) return
    if (dirty) setLeave(intent)
    else navigate(intent)
  }
  function toggleWeekends(include: boolean): void {
    if (!week) return
    const keep = picks.map((pick) => ({ ...pick, pinned: true }))
    setPicks(
      suggestWeek(monday, include, week, outfits, keep).map(
        (pick) => picks.find((old) => old.day === pick.day) ?? pick
      )
    )
    setWeekends(include)
    setDirty(true)
  }
  function editPick(
    day: string,
    change: Partial<Pick<DraftPick, "outfitId" | "pinned">>
  ): void {
    setPicks((current) =>
      current.map((pick) => (pick.day === day ? { ...pick, ...change } : pick))
    )
    setDirty(true)
  }
  async function save(): Promise<void> {
    if (busy || !picks.length) return
    setBusy(true)
    setMessage("")
    try {
      const result = await savePlanner(
        monday,
        picks.map((pick) => ({
          day: pick.day,
          outfitId: pick.outfitId,
          expected: null,
          action: "set",
        }))
      )
      if (result.ok) {
        onSave(picks[0].day)
        return
      }
      setMessage(result.message)
      if (result.day) {
        const fresh = await readDraftWeek(monday)
        const occupied = new Set(fresh.entries.map((entry) => entry.day))
        setWeek(fresh)
        setPicks((current) =>
          current.filter(
            (pick) => pick.day >= fresh.today && !occupied.has(pick.day)
          )
        )
      }
    } catch {
      setMessage("Couldn’t confirm the save. Your draft is here to try again.")
    } finally {
      setBusy(false)
    }
  }
  const byId = new Map(outfits.map((outfit) => [outfit.id, outfit]))
  const occupied = new Map(week?.entries.map((entry) => [entry.day, entry]))
  const days = Array.from({ length: weekends ? 7 : 5 }, (_, i) =>
    addDays(monday, i)
  )
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestLeave("close")
      }}
    >
      <DialogSurface
        finalFocus={returnFocus}
        backdrop="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]"
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-3xl bg-[#fafaf7] text-[#252722] shadow-2xl outline-none sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:w-[34rem] sm:max-w-[calc(100%-2rem)] sm:-translate-1/2 sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-7 sm:pt-6">
          <div>
            <DialogTitle className="text-2xl font-semibold tracking-tight">
              Plan my week
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-[#60645d]">
              Preview looks for open days. Pin the ones you want to keep.
            </DialogDescription>
          </div>
          <button
            aria-label="Close draft"
            type="button"
            onClick={() => requestLeave("close")}
            disabled={busy}
            className="grid size-10 shrink-0 place-items-center rounded-full bg-black/5 hover:bg-black/10"
          >
            <X size={17} />
          </button>
        </div>
        {leave ? (
          <div className="space-y-4 p-6">
            <h3 className="text-lg font-semibold">
              Discard your draft changes?
            </h3>
            <p className="text-sm text-neutral-600">
              Your calendar will keep its saved outfits.
            </p>
            <div className="flex gap-2">
              <button
                autoFocus
                type="button"
                className={quietButton}
                onClick={() => setLeave(null)}
              >
                Keep editing
              </button>
              <button
                type="button"
                className={quietButton}
                onClick={() => navigate(leave)}
              >
                Discard draft
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pt-4 pb-2 sm:px-7">
              <div className="flex items-center justify-between rounded-xl bg-[#efefea] px-1.5">
                <button
                  type="button"
                  disabled={busy || monday <= mondayOf(week?.today ?? today)}
                  aria-label="Previous draft week"
                  className="grid size-10 place-items-center rounded-full disabled:opacity-30"
                  onClick={() => requestLeave({ week: addDays(monday, -7) })}
                >
                  <ChevronLeft size={16} />
                </button>
                <strong className="text-sm">
                  {dayLabel(monday, { month: "short", day: "numeric" })} –{" "}
                  {dayLabel(addDays(monday, 6), {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </strong>
                <button
                  type="button"
                  disabled={busy}
                  aria-label="Next draft week"
                  className="grid size-10 place-items-center rounded-full"
                  onClick={() => requestLeave({ week: addDays(monday, 7) })}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              {message && (
                <div
                  role="alert"
                  className="my-2 rounded-lg bg-[#fff2ce] p-3 text-sm text-[#574420]"
                >
                  {message}{" "}
                  {!week && (
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={() => {
                        setMessage("")
                        setAttempt((a) => a + 1)
                      }}
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}
              {!week ? (
                !message && (
                  <p
                    role="status"
                    className="flex min-h-32 items-center justify-center gap-2 text-sm"
                  >
                    <LoaderCircle
                      size={16}
                      className="motion-safe:animate-spin"
                    />
                    Loading your week…
                  </p>
                )
              ) : (
                <>
                  <label className="my-2 flex min-h-9 w-fit items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={weekends}
                      disabled={busy}
                      onChange={(e) => toggleWeekends(e.target.checked)}
                      className="size-4 accent-[#315bd3]"
                    />
                    Include weekends
                  </label>
                  {!outfits.length && (
                    <p className="mb-3 rounded-xl bg-white p-4 text-sm">
                      Your draft starts with a saved outfit.{" "}
                      <Link href="/studio" className="font-semibold underline">
                        Open Studio
                      </Link>
                    </p>
                  )}
                  {outfits.length > 0 && !picks.length && (
                    <p className="mb-3 text-sm text-[#5f655b]">
                      No open days to fill. Choose another week or include
                      weekends.
                    </p>
                  )}
                  <ul className="divide-y divide-black/8 border-y border-black/8">
                    {days.map((day) => {
                      const fixed = occupied.get(day)
                      const pick = picks.find((item) => item.day === day)
                      const outfit =
                        fixed?.outfit ?? (pick && byId.get(pick.outfitId))
                      const label = dayLabel(day, { weekday: "long" })
                      return (
                        <li
                          key={day}
                          className="flex min-h-14 items-center gap-2 py-1.5 sm:gap-3"
                        >
                          <span className="w-10 shrink-0 text-xs font-semibold">
                            {label.slice(0, 3)}
                            <span className="block text-xs font-normal text-neutral-500">
                              {Number(day.slice(8))}
                            </span>
                          </span>
                          <span className="grid h-11 w-10 shrink-0 place-items-center rounded-lg bg-[#eaeae4]">
                            {outfit ? (
                              <PlannerFitArt
                                outfit={outfit}
                                className="h-10 w-9"
                              />
                            ) : (
                              <CalendarDays
                                size={15}
                                aria-hidden="true"
                                className="text-neutral-400"
                              />
                            )}
                          </span>
                          {pick ? (
                            <>
                              <select
                                aria-label={"Outfit for " + label}
                                value={pick.outfitId}
                                disabled={busy}
                                onChange={(e) =>
                                  editPick(day, { outfitId: e.target.value })
                                }
                                className="min-h-10 min-w-0 flex-1 truncate rounded-lg bg-transparent pr-1 text-sm font-medium"
                              >
                                {!outfit && (
                                  <option value={pick.outfitId}>
                                    Choose another outfit
                                  </option>
                                )}
                                {outfits.map((fit) => (
                                  <option key={fit.id} value={fit.id}>
                                    {fit.title}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                aria-label={"Pin " + label}
                                aria-pressed={pick.pinned}
                                disabled={busy}
                                onClick={() =>
                                  editPick(day, { pinned: !pick.pinned })
                                }
                                className="grid size-10 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-black/5 aria-pressed:bg-[#e2e9ff] aria-pressed:text-[#284cae]"
                              >
                                <Pin
                                  size={16}
                                  fill={pick.pinned ? "currentColor" : "none"}
                                />
                              </button>
                            </>
                          ) : (
                            <span className="min-w-0 flex-1 truncate text-sm text-neutral-600">
                              {fixed?.outfit.title ??
                                (day < week.today
                                  ? "Past day"
                                  : "No outfit planned")}
                              {fixed && (
                                <span className="block text-xs text-[#587153]">
                                  {fixed.worn ? "Worn" : "Already planned"}
                                </span>
                              )}
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </>
              )}
            </div>
            <div className="flex justify-between gap-2 border-t border-black/8 bg-[#fafaf7] px-5 py-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:px-7">
              <button
                type="button"
                className={quietButton}
                disabled={
                  !week ||
                  busy ||
                  outfits.length < 2 ||
                  picks.every((pick) => pick.pinned)
                }
                onClick={() => {
                  if (week) {
                    setPicks(
                      suggestWeek(monday, weekends, week, outfits, picks)
                    )
                    setDirty(true)
                  }
                }}
              >
                <Shuffle size={15} />
                Shuffle
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  !picks.length ||
                  picks.some((pick) => !byId.has(pick.outfitId))
                }
                onClick={save}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#315bd3] px-5 text-sm font-semibold text-white hover:bg-[#294cae] disabled:opacity-45"
              >
                <Check size={16} />
                {busy
                  ? "Saving…"
                  : "Save " +
                    picks.length +
                    (picks.length === 1 ? " day" : " days")}
              </button>
            </div>
          </>
        )}
      </DialogSurface>
    </Dialog>
  )
}
