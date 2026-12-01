"use client"

import { useEffect, useRef, useState } from "react"
import type { SavedOutfit } from "@/lib/backend/types"
import type { Fit } from "@/lib/studio-wardrobe"
import { message } from "@/lib/studio-client"
import { prepareStudioAudio } from "@/lib/studio-sound"
import { useStudioServices } from "@/components/studio-services"

type Change = { key: string; row: SavedOutfit; kind: "save" | "remove" }
export type SaveFailure = { change: Change; reason: string }

export function fitKey(fit: Fit, parent: string | null): string {
  return [fit.top.id, fit.pants.id, parent ?? ""].join("/")
}

export function useSavedFits(
  initial: SavedOutfit[],
  onConfirmed: (change: Change) => void
) {
  const { studioAction } = useStudioServices()
  const [confirmed, setConfirmed] = useState(initial)
  const [pending, setPending] = useState<Change[]>([])
  const [failures, setFailures] = useState<SaveFailure[]>([])
  const inFlight = useRef(new Set<string>())
  const removedTitles = useRef(new Map<string, string>())
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  // Overlay pending choices on confirmed rows. A failed request rolls back
  // only its own outfit, even if another request finished in the meantime.
  const pendingKeys = new Set(pending.map((change) => change.key))
  const savedFits = [
    ...pending
      .filter((change) => change.kind === "save")
      .map((change) => change.row),
    ...confirmed.filter((row) => !pendingKeys.has(fitKey(row, row.parent))),
  ]

  async function apply(change: Change): Promise<void> {
    const { key, kind, row } = change
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    prepareStudioAudio()
    setFailures((previous) =>
      previous.filter((failure) => failure.change.key !== key)
    )
    setPending((previous) => [change, ...previous])
    try {
      if (kind === "save") {
        const { id } = await studioAction<{ id: string }>("save", {
          top: row.top.id,
          pants: row.pants.id,
          parent: row.parent,
        })
        setConfirmed((previous) => [
          { ...row, id },
          ...previous.filter((other) => fitKey(other, other.parent) !== key),
        ])
      } else {
        await studioAction("remove", { outfit: row.id })
        removedTitles.current.set(key, row.title)
        setConfirmed((previous) =>
          previous.filter((other) => other.id !== row.id)
        )
      }
      if (mounted.current) onConfirmed(change)
    } catch (error) {
      setFailures((previous) => [
        ...previous,
        { change, reason: message(error) },
      ])
    } finally {
      inFlight.current.delete(key)
      setPending((previous) => previous.filter((other) => other.key !== key))
    }
  }

  function toggle(fit: Fit, parent: string | null): void {
    const key = fitKey(fit, parent)
    const existing = confirmed.find((row) => fitKey(row, row.parent) === key)
    if (existing) {
      remove(existing)
      return
    }
    void apply({
      key,
      kind: "save",
      row: {
        ...fit,
        parent,
        id: key,
        title: removedTitles.current.get(key) ?? fit.top.name + " + " + fit.pants.name,
        favorite: false,
      },
    })
  }

  function remove(row: SavedOutfit): void {
    void apply({ key: fitKey(row, row.parent), kind: "remove", row })
  }

  function stateFor(
    fit: Fit,
    parent: string | null
  ): "idle" | "saving" | "removing" | "saved" {
    const key = fitKey(fit, parent)
    const change = pending.find((other) => other.key === key)
    if (change) return change.kind === "save" ? "saving" : "removing"
    return confirmed.some((row) => fitKey(row, row.parent) === key)
      ? "saved"
      : "idle"
  }

  function isPending(row: SavedOutfit): boolean {
    return pendingKeys.has(fitKey(row, row.parent))
  }

  return { savedFits, failures, stateFor, isPending, toggle, remove, retry: apply }
}
