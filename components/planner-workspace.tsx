"use client"

import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  LockKeyhole,
  X,
} from "lucide-react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useRef, useState, useTransition, type ReactElement } from "react"
import {
  dayLabel,
  monthGrid,
  shiftMonth,
  validDay,
  type PlannerEntry,
  type PlannerOutfit,
} from "@/lib/planner"
import { studioWardrobe } from "@/lib/studio-wardrobe"
import { PlannerCalendar } from "./planner-calendar"
import { PlannerDayPanel } from "./planner-day-panel"
import { PlannerWeekDraft } from "./planner-week-draft"
import { Dialog, DialogClose, DialogSurface, DialogTitle } from "./ui/dialog"

type Props = {
  initialDay: string
  today: string
  editable: boolean
  entries: PlannerEntry[]
  outfits: PlannerOutfit[]
}
const outlineButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#d8dad2] bg-white px-4 text-sm font-semibold text-[#32382e] hover:bg-[#f3f4ee] focus-visible:outline-2 focus-visible:outline-offset-2"

export function PlannerPreview({ today }: { today: string }): ReactElement {
  const tops = studioWardrobe.filter((item) => item.slot === "top")
  const pants = studioWardrobe.filter((item) => item.slot === "pants")
  const entries = monthGrid(today)
    .filter((_, i) => i % 7 < 5 && i % 3 !== 0)
    .map((day, i) => ({
      day,
      worn: day < today,
      outfit: {
        id: day,
        title: tops[i % tops.length].name,
        top: tops[i % tops.length],
        pants: pants[i % pants.length],
      },
    }))
  return (
    <section className="relative isolate mt-6 grid min-h-[24rem] place-items-center overflow-hidden rounded-3xl bg-white lg:max-h-96 lg:min-h-0 lg:flex-1">
      <div
        inert
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 flex flex-col overflow-hidden opacity-55 blur-[3px]"
      >
        <PlannerCalendar
          reference={today}
          today={today}
          selected={today}
          entries={entries}
        />
      </div>
      <div className="mx-4 max-w-sm rounded-3xl border border-black/8 bg-[#fafbf7] p-7 text-center shadow-[0_14px_45px_#26332620]">
        <LockKeyhole
          size={20}
          aria-hidden="true"
          className="mx-auto mb-3 text-[#315bd3]"
        />
        <h2 className="text-2xl font-semibold tracking-tight">
          Plan your week with Pro
        </h2>
        <p className="my-3 text-sm text-[#62675f]">
          Build a week from your saved looks, swap a day, and remember what you
          wore.
        </p>
        <Link
          href="/pricing?tier=pro"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#315bd3] px-5 text-sm font-semibold text-white"
        >
          Upgrade to Pro
          <ArrowUpRight size={15} />
        </Link>
      </div>
    </section>
  )
}
export function PlannerWorkspace({
  initialDay,
  today,
  editable,
  entries,
  outfits,
}: Props): ReactElement {
  const router = useRouter()
  const query = useSearchParams()
  const queryDay = query.get("day")
  const selected = validDay(queryDay) ? queryDay : initialDay
  const [sheet, setSheet] = useState(false)
  const [draft, setDraft] = useState(false)
  const [status, setStatus] = useState("")
  const [navigating, navigate] = useTransition()
  const dayTrigger = useRef<HTMLButtonElement>(null)
  const draftTrigger = useRef<HTMLButtonElement>(null)
  const month = initialDay.slice(0, 7)
  const current = entries.find((entry) => entry.day === selected)
  const inMonth = entries.filter((entry) => entry.day.startsWith(month))
  function selectDay(day: string): void {
    const href = "/planner?day=" + day
    if (day.slice(0, 7) === month) window.history.replaceState(null, "", href)
    else navigate(() => router.push(href, { scroll: false }))
  }
  const dayPanel = (
    <PlannerDayPanel
      day={selected}
      today={today}
      entry={current}
      outfits={outfits}
      editable={editable}
    />
  )
  return (
    <>
      <div className="grid items-start gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)] lg:grid-rows-[minmax(0,1fr)] lg:items-stretch xl:gap-7">
        <section
          aria-label="Monthly calendar"
          aria-busy={navigating}
          className="min-w-0 lg:flex lg:min-h-0 lg:flex-col"
        >
          <div className="mb-5 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:mb-7">
            <h1 className="text-[clamp(2rem,3.5vw,3.3rem)] leading-none font-semibold tracking-[-0.055em]">
              Outfit planner
            </h1>
            {editable ? (
              <button
                ref={draftTrigger}
                type="button"
                onClick={() => {
                  setStatus("")
                  setDraft(true)
                }}
                className="ms-auto inline-flex min-h-10 items-center gap-2 rounded-full bg-[#315bd3] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_#7094fa,0_1px_3px_#23325330] hover:bg-[#294fb9] sm:min-h-11 sm:px-5"
              >
                <CalendarDays size={16} />
                Plan my week
              </button>
            ) : (
              <Link href="/pricing?tier=pro" className={outlineButton}>
                Upgrade to plan outfits
                <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
          {!editable && (
            <p className="mb-4 text-sm text-neutral-600">
              Your planner history is available to read.
            </p>
          )}
          <div className="mb-3 flex shrink-0 items-center justify-between gap-2 sm:mb-4">
            <h2 className="text-xl font-semibold tracking-[-0.04em] sm:text-[1.7rem]">
              {dayLabel(initialDay, { month: "long", year: "numeric" })}
            </h2>
            <nav
              aria-label="Calendar navigation"
              className="inline-flex items-center rounded-full border border-[#d8dad2] bg-white p-0.5"
            >
              <button
                type="button"
                aria-label="Previous month"
                disabled={navigating}
                onClick={() => selectDay(shiftMonth(selected, -1))}
                className="grid size-9 place-items-center rounded-full hover:bg-black/5"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={navigating}
                onClick={() => selectDay(today)}
                className="min-h-9 rounded-full px-2 text-sm font-medium hover:bg-black/5"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                disabled={navigating}
                onClick={() => selectDay(shiftMonth(selected, 1))}
                className="grid size-9 place-items-center rounded-full hover:bg-black/5"
              >
                <ChevronRight size={16} />
              </button>
            </nav>
          </div>
          <PlannerCalendar
            reference={initialDay}
            today={today}
            selected={selected}
            entries={entries}
            onSelect={(day, button) => {
              dayTrigger.current = button
              setStatus("")
              selectDay(day)
              if (!window.matchMedia("(min-width: 64rem)").matches)
                setSheet(true)
            }}
          />
          <div className="mt-3 flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-[#60655d]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-[#6c7484]" />
              {inMonth.filter((entry) => !entry.worn).length} planned
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check size={13} className="text-[#327247]" />
              {inMonth.filter((entry) => entry.worn).length} worn
            </span>
            <span role="status" className="text-[#315b42]">
              {status}
            </span>
          </div>
        </section>
        <aside
          aria-label="Selected day"
          className="hidden min-h-0 min-w-0 lg:flex lg:flex-col"
        >
          {dayPanel}
        </aside>
      </div>
      {sheet && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSheet(false)
          }}
        >
          <DialogSurface
            finalFocus={() =>
              dayTrigger.current?.isConnected
                ? dayTrigger.current
                : document.querySelector<HTMLButtonElement>(
                    '[data-day="' + selected + '"]'
                  )
            }
            backdrop="fixed inset-0 z-50 bg-black/35"
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[88dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-[#252724] p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-2xl outline-none motion-safe:animate-in motion-safe:duration-150 motion-safe:slide-in-from-bottom-3"
          >
            <div className="flex items-center justify-between px-3 text-white">
              <DialogTitle className="text-sm font-medium">
                Day details
              </DialogTitle>
              <DialogClose
                aria-label="Close day details"
                className="grid size-10 place-items-center rounded-full hover:bg-white/10"
              >
                <X size={17} />
              </DialogClose>
            </div>
            {dayPanel}
          </DialogSurface>
        </Dialog>
      )}
      {draft && (
        <PlannerWeekDraft
          today={today}
          outfits={outfits}
          returnFocus={draftTrigger}
          onClose={() => setDraft(false)}
          onSave={(day) => {
            setDraft(false)
            setStatus("Week saved.")
            selectDay(day)
          }}
        />
      )}
    </>
  )
}
