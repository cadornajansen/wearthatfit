"use client"

import Image from "next/image"
import { ImageOff } from "lucide-react"
import { useState, type ReactElement } from "react"
import { WardrobeIcon } from "@/components/wardrobe-icon"
import type { Slot } from "@/lib/studio-wardrobe"

type Props = {
  src: string
  slot: Slot
  className: string
  frame?: { index: number; count: number }
  selected?: boolean
}

export function GarmentImage({
  src,
  slot,
  className,
  frame,
  selected,
}: Props): ReactElement {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading"
  )
  return (
    <span
      className={`relative block overflow-hidden ${className}`}
      aria-busy={status === "loading"}
    >
      {status === "loading" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 grid place-items-center text-neutral-400/35 motion-safe:animate-in motion-safe:duration-200 motion-safe:[animation-delay:120ms] motion-safe:[animation-fill-mode:both] motion-safe:fade-in"
        >
          <span className="aspect-square w-2/5 motion-safe:animate-pulse [&>svg]:size-full">
            <WardrobeIcon name={slot} />
          </span>
        </span>
      )}
      {status === "error" ? (
        <span
          role="img"
          aria-label="Garment preview unavailable"
          title="Garment preview unavailable"
          className="absolute inset-0 grid place-items-center text-neutral-500"
        >
          <ImageOff aria-hidden="true" className="size-1/3 max-h-6 max-w-6" />
        </span>
      ) : (
        <span
          className="absolute inset-y-0 left-0 w-full"
          style={
            frame
              ? {
                  width: `${frame.count * 100}%`,
                  left: `${-frame.index * 100}%`,
                }
              : undefined
          }
        >
          <Image
            src={src}
            alt=""
            fill
            unoptimized
            draggable={false}
            loading={selected ? "eager" : "lazy"}
            fetchPriority={selected ? "high" : undefined}
            className={frame ? "object-fill" : "object-contain"}
            onLoad={() => setStatus("loaded")}
            onError={() => setStatus("error")}
          />
        </span>
      )}
    </span>
  )
}
