"use client"

import { Shuffle } from "lucide-react"
import Image from "next/image"
import {
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react"
import type { ClotheslineScene, RackLabelVisibility, RackOutfit } from "@/lib/photo-clothesline"
import { StylePicker } from "@/components/style-picker"

type Playback = "loading" | "playing" | "paused" | "unavailable"

export function Sampayan({ children }: { children: ReactNode }): ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const remixRef = useRef<() => void>(() => {})
  const [pair, setPair] = useState<RackOutfit | null>(null)
  const [playback, setPlayback] = useState<Playback>("loading")
  const [showCanvas, setShowCanvas] = useState(false)
  const [stillReady, setStillReady] = useState(false)
  const [labels, setLabels] = useState<RackLabelVisibility>({ top: false, pants: false })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const abort = new AbortController()
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    let scene: ClotheslineScene | undefined
    let wantsMotion = !preference.matches
    let visible = false
    let loading = false
    let failed = false
    let pendingRemix = false

    function sync(): void {
      if (abort.signal.aborted || failed) return
      const inView = visible && !document.hidden
      if (scene) {
        scene.setRunning(wantsMotion && inView)
        setPlayback(wantsMotion ? "playing" : "paused")
      } else if (inView && !loading) {
        void load()
      } else if (!wantsMotion) {
        setPlayback("paused")
      }
    }

    function showStill(): void {
      failed = true
      scene?.dispose()
      scene = undefined
      setShowCanvas(false)
      setPlayback("unavailable")
    }

    async function load(): Promise<void> {
      if (!canvas) return
      loading = true
      setPlayback("loading")
      try {
        const { createPhotoClothesline } =
          await import("@/lib/photo-clothesline")
        if (abort.signal.aborted || failed) return
        const ready = await createPhotoClothesline(canvas, abort.signal, (visibility) => {
          if (!abort.signal.aborted && !failed) setLabels(visibility)
        })
        if (abort.signal.aborted || failed) {
          ready.dispose()
          return
        }
        scene = ready
        setShowCanvas(true)
        sync()
        if (pendingRemix) setPair(ready.remix())
      } catch {
        if (!abort.signal.aborted) showStill()
      }
    }

    function applyPreference(): void {
      wantsMotion = !preference.matches
      sync()
    }

    remixRef.current = () => {
      if (scene) setPair(scene.remix())
      else if (!failed) {
        pendingRemix = true
        if (!loading) void load()
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(canvas)
    preference.addEventListener("change", applyPreference)
    document.addEventListener("visibilitychange", sync)
    canvas.addEventListener("contextlost", showStill)
    return () => {
      abort.abort()
      observer.disconnect()
      preference.removeEventListener("change", applyPreference)
      document.removeEventListener("visibilitychange", sync)
      canvas.removeEventListener("contextlost", showStill)
      scene?.dispose()
    }
  }, [])

  function garmentLabels(placement: "headline" | "rack"): ReactElement {
    const besideHeadline = placement === "headline"
    const topPosition = besideHeadline ? "right-full bottom-[4%] mr-6" : "top-[4%] left-1/2 -translate-x-[78%]"
    const pantsPosition = besideHeadline ? "left-full top-[32%] ml-6" : "top-[45%] left-1/2 -translate-x-[22%]"
    return (
    <>
      <span className={`absolute ${topPosition} -rotate-6 rounded-full bg-[#335af4] px-3 py-1 text-xs font-medium whitespace-nowrap text-white after:absolute after:bottom-[-3px] after:left-[75%] after:size-2 after:rotate-45 after:bg-inherit motion-safe:transition-opacity motion-safe:duration-200 ${showCanvas && (besideHeadline || labels.top) ? "opacity-100" : "opacity-0"}`}>
        {pair?.top ?? "Knit polo"}
      </span>
      <span className={`absolute ${pantsPosition} rotate-6 rounded-full bg-[#a7e6c6] px-3 py-1 text-xs font-medium whitespace-nowrap text-[#205239] after:absolute after:bottom-[-3px] after:left-[19%] after:size-2 after:rotate-45 after:bg-inherit motion-safe:transition-opacity motion-safe:duration-200 ${showCanvas && (besideHeadline || labels.pants) ? "opacity-100" : "opacity-0"}`}>
        {pair?.pants ?? "Carpenter jeans"}
      </span>
    </>
    )
  }

  return (
    <>
      <div className="mx-auto w-fit max-w-full px-1.5 pt-[clamp(1rem,7.3dvh,5.75rem)] sm:px-3">
        <div className="relative">
          {children}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
            {garmentLabels("headline")}
          </div>
        </div>
      </div>
      <div data-enter="2" className="mt-[clamp(0.75rem,2.8dvh,2rem)] mb-[clamp(0.75rem,2.2dvh,1.5rem)] flex flex-wrap items-center justify-center gap-2 px-3">
        <StylePicker />
        <button
          type="button"
          aria-controls="clothes-rack"
          disabled={playback === "unavailable"}
          onClick={() => remixRef.current()}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#7634cb] bg-linear-to-b from-[#9145e6] to-[#6928bf] px-3 text-sm font-medium text-white shadow-[inset_0_1px_0_#ffffff57,0_1px_2px_#40107933] hover:to-[#5920aa] focus-visible:outline-2 focus-visible:outline-offset-4 active:shadow-[inset_0_1px_3px_#38116466] disabled:opacity-50 sm:px-5"
        >
          <Shuffle size={16} aria-hidden="true" /> Remix the rack
        </button>
        <span role="status" className="sr-only">
          {playback === "unavailable"
            ? "Rack remix unavailable."
            : pair && `${pair.top} with ${pair.pants.toLowerCase()}`}
        </span>
      </div>
      <figure
        id="clothes-rack"
        aria-label="The clothes rack: five tops above four pairs of pants on two clotheslines."
        tabIndex={-1}
        data-playback={playback}
        className="scroll-mt-3 motion-safe:supports-[animation-timeline:view()]:animate-surface-fade motion-safe:supports-[animation-timeline:view()]:[animation-direction:reverse] motion-safe:supports-[animation-timeline:view()]:[animation-range:exit_0%_exit_95%] motion-safe:supports-[animation-timeline:view()]:[animation-timeline:view(block_0px)]"
      >
        <div className="relative h-[calc(clamp(20.8rem,85.8dvh,83.2rem)*1.1)] overflow-hidden">
            <svg aria-hidden="true" viewBox="0 0 1586 854" preserveAspectRatio="none" className={`absolute inset-0 h-full w-full fill-none stroke-[#87847b] motion-safe:transition-opacity motion-safe:duration-300 ${showCanvas || stillReady ? "opacity-0" : "opacity-100"}`}>
              <path d="M0 32 Q793 88 1586 32 M0 381 Q793 433 1586 381" vectorEffect="non-scaling-stroke" strokeWidth="1.6" />
            </svg>
          {playback === "unavailable" && <Image
            src="/sampayan/preview.webp"
            alt="Five tops on wooden pegs above a second clothesline of light jeans, dark carpenter jeans, pleated trousers, and olive cargos."
            width={1586}
            height={854}
            unoptimized
            onLoad={() => setStillReady(true)}
            className="absolute top-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2"
          />}
          <noscript>
            <Image src="/sampayan/preview.webp" alt="Tops and pants hanging on two clotheslines" width={1586} height={854} unoptimized className="absolute top-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 bg-[#f4f4f2]" />
          </noscript>
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className={`absolute inset-0 block h-full w-full motion-safe:transition-opacity motion-safe:duration-300 ${showCanvas ? "opacity-100" : "opacity-0"}`}
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 lg:hidden">
            {garmentLabels("rack")}
          </div>
        </div>
      </figure>
    </>
  )
}
