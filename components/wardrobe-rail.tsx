"use client"

import Image from "next/image"
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react"
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react"
import {
  memo,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from "react"
import { GarmentArt } from "@/components/studio-rack"
import type { Garment, Slot } from "@/lib/studio-wardrobe"

type RailProps = {
  garments: Garment[]
  slot: Slot
  preview?: boolean
  onEdit?: (piece: Garment, trigger: HTMLButtonElement) => void
  favoriteButton?: (piece: Garment) => ReactNode
}

const control =
  "grid size-10 shrink-0 place-items-center rounded-full text-neutral-700 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-1 disabled:opacity-30"
const turn = { duration: 0.38, ease: [0.22, 0.74, 0.18, 1] } as const
const settle = { stiffness: 280, damping: 30, mass: 0.9 }

function FallbackHanger({ slot }: { slot: Slot }): ReactElement {
  const wood = useId()
  const top = slot === "top"
  return (
    <span aria-hidden className="absolute inset-x-0 top-0 flex justify-center">
      <svg
        viewBox="0 0 24 40"
        className="absolute -top-1 h-[calc(var(--neck)+8px)] overflow-visible fill-none stroke-[#686866] stroke-[1.8]"
      >
        <path d="M5 12a7 7 0 1 1 12 4l-5 5v18" strokeLinecap="round" />
        <path
          d="M6 9a6 6 0 0 1 10-2M13 22v12"
          stroke="#dededb"
          strokeWidth=".7"
        />
      </svg>
      <svg
        viewBox="0 0 180 54"
        className={`absolute top-[calc(var(--neck)-3px)] overflow-visible ${top ? "w-[36%]" : "w-[51%]"}`}
      >
        <defs>
          <linearGradient id={wood} x2="0" y2="1">
            <stop stopColor="#71452c" />
            <stop offset=".2" stopColor="#b97c4c" />
            <stop offset=".6" stopColor="#995a34" />
            <stop offset="1" stopColor="#663d26" />
          </linearGradient>
        </defs>
        {top ? (
          <path
            fill={`url(#${wood})`}
            d="M1 54Q0 45 12 40L73 7Q81 4 83 0h14q2 4 10 7l61 33q12 5 11 14l-2 5-69-35q-18-8-36 0L3 59Z"
          />
        ) : (
          <>
            <rect
              x="5"
              y="0"
              width="170"
              height="10"
              rx="3"
              fill={`url(#${wood})`}
            />
            {[48, 120].map((x) => (
              <g key={x}>
                <rect
                  x={x}
                  y="-2"
                  width="12"
                  height="28"
                  rx="2"
                  fill="#74726d"
                />
                <path
                  d={`M${x + 2} 1h8m-7 3v11`}
                  stroke="#e1dfda"
                  strokeWidth="2"
                />
              </g>
            ))}
          </>
        )}
      </svg>
    </span>
  )
}

const HangingPiece = memo(function HangingPiece({
  piece,
  direction,
  scroll,
  order,
  preview,
  reduced,
}: {
  piece: Garment
  direction: number
  scroll: MotionValue<number>
  order: number
  preview: boolean
  reduced: boolean
}): ReactElement {
  const [failedSrc, setFailedSrc] = useState("")
  const active = direction === 0
  const pair = piece.hangerSrc !== failedSrc ? piece.hangerSrc : undefined
  const duration = reduced ? { duration: 0 } : turn
  const layoutId =
    active && !preview && !reduced ? "piece-" + piece.id : undefined

  const offset = useSpring(direction * 18, settle)
  useEffect(() => {
    offset.set(direction * 18)
  }, [direction, offset])
  const x = useTransform(offset, (value) => value + "%")

  // The hook moves with the rail. The hem lags and swings past it on release.
  const hook = useTransform(() => offset.get() - scroll.get() * 0.09)
  const hem = useSpring(hook, {
    stiffness: 165,
    damping: 11,
    mass: (piece.slot === "top" ? 0.85 : 1.05) + (order % 3) * 0.075,
    restDelta: 0.01,
  })
  const sway = useTransform(() => {
    const lag = hook.get() - hem.get()
    return 3.2 * Math.tanh(lag / (piece.slot === "top" ? 10 : 13))
  })
  // Older sprite sheets and catalog cutouts have more clear space above the fabric.
  const inset =
    piece.art.kind === "sheet"
      ? "-translate-y-[7%]"
      : piece.art.kind === "image"
        ? "-translate-y-[3%]"
        : ""

  return (
    <span
      aria-hidden
      className="pointer-events-none absolute -inset-x-1/2 -inset-y-3 flex justify-center overflow-clip py-3"
    >
      <motion.span
        style={{
          x: reduced ? direction * 18 + "%" : x,
          rotate: reduced ? 0 : sway,
        }}
        className="relative block w-(--piece) shrink-0 origin-top drop-shadow-[0_5px_5px_#30291c0a]"
      >
        {pair ? (
          // Each half contains the whole garment and hanger. The hook starts 14px into a 720px frame.
          <motion.span
            layoutId={layoutId}
            transition={duration}
            className="absolute -top-[calc(1.95%+3px)] left-0 size-full"
          >
            {(["front", "side"] as const).map((view) => {
              const front = view === "front"
              const visible = active === front
              return (
                <motion.span
                  key={view}
                  className="absolute inset-0 origin-top overflow-hidden"
                  initial={false}
                  animate={{
                    opacity: visible ? 1 : 0,
                    rotateY: visible ? 0 : front ? 70 : -24,
                  }}
                  transition={
                    reduced
                      ? duration
                      : {
                          ...turn,
                          opacity: { duration: 0.21, ease: "easeInOut" },
                        }
                  }
                >
                  <Image
                    src={pair}
                    width={1440}
                    height={720}
                    alt=""
                    unoptimized
                    draggable={false}
                    loading={active ? "eager" : "lazy"}
                    onError={() => setFailedSrc(pair)}
                    className={`block h-full w-[200%] max-w-none ${front ? "" : "-translate-x-1/2"}`}
                  />
                </motion.span>
              )
            })}
          </motion.span>
        ) : (
          <motion.span
            layoutId={layoutId}
            initial={false}
            animate={{
              transformPerspective: 900,
              rotateY: active ? 0 : 43,
              scale: active ? 1 : 0.88,
            }}
            transition={duration}
            className="absolute inset-0 origin-top"
          >
            <FallbackHanger slot={piece.slot} />
            <span
              className={`absolute inset-x-0 top-[calc(var(--neck)+var(--piece)*.022)] bottom-0 ${inset}`}
            >
              <GarmentArt
                garment={piece}
                selected={active}
                className="size-full [&_img]:object-top"
              />
            </span>
          </motion.span>
        )}
      </motion.span>
    </span>
  )
})

type RailDrag = {
  id: number
  x: number
  y: number
  left: number
  lastX: number
  time: number
  velocity: number
}

function revealPiece(
  list: HTMLUListElement,
  cell: Element,
  instant: boolean
): void {
  // The front view is twice the slot width. Move only enough to expose its edge.
  const bounds = cell.getBoundingClientRect()
  const viewport = list.getBoundingClientRect()
  const margin = bounds.width / 2
  const left = bounds.left - margin - viewport.left
  const right = bounds.right + margin - viewport.right
  const offset = Math.min(0, left) || Math.max(0, right)
  if (Math.abs(offset) > 1)
    list.scrollBy({ left: offset, behavior: instant ? "instant" : "smooth" })
}

export function WardrobeRail({
  garments,
  slot,
  preview = false,
  onEdit,
  favoriteButton,
}: RailProps): ReactElement | null {
  const reduced = Boolean(useReducedMotion())
  const track = useRef<HTMLUListElement>(null)
  const scroll = useMotionValue(0)
  const drag = useRef<RailDrag | null>(null)
  const glide = useRef<{ stop: () => void } | null>(null)
  const swiped = useRef(false)
  const [activeId, setActiveId] = useState(garments[1]?.id ?? garments[0]?.id)
  const index = Math.max(
    0,
    garments.findIndex((piece) => piece.id === activeId)
  )
  useEffect(() => {
    const list = track.current
    if (!list) return
    const observer = new ResizeObserver(() => {
      const active = list.querySelector('button[aria-pressed="true"]')
      if (active) revealPiece(list, active, true)
    })
    observer.observe(list)
    return () => {
      observer.disconnect()
      glide.current?.stop()
    }
  }, [])
  const piece = garments[index]
  if (!piece) return null

  function stopGlide(): void {
    glide.current?.stop()
    glide.current = null
  }

  function select(next: number, focus = false): void {
    const item = garments[next]
    const list = track.current
    const cell = list?.children[next]
    if (!list || !item || !cell) return
    stopGlide()
    setActiveId(item.id)
    if (focus) cell.querySelector("button")?.focus({ preventScroll: true })

    revealPiece(list, cell, reduced)
  }

  function startDrag(event: PointerEvent<HTMLUListElement>): void {
    if (!event.isPrimary || event.button !== 0) return
    stopGlide()
    swiped.current = false
    const list = event.currentTarget
    list.scrollTo({ left: list.scrollLeft, behavior: "instant" })
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: list.scrollLeft,
      lastX: event.clientX,
      time: event.timeStamp,
      velocity: 0,
    }
  }

  function moveDrag(event: PointerEvent<HTMLUListElement>): void {
    const start = drag.current
    if (!start || start.id !== event.pointerId || !event.buttons) return
    const list = event.currentTarget
    const dx = event.clientX - start.x
    if (!swiped.current) {
      if (Math.abs(dx) <= Math.max(5, Math.abs(event.clientY - start.y))) return
      list.setPointerCapture(event.pointerId)
      swiped.current = true
    }
    const elapsed = event.timeStamp - start.time
    if (elapsed > 0) {
      const velocity = (start.lastX - event.clientX) / elapsed
      start.velocity = start.velocity * 0.35 + velocity * 0.65
      start.lastX = event.clientX
      start.time = event.timeStamp
    }
    list.scrollLeft = start.left - dx
  }

  function endDrag(event: PointerEvent<HTMLUListElement>): void {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    drag.current = null
    if (!swiped.current) return
    const list = event.currentTarget
    const max = list.scrollWidth - list.clientWidth
    const dx = start.x - event.clientX
    if (max <= 1) {
      if (Math.abs(dx) > 24) select(index + Math.sign(dx))
      return
    }

    // A paused hand releases exactly where it stopped. A flick coasts briefly.
    const speed =
      reduced || event.timeStamp - start.time > 80 ? 0 : start.velocity
    const travel = Math.max(
      -list.clientWidth,
      Math.min(list.clientWidth, speed * 150)
    )
    const from = list.scrollLeft
    const to = Math.min(max, Math.max(0, from + travel))
    const first = list.children[0] as HTMLElement
    const step = first.getBoundingClientRect().width
    const nearest = Math.round(
      (to + list.clientWidth / 2 - first.offsetLeft) / step - 0.5
    )
    const item = garments[Math.max(0, Math.min(garments.length - 1, nearest))]
    setActiveId(item.id)
    if (Math.abs(to - from) < 1) return
    glide.current = animate(from, to, {
      duration: Math.min(0.45, Math.abs((3 * (to - from)) / speed) / 1000),
      ease: (t) => 1 - (1 - t) ** 3,
      onUpdate: (left) => {
        list.scrollLeft = left
      },
      onComplete: () => {
        glide.current = null
      },
    })
  }

  return (
    <div className="@container min-w-0">
      <div
        className={`relative pt-3 [--neck:26px] ${preview ? "[--neck:17px] [--piece:min(46cqw,9rem)]" : "[--piece:clamp(8rem,45cqw,17.5rem)]"}`}
      >
        <div
          aria-hidden
          className="absolute inset-x-0 top-3 h-[5px] rounded-full bg-[linear-gradient(#7e7e78,#fafaf7_28%,#b8b9b5_50%,#686863_88%)] shadow-[0_3px_5px_#39372d0c]"
        />
        <ul
          ref={track}
          aria-label={slot === "top" ? "Tops rail" : "Pants rail"}
          className="relative -mt-3 flex cursor-grab touch-pan-y touch-pinch-zoom [scrollbar-width:none] justify-center-safe overflow-x-auto overscroll-x-contain px-[calc(var(--piece)*.25)] pt-3 pb-5 select-none active:cursor-grabbing"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={() => {
            drag.current = null
          }}
          onWheel={stopGlide}
          onScroll={(event) => scroll.set(event.currentTarget.scrollLeft)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
            event.preventDefault()
            select(index + (event.key === "ArrowLeft" ? -1 : 1), true)
          }}
        >
          {garments.map((garment, i) => {
            const active = index === i
            // The artwork shifts 18% of its width, or 36% of a half-width slot.
            const hitArea = active
              ? "before:-inset-x-[36%]"
              : i < index
                ? "before:-left-[36%] before:w-full"
                : "before:-right-[36%] before:w-full"
            return (
              <li
                key={garment.id}
                className={`pointer-events-none relative w-[calc(var(--piece)*.5)] shrink-0 ${active ? "z-10" : ""}`}
              >
                <button
                  type="button"
                  data-wardrobe-card={garment.id}
                  aria-label={garment.name}
                  aria-pressed={active}
                  aria-haspopup={active && !preview ? "dialog" : undefined}
                  tabIndex={active ? 0 : -1}
                  className={`pointer-events-none relative block h-(--piece) w-full cursor-[inherit] rounded-lg before:pointer-events-auto before:absolute before:inset-y-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#245be0] ${hitArea}`}
                  onPointerMove={(e) => {
                    if (
                      !active &&
                      e.pointerType === "mouse" &&
                      !e.buttons &&
                      !glide.current
                    )
                      select(i)
                  }}
                  onFocus={(e) => {
                    if (e.currentTarget.matches(":focus-visible")) select(i)
                  }}
                  onClick={(event) => {
                    if (swiped.current && event.detail) return
                    if (active) onEdit?.(garment, event.currentTarget)
                    else select(i)
                  }}
                >
                  <HangingPiece
                    piece={garment}
                    direction={Math.sign(i - index)}
                    scroll={scroll}
                    order={i}
                    reduced={reduced}
                    preview={preview}
                  />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="relative flex items-center justify-center gap-1 sm:gap-3">
        {garments.length > 1 && (
          <button
            type="button"
            className={control}
            disabled={!index}
            aria-label={`Previous ${slot}`}
            onClick={() => select(index - 1)}
          >
            <ChevronLeft size={18} />
          </button>
        )}
        <span
          className="min-w-0 text-center text-sm font-medium break-words"
          aria-live="polite"
        >
          {piece.name}
        </span>
        {!preview && (
          <div className="flex shrink-0 items-center">
            {favoriteButton?.(piece)}
            <button
              type="button"
              className={control}
              aria-label={"Edit " + piece.name}
              aria-haspopup="dialog"
              onClick={(event) => onEdit?.(piece, event.currentTarget)}
            >
              <Pencil size={15} />
            </button>
          </div>
        )}
        {garments.length > 1 && (
          <button
            type="button"
            className={control}
            disabled={index === garments.length - 1}
            aria-label={`Next ${slot}`}
            onClick={() => select(index + 1)}
          >
            <ChevronRight size={18} />
          </button>
        )}
      </div>
    </div>
  )
}
