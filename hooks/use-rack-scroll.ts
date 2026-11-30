import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react"
import type { Slot } from "@/lib/studio-wardrobe"

export type ReportPosition = (slot: Slot, position: number) => void
type ScrollClock = { start: number; duration: number }
export type RemixRoll = { start: number; targets: Record<Slot, number | null> }

export function wrap(index: number, count: number): number {
  return ((index % count) + count) % count
}

// The same garment repeats every lap. Choose its nearest occurrence.
export function nearestSlot(
  position: number,
  index: number,
  count: number
): number {
  return index + count * Math.round((position - index) / count)
}

function glideDuration(slots: number): number {
  return 300 + 340 * Math.abs(slots)
}

export function useRackScroll(
  slot: Slot,
  index: number,
  count: number,
  reportPosition: ReportPosition,
  roll: RemixRoll | null
): {
  position: number
  destination: RefObject<number>
  glide: (to: number, timing?: ScrollClock) => void
  paint: (value: number) => void
  stop: () => void
} {
  const [position, setPosition] = useState(index)
  const displayed = useRef(index)
  const destination = useRef(index)
  const frame = useRef(0)

  const paint = useCallback(
    (value: number): void => {
      displayed.current = value
      reportPosition(slot, value)
      setPosition(value)
    },
    [reportPosition, slot]
  )

  const stop = useCallback((): void => {
    cancelAnimationFrame(frame.current)
  }, [])

  const glide = useCallback(
    (to: number, timing?: ScrollClock): void => {
      stop()
      const from = displayed.current
      destination.current = to
      const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
      if (from === to) return
      const { start, duration } = timing ?? {
        start: performance.now(),
        duration: glideDuration(to - from),
      }
      function tick(now: number): void {
        const t = Math.min(1, Math.max(0, (now - start) / duration))
        if (t === 1 || preference.matches) {
          paint(to)
          return
        }
        // Smoothstep starts and finishes at zero speed, without overshooting.
        const eased = t * t * (3 - 2 * t)
        paint(from + (to - from) * eased)
        frame.current = requestAnimationFrame(tick)
      }
      frame.current = requestAnimationFrame(tick)
    },
    [paint, stop]
  )

  useLayoutEffect(() => {
    reportPosition(slot, displayed.current)
    return stop
  }, [reportPosition, slot, stop])

  useLayoutEffect(() => {
    const alreadyTargeted =
      nearestSlot(destination.current, index, count) === destination.current
    const remixTarget = roll?.targets[slot]
    if (roll && remixTarget != null) {
      glide(remixTarget, { start: roll.start, duration: 500 })
    } else if (!alreadyTargeted) {
      glide(nearestSlot(displayed.current, index, count))
    }
  }, [roll, count, glide, index, slot])

  return { position, destination, glide, paint, stop }
}
