import { Bookmark, BookmarkCheck, LoaderCircle } from "lucide-react"
import type { ReactElement } from "react"

export type FitSaveState = "idle" | "saving" | "saved" | "removing"

export function FitSaveButton({
  state,
  onClick,
}: {
  state: FitSaveState
  onClick: () => void
}): ReactElement {
  const busy = state === "saving" || state === "removing"
  const saved = state === "saved"
  const Icon = busy ? LoaderCircle : saved ? BookmarkCheck : Bookmark
  const labels = {
    idle: "Save fit",
    saving: "Saving…",
    saved: "Fit saved",
    removing: "Removing…",
  }
  return (
    <button
      type="button"
      aria-pressed={saved || state === "removing"}
      aria-busy={busy}
      aria-disabled={busy}
      title={saved ? "Unsave this fit" : undefined}
      onClick={busy ? undefined : onClick}
      className={`group flex min-h-11 w-full items-center justify-center gap-2 rounded-[0.7rem] border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#aecaff] enabled:active:translate-y-px aria-busy:cursor-progress motion-safe:transition-[background-color,color,box-shadow,translate,filter] motion-safe:duration-[160ms] motion-safe:ease-in-out ${saved ? "border-white/20 bg-[#393d37] text-[#edf3e9] hover:bg-[#454b42]" : "border-[#efefe8] bg-[#e7e8e2] bg-linear-to-b from-white/65 to-black/5 text-[#272825] shadow-[inset_0_1px_0_white,0_2px_3px_#0006] hover:bg-[#f4f5ee]"}`}
    >
      <Icon
        size={16}
        aria-hidden="true"
        className={busy ? "motion-safe:animate-spin" : undefined}
      />
      <span aria-live="polite">{labels[state]}</span>
    </button>
  )
}

export function FitSaveGlow(): ReactElement {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-45 hidden overflow-hidden motion-safe:block"
    >
      <div className="absolute -inset-[2%] animate-fit-saved bg-[radial-gradient(ellipse_at_0%_74%,#86e1bc47,transparent_30%),radial-gradient(ellipse_at_103%_32%,#a1e4aa50,transparent_29%),radial-gradient(ellipse_at_42%_106%,#b1edc738,transparent_45%)]" />
    </div>
  )
}

export function SaveError({
  text,
  retry,
}: {
  text: string
  retry: () => void
}): ReactElement {
  return (
    <p role="alert" className="mt-3 text-xs leading-relaxed text-[#ffcfad]">
      {text}{" "}
      <button
        type="button"
        onClick={retry}
        className="rounded px-1 font-semibold underline underline-offset-2 focus-visible:outline-2"
      >
        Retry
      </button>
    </p>
  )
}
