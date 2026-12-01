"use client"

import { ArrowUpRight, Check, CheckCheck, Shirt, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition, type ReactElement } from "react"
import { savePlanner } from "@/app/planner/actions"
import {
  dayLabel,
  type DayEdit,
  type PlannerEntry,
  type PlannerOutfit,
} from "@/lib/planner"
import { PlannerFitArt } from "./planner-calendar"

type Feedback = {
  day: string
  action: DayEdit["action"]
  text: string
  error?: boolean
}

export function PlannerDayPanel({
  day,
  today,
  entry,
  outfits,
  editable,
}: {
  day: string
  today: string
  entry?: PlannerEntry
  outfits: PlannerOutfit[]
  editable: boolean
}): ReactElement {
  const [choice, setChoice] = useState<{
    day: string
    outfitId: string
  } | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, start] = useTransition()
  const router = useRouter()
  const canEdit = editable && !entry?.worn
  const preview =
    (canEdit &&
      choice?.day === day &&
      outfits.find((outfit) => outfit.id === choice.outfitId)) ||
    entry?.outfit ||
    (canEdit ? outfits[0] : undefined)
  const isCurrent = Boolean(entry && entry.outfit.id === preview?.id)
  const notice = feedback?.day === day ? feedback : null

  function change(action: DayEdit["action"]): void {
    if (pending) return
    setFeedback({ day, action, text: "" })
    start(async () => {
      try {
        const result = await savePlanner(null, [
          {
            action,
            day,
            outfitId: action === "set" ? (preview?.id ?? null) : null,
            expected: entry?.outfit.id ?? null,
          },
        ])
        if (result.ok) {
          setChoice((previous) => (previous?.day === day ? null : previous))
          setFeedback({
            day,
            action,
            text:
              action === "wear"
                ? "Added to your wear history."
                : action === "clear"
                  ? "Outfit cleared."
                  : "Outfit planned.",
          })
        } else {
          setFeedback({ day, action, text: result.message, error: true })
          router.refresh()
        }
      } catch {
        setFeedback({
          day,
          action,
          text: "Couldn’t save this change. Please try again.",
          error: true,
        })
      }
    })
  }
  return (
    <div className="min-w-0 rounded-[1.6rem] border border-white/10 bg-linear-to-br from-[#333532] via-[#242623] to-[#1a1c1a] p-4 text-[#f8f8f3] shadow-[inset_0_1px_0_#53564e,0_6px_18px_#1b1e1912] sm:p-5 lg:flex lg:max-h-full lg:min-h-0 lg:flex-1 lg:[scrollbar-width:thin] lg:[scrollbar-color:#666761_transparent] lg:flex-col lg:overflow-y-auto">
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div
          key={day}
          className="motion-safe:animate-in motion-safe:duration-150 motion-safe:fade-in"
        >
          <h2 className="text-2xl font-semibold tracking-tight">
            {dayLabel(day, { weekday: "long" })}
          </h2>
          <p className="mt-0.5 text-sm text-[#c0c4bc]">
            {dayLabel(day, { month: "long", day: "numeric", year: "numeric" })}
          </p>
        </div>
        {entry?.worn && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#d7ebc8] px-2.5 py-1 text-xs font-semibold text-[#21422a]">
            <CheckCheck size={14} />
            Worn
          </span>
        )}
      </div>
      {preview ? (
        <>
          <div className="mt-4 flex shrink-0 items-center gap-4 rounded-2xl bg-[#eeeee8] px-3 py-3 text-[#252822]">
            <PlannerFitArt
              outfit={preview}
              className="h-28 w-20 sm:h-32 sm:w-24 lg:max-h-[17dvh]"
            />
            <div className="min-w-0">
              <span className="text-xs font-medium text-[#62695d]">
                {entry?.worn
                  ? "Wear history"
                  : isCurrent
                    ? "Planned outfit"
                    : "Outfit preview"}
              </span>
              <h3 className="mt-1 text-base leading-tight font-semibold tracking-tight wrap-break-word">
                {preview.title}
              </h3>
            </div>
          </div>
          {canEdit && (
            <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2">
              {!isCurrent && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => change("set")}
                  className="min-h-10 flex-1 rounded-xl bg-[#f4f5ef] px-4 text-sm font-semibold text-neutral-900 hover:bg-white disabled:opacity-50"
                >
                  {entry ? "Swap outfit" : "Plan outfit"}
                </button>
              )}
              {isCurrent && day <= today && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => change("wear")}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[#f4f5ef] px-3 text-sm font-semibold text-neutral-900 disabled:opacity-50"
                >
                  <Check size={15} />
                  Wore this
                </button>
              )}
              {entry && isCurrent && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => change("clear")}
                  className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl px-3 text-sm text-[#d5d8d0] hover:bg-white/10 disabled:opacity-50"
                >
                  <X size={14} />
                  Clear day
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="my-4 rounded-2xl border border-white/10 bg-black/15 p-5 text-sm text-neutral-300">
          <Shirt
            aria-hidden="true"
            size={23}
            className="mb-3 text-neutral-400"
          />
          {canEdit
            ? "Save a look in Studio to plan it here."
            : "No outfit planned for this date."}
        </div>
      )}
      {notice?.text && (
        <p
          role={notice.error ? "alert" : "status"}
          className="mt-2 shrink-0 text-sm text-[#d8e3ff]"
        >
          {notice.text}
        </p>
      )}
      {canEdit && (
        <div className="mt-5 border-t border-white/12 pt-4 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
          <div className="mb-2 flex shrink-0 items-center justify-between">
            <h3 className="text-sm font-semibold">Saved outfits</h3>
            <span className="text-xs text-neutral-400">{outfits.length}</span>
          </div>
          {outfits.length > 0 && (
            <div
              role="group"
              aria-label="Saved outfits"
              className="max-h-64 [scrollbar-width:thin] [scrollbar-color:#666761_transparent] space-y-0.5 overflow-y-auto overscroll-contain rounded-xl bg-black/20 p-1.5 lg:max-h-none lg:min-h-10 lg:flex-1"
            >
              {outfits.map((outfit) => (
                <button
                  type="button"
                  key={outfit.id}
                  aria-pressed={outfit.id === preview?.id}
                  aria-label={"Preview " + outfit.title}
                  disabled={pending}
                  onClick={() => {
                    setChoice({ day, outfitId: outfit.id })
                    setFeedback(null)
                  }}
                  className="flex w-full items-center gap-3 rounded-lg border border-transparent px-2 py-1.5 text-left hover:bg-white/8 aria-pressed:border-white/20 aria-pressed:bg-white/10"
                >
                  <PlannerFitArt
                    outfit={outfit}
                    className="h-10 w-9 rounded bg-[#efeee7] p-0.5"
                  />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {outfit.title}
                  </span>
                  {outfit.id === preview?.id && (
                    <Check aria-hidden="true" size={15} />
                  )}
                </button>
              ))}
            </div>
          )}
          <Link
            href="/studio"
            className="mt-3 inline-flex min-h-9 shrink-0 items-center gap-1.5 text-xs font-semibold text-[#d1dbff] hover:underline"
          >
            {outfits.length
              ? "Open Studio"
              : "Save your first outfit in Studio"}
            <ArrowUpRight size={14} />
          </Link>
        </div>
      )}
    </div>
  )
}
