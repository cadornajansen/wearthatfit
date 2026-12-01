"use client"

import { Check, Plus, Shirt } from "lucide-react"
import type { KeyboardEvent, ReactElement } from "react"
import { GarmentArt } from "@/components/studio-rack"
import {
  dayLabel,
  monthGrid,
  type PlannerEntry,
  type PlannerOutfit,
} from "@/lib/planner"

export function PlannerFitArt({
  outfit,
  className,
}: {
  outfit: PlannerOutfit
  className: string
}): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={
        "flex shrink-0 flex-col items-center justify-center " + className
      }
    >
      {outfit.top && (
        <GarmentArt garment={outfit.top} className="h-[47%] w-full" />
      )}
      {outfit.pants && (
        <GarmentArt
          garment={outfit.pants}
          className="-mt-[2%] h-[53%] w-full"
        />
      )}
      {!outfit.top && !outfit.pants && (
        <Shirt className="size-2/5 text-neutral-400" />
      )}
    </span>
  )
}
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]
export function PlannerCalendar({
  reference,
  selected,
  today,
  entries,
  onSelect,
}: {
  reference: string
  selected: string
  today: string
  entries: PlannerEntry[]
  onSelect?: (day: string, trigger: HTMLButtonElement) => void
}): ReactElement {
  const dates = monthGrid(reference)
  const byDay = new Map(entries.map((entry) => [entry.day, entry]))
  function moveFocus(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ): void {
    const offset: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -(index % 7),
      End: 6 - (index % 7),
    }
    if (!(event.key in offset)) return
    event.preventDefault()
    const next = Math.max(
      0,
      Math.min(dates.length - 1, index + offset[event.key])
    )
    event.currentTarget
      .closest("table")
      ?.querySelector<HTMLButtonElement>('[data-day="' + dates[next] + '"]')
      ?.focus()
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-[#dedfda] bg-white shadow-[0_2px_5px_#27292505] sm:rounded-3xl lg:min-h-0 lg:flex-1">
      <table className="w-full table-fixed border-separate border-spacing-0 lg:h-full">
        <caption className="sr-only">
          {dayLabel(reference, { month: "long", year: "numeric" })} outfit
          calendar
        </caption>
        <thead className="bg-[#fafaf7] lg:h-10">
          <tr>
            {weekdays.map((label) => (
              <th
                key={label}
                scope="col"
                className="py-3 text-center text-[11px] font-medium text-[#60645e] sm:text-xs"
              >
                <abbr title={label} className="no-underline">
                  {label.slice(0, 3)}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: dates.length / 7 }, (_, row) => (
            <tr key={row}>
              {dates.slice(row * 7, row * 7 + 7).map((day, column) => {
                const entry = byDay.get(day)
                const isToday = day === today
                const adjacent = day.slice(0, 7) !== reference.slice(0, 7)
                const name = dayLabel(day, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })
                return (
                  <td
                    key={day}
                    className="relative border-t border-l border-[#e6e7e1] p-0 align-top first:border-l-0"
                  >
                    <button
                      type="button"
                      data-day={day}
                      aria-label={
                        name +
                        (entry
                          ? ", " +
                            entry.outfit.title +
                            (entry.worn ? ", worn" : ", planned")
                          : ", no outfit planned")
                      }
                      aria-current={isToday ? "date" : undefined}
                      aria-pressed={day === selected}
                      onClick={(event) => onSelect?.(day, event.currentTarget)}
                      onKeyDown={(event) => moveFocus(event, row * 7 + column)}
                      className={
                        "group relative flex h-[4.35rem] w-full min-w-0 flex-col items-center overflow-hidden text-left outline-offset-[-3px] transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#335cce] motion-reduce:transition-none sm:h-[6.1rem] md:h-[6.8rem] lg:absolute lg:inset-0 lg:h-full lg:justify-center " +
                        (day === selected
                          ? "bg-[#f0f4ff] shadow-[inset_0_0_0_1.5px_#5475d5]"
                          : adjacent
                            ? "bg-[#f7f7f4] hover:bg-[#eeeFEB]"
                            : "bg-white hover:bg-[#f8f9f5]")
                      }
                    >
                      <span
                        className={
                          "m-1 inline-grid size-5 shrink-0 place-items-center self-start rounded-full text-[11px] font-medium tabular-nums sm:m-2 sm:size-6 sm:text-sm lg:absolute lg:top-0 lg:left-0 " +
                          (isToday
                            ? "bg-[#315bd3] text-white"
                            : adjacent
                              ? "text-[#797d76]"
                              : "text-[#30352e]")
                        }
                      >
                        {Number(day.slice(8))}
                      </span>
                      {entry ? (
                        <>
                          <PlannerFitArt
                            outfit={entry.outfit}
                            className="-mt-1 h-[2.45rem] w-[85%] sm:-mt-4 sm:h-[3.8rem] lg:mt-0 lg:h-[min(62%,4.5rem)]"
                          />
                          <span className="hidden w-full truncate px-2 text-center text-[11px] font-medium text-neutral-700 sm:block">
                            {entry.outfit.title}
                          </span>
                          {entry.worn && (
                            <span
                              title="Worn"
                              className="absolute top-1.5 right-1 grid size-3.5 place-items-center rounded-full bg-[#daeddc] text-[#235c38] sm:top-2 sm:right-2 sm:size-4"
                            >
                              <Check className="size-2.5" strokeWidth={3} />
                            </span>
                          )}
                        </>
                      ) : (
                        <Plus
                          aria-hidden="true"
                          className="absolute top-1/2 left-1/2 size-4 -translate-1/2 text-neutral-400 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                        />
                      )}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
