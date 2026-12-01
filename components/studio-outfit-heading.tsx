"use client"

import { useState, type ReactElement } from "react"
import type { Fit } from "@/lib/studio-wardrobe"

export function StudioOutfitHeading({ fit }: { fit: Fit }): ReactElement {
  const [layers, setLayers] = useState<{ current: Fit; previous: Fit | null }>({
    current: fit,
    previous: null,
  })

  if (
    fit.top.name !== layers.current.top.name ||
    fit.pants.name !== layers.current.pants.name
  ) {
    setLayers({ current: fit, previous: layers.current })
  }

  return (
    <h1
      aria-label={`Current outfit ${fit.top.name} + ${fit.pants.name}`}
      className="col-span-full row-start-6 mt-1.5 grid min-w-0 grid-cols-[minmax(0,1fr)] items-center text-center text-[0.6875rem] leading-tight font-medium text-[#41443e] uppercase sm:row-start-2 sm:mt-2 @min-[45rem]/wardrobe:col-span-1 @min-[45rem]/wardrobe:col-start-2 @min-[45rem]/wardrobe:row-start-1 @min-[45rem]/wardrobe:mt-0"
    >
      {[layers.previous, layers.current].map((pair) => {
        if (!pair) return null
        const outgoing = pair === layers.previous
        const entering = !outgoing && layers.previous !== null
        return (
          <span
            key={JSON.stringify([pair.top.name, pair.pants.name])}
            aria-hidden="true"
            onTransitionEnd={() => {
              if (outgoing) {
                setLayers((latest) =>
                  latest.previous === pair
                    ? { ...latest, previous: null }
                    : latest
                )
              }
            }}
            className={`col-start-1 row-start-1 flex min-w-0 items-center justify-center gap-1 motion-safe:transition-opacity motion-safe:duration-[280ms] motion-safe:ease-in-out ${outgoing ? "pointer-events-none opacity-0 select-none motion-reduce:hidden" : "opacity-100"} ${entering ? "motion-safe:starting:opacity-0" : ""}`}
          >
            <span className="truncate" title={pair.top.name}>
              {pair.top.name}
            </span>
            <span className="shrink-0 text-[#7b8076]">+</span>
            <span className="truncate" title={pair.pants.name}>
              {pair.pants.name}
            </span>
          </span>
        )
      })}
    </h1>
  )
}
