"use client"

import { WardrobeIcon } from "@/components/wardrobe-icon"
import { playStudioSound } from "@/lib/studio-sound"
import { GarmentImage } from "@/components/garment-image"
import { motion } from "motion/react"
import { ChevronLeft, ChevronRight, LockKeyhole } from "lucide-react"
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent,
  type ReactElement,
} from "react"

import {
  nearestSlot,
  useRackScroll,
  wrap,
  type ReportPosition,
  type RemixRoll,
} from "@/hooks/use-rack-scroll"
import type { Garment, Slot } from "@/lib/studio-wardrobe"
import type { ImagePriority } from "@/lib/studio-image-cache"

function thumbnailSource(source: string): string {
  if (source.startsWith("/studio/"))
    return source.replace("/studio/", "/studio/thumbs/")
  if (source.startsWith("/api/media/")) return source + "?size=thumb"
  return source
}

export function GarmentArt({
  garment,
  className = "",
  selected,
  priority,
  thumbnail = false,
}: {
  garment: Garment
  className?: string
  selected?: boolean
  priority?: ImagePriority
  thumbnail?: boolean
}): ReactElement {
  const top = garment.slot === "top"
  const shape = top ? "aspect-square" : "aspect-[5/6]"

  const src =
    garment.art.kind === "sheet"
      ? top
        ? "/studio/tops.webp"
        : "/studio/pants.webp"
      : garment.art.src
  return (
    <GarmentImage
      key={src}
      src={thumbnail ? thumbnailSource(src) : src}
      slot={garment.slot}
      selected={selected}
      priority={priority ?? (thumbnail ? "low" : undefined)}
      frame={
        garment.art.kind === "sheet"
          ? { index: garment.art.index, count: top ? 5 : 4 }
          : undefined
      }
      className={`${shape} ${className}`}
    />
  )
}

type RackProps = {
  slot: Slot
  garments: Garment[]
  selected: Garment
  locked: boolean
  reportPosition: ReportPosition
  roll: RemixRoll | null
  onSelect: (garment: Garment) => void
}

type Gesture = {
  id: number
  x: number
  y: number
  start: number
  spacing: number
  dragging: boolean
}

const wideRack = "(min-width: 640px)"
const isWideRack = (): boolean => window.matchMedia(wideRack).matches
const initialWideRack = (): boolean => false
function subscribeRackWidth(notify: () => void): () => void {
  const media = window.matchMedia(wideRack)
  media.addEventListener("change", notify)
  return () => media.removeEventListener("change", notify)
}

const arrowStyle =
  "absolute top-1/2 z-40 grid size-11 -translate-y-1/2 place-items-center rounded-full text-[#353935] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2753bf] disabled:opacity-30 after:absolute after:inset-1.5 after:-z-10 after:rounded-full after:border after:border-black/12 after:bg-[#fbfbf9] after:shadow-[0_1px_2px_#0000000d] hover:after:bg-white"
// Percentages align the torso hem and waistband inside each transparent cutout.
const closetWaistOffsets: Record<string, [number, number]> = {
  "/studio/closet/ivory-button-shirt.webp": [-2, 17],
  "/studio/closet/chest-logo-tee.webp": [0, 18],
  "/studio/closet/leather-clasp-jacket.webp": [-2, 17],
  "/studio/closet/king-jersey.webp": [-1, 22],
  "/studio/closet/racing-long-sleeve.webp": [-2, 13],
  "/studio/closet/diagonal-fleece.webp": [0, 23],
  "/studio/closet/cream-wide-trousers.webp": [2, -7],
  "/studio/closet/sage-pocket-cargos.webp": [1, -7],
  "/studio/closet/washed-charcoal-jeans.webp": [2.2, -7],
  "/studio/closet/black-wide-trousers.webp": [-1.5, -7],
  "/studio/closet/black-pleat-pants.webp": [1.5, -7],
  "/studio/closet/side-stripe-pants.webp": [-0.5, -7],
}

function artOffset(garment: Garment): [number, number] {
  if (garment.art.kind === "photo") return [0, 0]
  // Account wardrobes assign their own IDs to the same catalog artwork.
  if (garment.art.kind === "image") {
    const waist = closetWaistOffsets[garment.art.src]
    if (waist) return waist
  }
  if (garment.slot === "pants")
    return [0, garment.art.kind === "sheet" ? -12 : -7]
  if (garment.art.kind === "image") return [0, 5.5]
  const horizontal = [5, 4, 2, -2, -7]
  const vertical = [17, 13, 15, 13, 16]
  return [horizontal[garment.art.index], vertical[garment.art.index]]
}

export function StudioRack(props: RackProps): ReactElement {
  // A new filter has a different set of neighbors and starts its own track.
  return (
    <RackTrack
      key={props.garments.map((item) => item.id).join("|")}
      {...props}
    />
  )
}

function RackTrack({
  slot,
  garments,
  selected,
  locked,
  reportPosition,
  roll,
  onSelect,
}: RackProps): ReactElement {
  const top = slot === "top"
  const index = garments.findIndex((item) => item.id === selected.id)
  const count = garments.length
  const {
    position: visualPosition,
    fabricSkew,
    destination,
    glide,
    paint,
    stop,
  } = useRackScroll(slot, index, count, reportPosition, roll)
  const center = Math.round(visualPosition)
  const surface = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const dragged = useRef(false)
  const wide = useSyncExternalStore(
    subscribeRackWidth,
    isWideRack,
    initialWideRack
  )
  const [navigated, setNavigated] = useState(false)
  const warmOverscan = wide || navigated || roll !== null

  function selectCursor(to: number): void {
    setNavigated(true)
    glide(to)
    onSelect(garments[wrap(to, count)])
  }

  function advance(step: number): void {
    if (step && count > 1) {
      playStudioSound(step < 0 ? "previous" : "next")
      selectCursor(destination.current + step)
    }
  }

  const wheelStep = useEffectEvent((step: number): void => advance(step))
  useEffect(() => {
    const node = surface.current
    if (!node || count < 2) return
    let total = 0
    let stepped = false
    let lastTime = -Infinity
    function wheel(event: WheelEvent): void {
      if (event.ctrlKey) return
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY
      if (!delta) return
      event.preventDefault()
      const now = performance.now()
      if (now - lastTime > 160 || Math.sign(delta) !== Math.sign(total)) {
        stepped = false
        total = 0
      }
      lastTime = now
      total +=
        delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 160 : 1)
      // Momentum can deliver dozens of events after the fingers leave a trackpad.
      if (!stepped && Math.abs(total) >= 24) {
        stepped = true
        wheelStep(Math.sign(total))
      }
    }
    node.addEventListener("wheel", wheel, { passive: false })
    return () => node.removeEventListener("wheel", wheel)
  }, [count])

  function movePointer(event: PointerEvent<HTMLDivElement>): void {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    if (!active.dragging) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(event.clientY - active.y))
        return
      active.start = visualPosition
      stop()
      active.dragging = true
      dragged.current = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    paint(active.start - Math.max(-1, Math.min(1, dx / active.spacing)))
  }

  function endPointer(
    event: PointerEvent<HTMLDivElement>,
    canceled: boolean
  ): void {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    const dx = event.clientX - active.x
    const threshold = Math.min(42, event.currentTarget.clientWidth * 0.085)
    if (active.dragging) {
      const to =
        !canceled && Math.abs(dx) > threshold
          ? Math.round(active.start) - Math.sign(dx)
          : nearestSlot(active.start, index, count)
      selectCursor(to)
    }
    gesture.current = null
  }

  return (
    <section
      aria-labelledby={`rack-${slot}`}
      className="relative min-h-0 min-w-0"
    >
      <div
        className={`pointer-events-none absolute inset-x-1 z-40 flex items-center justify-between sm:inset-x-2 ${top ? "top-0" : "bottom-0"}`}
      >
        <h2
          id={`rack-${slot}`}
          className="flex items-center gap-2 text-sm font-semibold tracking-[-0.035em] sm:text-base"
        >
          <WardrobeIcon name={slot} size={16} />
          {top ? "Tops" : "Pants"}
          {locked && <LockKeyhole size={13} aria-label="Locked for remix" />}
        </h2>
      </div>
      <div
        ref={surface}
        role="group"
        aria-label={`${top ? "Tops" : "Pants"} carousel, ${selected.name} selected`}
        tabIndex={0}
        className="relative h-full w-full touch-pan-y overflow-visible rounded-md outline-offset-[-2px] select-none focus-visible:outline-2 focus-visible:outline-[#245be0]"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
          event.preventDefault()
          event.currentTarget.focus({ preventScroll: true })
          advance(event.key === "ArrowLeft" ? -1 : 1)
        }}
        onPointerDown={(event) => {
          dragged.current = false
          if (!event.isPrimary || event.button !== 0 || count < 2) return
          setNavigated(true)
          const slide = event.currentTarget.querySelector("button")
          if (!slide?.offsetWidth) return
          gesture.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            start: visualPosition,
            spacing: slide.offsetWidth,
            dragging: false,
          }
        }}
        onPointerMove={movePointer}
        onPointerUp={(event) => endPointer(event, false)}
        onPointerCancel={(event) => endPointer(event, true)}
        onPointerLeave={() => {
          if (!gesture.current?.dragging) gesture.current = null
        }}
        onClickCapture={(event) => {
          if (dragged.current) {
            event.stopPropagation()
            dragged.current = false
          }
        }}
      >
        <div
          className={`pointer-events-none absolute inset-0 ${top ? "z-20" : "z-10"}`}
        >
          {(count > 1 ? [-2, -1, 0, 1, 2] : [0]).map((position) => {
            const sequence = center + position
            const item = garments[wrap(sequence, count)]
            const distance = sequence - visualPosition
            const edge = Math.min(Math.abs(distance), 1)
            const scale = 1 - edge * edge * (3 - 2 * edge) * 0.24
            const [x, y] = artOffset(item)
            const outside = Math.abs(position) > 1
            const size = top
              ? "w-[min(46cqh,78cqw)] sm:w-[min(46cqh,48cqw)]"
              : item.art.kind === "sheet"
                ? "w-[min(53cqh,88cqw)] sm:w-[min(53cqh,55cqw)]"
                : "w-[min(50cqh,85cqw)] sm:w-[min(50cqh,52cqw)]"
            return (
              <button
                key={sequence}
                type="button"
                tabIndex={-1}
                aria-hidden={
                  outside || (count === 2 && position === -1) || undefined
                }
                aria-label={`Select ${item.name}`}
                aria-pressed={
                  sequence === nearestSlot(visualPosition, index, count)
                }
                onClick={() => {
                  playStudioSound("fabric")
                  selectCursor(sequence)
                }}
                className={`absolute left-1/2 flex w-[57%] justify-center rounded-md outline-none sm:w-1/3 ${top ? "bottom-0" : "top-0"} ${outside ? "pointer-events-none" : "pointer-events-auto"}`}
                style={{
                  transform: `translateX(${(distance - 0.5) * 100}%)`,
                  zIndex: position === 0 ? 1 : 0,
                }}
              >
                <span
                  className={`pointer-events-none block shrink-0 max-sm:scale-[0.85] ${top ? "origin-bottom" : "origin-top"} ${size}`}
                  style={{
                    transform: `scale(${scale}) translate(${x}%, ${y}%)`,
                  }}
                >
                  <motion.span
                    className="block origin-[50%_8%] motion-reduce:transform-none!"
                    style={{ skewX: fabricSkew }}
                  >
                    {(!outside || warmOverscan) && (
                      <GarmentArt
                        garment={item}
                        className="w-full"
                        selected={position === 0}
                        priority={
                          position === 0 ? "high" : outside ? "low" : "auto"
                        }
                      />
                    )}
                  </motion.span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      {([-1, 1] as const).map((step) => (
        <button
          key={step}
          type="button"
          aria-label={`${step < 0 ? "Previous" : "Next"} ${slot}`}
          className={`${arrowStyle} ${step < 0 ? "-left-1 sm:left-0" : "-right-1 sm:right-0"}`}
          onClick={() => advance(step)}
          disabled={count < 2}
        >
          {step < 0 ? (
            <ChevronLeft size={16} aria-hidden="true" />
          ) : (
            <ChevronRight size={16} aria-hidden="true" />
          )}
        </button>
      ))}
    </section>
  )
}
