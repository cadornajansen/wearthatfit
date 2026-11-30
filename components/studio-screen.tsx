"use client"

import Link from "next/link"
import { HardDrive, Maximize } from "lucide-react"
import { useEffect, useRef, useState, type ReactElement } from "react"
import { StudioWorkspace } from "@/components/studio-workspace"
import { playStudioSound } from "@/lib/studio-sound"

export function StudioScreen(): ReactElement {
  const [headerHidden, setHeaderHidden] = useState(false)
  const hideButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (!headerHidden && restoreFocus.current) {
      hideButton.current?.focus()
      restoreFocus.current = false
    }
    if (!headerHidden) return
    function handleEscape(event: KeyboardEvent): void {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      ) {
        setHeaderHidden(false)
      }
    }
    window.addEventListener("keydown", handleEscape)
    return () => window.removeEventListener("keydown", handleEscape)
  }, [headerHidden])

  function hideHeader(): void {
    playStudioSound("open")
    restoreFocus.current = true
    setHeaderHidden(true)
  }

  function showHeader(): void {
    playStudioSound("fold")
    setHeaderHidden(false)
  }
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f6f6f4] text-[#262825]">
      <header
        inert={headerHidden}
        className={`grid shrink-0 motion-safe:transition-[grid-template-rows] motion-safe:duration-300 motion-safe:ease-in-out ${headerHidden ? "grid-rows-[0fr]" : "grid-rows-[1fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={`border-b border-black/9 motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-in-out ${headerHidden ? "-translate-y-full" : ""}`}
          >
            <div className="mx-auto flex h-12 max-w-[94rem] items-center justify-between gap-4 px-3 sm:h-16 sm:px-8 lg:px-14 [@media(max-height:500px)]:h-10">
              <Link
                href="/"
                aria-label="wearthat home"
                className="inline-flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <svg
                  viewBox="0 0 256 256"
                  aria-hidden="true"
                  className="size-5 fill-[#245be0]"
                >
                  <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
                </svg>
                <span className="text-[1.38rem] leading-none font-semibold tracking-[-0.07em]">
                  wearthat
                </span>
              </Link>
              <div className="flex items-center gap-1 sm:gap-3">
                <button
                  ref={hideButton}
                  type="button"
                  onClick={hideHeader}
                  aria-label="Hide studio header"
                  title="Hide studio header"
                  className="grid size-10 place-items-center rounded-lg hover:bg-black/5 focus-visible:outline-2"
                >
                  <Maximize size={16} aria-hidden="true" />
                </button>
                <span className="flex items-center gap-2 text-xs font-medium text-[#5d615c]">
                  <HardDrive size={15} strokeWidth={1.6} aria-hidden="true" />{" "}
                  On this device
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>
      <main
        aria-label="Outfit studio"
        className="mx-auto min-h-0 w-full max-w-[94rem] flex-1 px-3 py-3 sm:px-8 sm:py-4 lg:px-14 lg:py-5 [@media(max-height:500px)]:py-1.5"
      >
        <StudioWorkspace onShowHeader={headerHidden ? showHeader : undefined} />
      </main>
    </div>
  )
}
