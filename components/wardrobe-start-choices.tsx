"use client"

import { Camera, Shirt } from "lucide-react"
import { useState, type ReactElement, type ReactNode } from "react"
import { message, studioAction } from "@/lib/studio-client"

type StartChoice = "upload" | "samples" | "skip"
type WardrobeStart = {
  choose: (choice: StartChoice) => Promise<void>
  pending: StartChoice | null
  error: string
}

export function useWardrobeStart(
  onComplete?: (choice: StartChoice) => void
): WardrobeStart {
  const [pending, setPending] = useState<StartChoice | null>(null)
  const [error, setError] = useState("")

  async function choose(choice: StartChoice): Promise<void> {
    if (pending) return
    setPending(choice)
    setError("")
    try {
      await studioAction("wardrobeStart", { choice })
      onComplete?.(choice)
      if (choice !== "skip") {
        // A browser Back restoration would otherwise show the pre-import wardrobe.
        window.addEventListener(
          "pageshow",
          (event: PageTransitionEvent) => {
            if (event.persisted) window.location.reload()
          },
          { once: true }
        )
        // Read the saved garments even if the destination was already prefetched.
        window.location.assign(
          choice === "upload" ? "/wardrobe?start=upload" : "/studio"
        )
      }
    } catch (cause) {
      setError(message(cause))
      setPending(null)
    }
  }

  return { choose, pending, error }
}

export function WardrobeStartChoices({
  starter,
  uploadButton,
  showSamples = true,
}: {
  starter: WardrobeStart
  uploadButton?: ReactNode
  showSamples?: boolean
}): ReactElement {
  const buttonStyle =
    "flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
  return (
    <fieldset
      className="grid min-w-0 gap-2"
      aria-busy={starter.pending !== null}
      disabled={starter.pending !== null}
    >
      {uploadButton ?? (
        <button
          type="button"
          className={`${buttonStyle} bg-neutral-900 text-white hover:bg-neutral-800`}
          onClick={() => void starter.choose("upload")}
        >
          <Camera size={21} aria-hidden="true" className="shrink-0" />
          <span className="grid gap-0.5">
            <span className="font-semibold">Upload my first photo</span>
            <span className="text-sm text-neutral-200">
              An outfit of the day or a single garment.
            </span>
          </span>
        </button>
      )}
      {showSamples && (
        <button
          type="button"
          className={`${buttonStyle} border border-black/15 bg-white text-neutral-900 hover:bg-neutral-100`}
          onClick={() => void starter.choose("samples")}
        >
          <Shirt size={21} aria-hidden="true" className="shrink-0" />
          <span className="grid gap-0.5">
            <span className="font-semibold">
              {starter.pending === "samples"
                ? "Importing samples…"
                : "Import 6 sample pieces"}
            </span>
            <span className="text-sm text-neutral-600">
              Three tops and three bottoms to mix in Studio.
            </span>
          </span>
        </button>
      )}
      {starter.error && (
        <p role="alert" className="text-sm text-red-700">
          {starter.error}
        </p>
      )}
    </fieldset>
  )
}
