"use client"

import Image from "next/image"
import { ImageOff } from "lucide-react"
import { preload } from "react-dom"
import {
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactElement,
} from "react"
import { StudioImageCacheContext } from "@/components/studio-image-cache"
import { WardrobeIcon } from "@/components/wardrobe-icon"
import type { ImagePriority, StudioImageCache } from "@/lib/studio-image-cache"
import type { Slot } from "@/lib/studio-wardrobe"

type Props = {
  src: string
  slot: Slot
  className: string
  frame?: { index: number; count: number }
  selected?: boolean
  priority?: ImagePriority
}

type Status = "loading" | "loaded" | "error"

export function GarmentImage(props: Props): ReactElement {
  const cache = useContext(StudioImageCacheContext)
  return cache &&
    (props.src.startsWith("/api/media/") ||
      props.src.startsWith("/studio/")) ? (
    <CachedImage {...props} cache={cache} />
  ) : (
    <NativeImage key={props.src} {...props} />
  )
}

const initialSnapshot = (): null => null

function CachedImage({
  cache,
  ...props
}: Props & { cache: StudioImageCache }): ReactElement {
  const { src, priority = "auto" } = props
  // Let the two selected garments start downloading from the initial HTML.
  // Use the same fetch destination and credentials mode as the pool.
  if (typeof window === "undefined" && priority === "high") {
    preload(src, {
      as: "fetch",
      crossOrigin: "anonymous",
      fetchPriority: "high",
    })
  }
  const subscribe = useCallback(
    (notify: () => void) => cache.subscribe(src, priority, notify),
    [cache, src, priority]
  )
  const read = useCallback(() => cache.read(src), [cache, src])
  const snapshot = useSyncExternalStore(subscribe, read, initialSnapshot)
  const status: Status =
    snapshot === null ? "loading" : snapshot === "error" ? "error" : "loaded"
  return (
    <ImageFrame
      {...props}
      src={snapshot && snapshot !== "error" ? snapshot : ""}
      status={status}
    />
  )
}

function NativeImage(props: Props): ReactElement {
  const [status, setStatus] = useState<Status>("loading")
  return (
    <ImageFrame
      {...props}
      status={status}
      onLoad={() => setStatus("loaded")}
      onError={() => setStatus("error")}
    />
  )
}

function ImageFrame({
  src,
  slot,
  className,
  frame,
  selected,
  priority,
  status,
  onLoad,
  onError,
}: Props & {
  status: Status
  onLoad?: () => void
  onError?: () => void
}): ReactElement {
  return (
    <span
      className={`relative block overflow-hidden ${className}`}
      aria-busy={status === "loading"}
    >
      {status === "loading" && <DelayedLoader key={src} slot={slot} />}
      {status === "error" && <GarmentImageState status="error" slot={slot} />}
      {src && status !== "error" && (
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
            loading={selected || src.startsWith("blob:") ? "eager" : "lazy"}
            fetchPriority={priority ?? (selected ? "high" : undefined)}
            className={frame ? "object-fill" : "object-contain"}
            onLoad={onLoad}
            onError={onError}
          />
        </span>
      )}
    </span>
  )
}

function DelayedLoader({ slot }: { slot: Slot }): ReactElement | null {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 180)
    return () => window.clearTimeout(timer)
  }, [])
  return visible ? <GarmentImageState status="loading" slot={slot} /> : null
}

export function GarmentImageState({
  status,
  slot,
}: {
  status: "loading" | "error"
  slot: Slot
}): ReactElement {
  return status === "loading" ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 grid place-items-center text-neutral-400/35 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in"
    >
      <span className="aspect-square w-2/5 motion-safe:animate-pulse [&>svg]:size-full">
        <WardrobeIcon name={slot} />
      </span>
    </span>
  ) : (
    <span
      role="img"
      aria-label="Garment preview unavailable"
      title="Garment preview unavailable"
      className="absolute inset-0 grid place-items-center text-neutral-500"
    >
      <ImageOff aria-hidden="true" className="size-1/3 max-h-6 max-w-6" />
    </span>
  )
}
