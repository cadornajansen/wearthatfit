"use client"

import { useEffect, useRef, type ReactElement, type ReactNode } from "react"

export function MobileMenu({
  children,
  studio = false,
}: {
  children: ReactNode
  studio?: boolean
}): ReactElement {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 40rem)")
    function closeOnDesktop(): void {
      if (desktop.matches) panel.current?.hidePopover()
    }
    desktop.addEventListener("change", closeOnDesktop)
    return () => desktop.removeEventListener("change", closeOnDesktop)
  }, [])

  return (
    <div className="group justify-self-end sm:hidden">
      <button
        type="button"
        popoverTarget="mobile-navigation"
        aria-label="Navigation menu"
        className={`relative grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 ${studio ? "text-white hover:bg-white/10" : "border border-black/10 bg-white/25 text-neutral-900"}`}
      >
        <span
          aria-hidden="true"
          className="absolute h-0.5 w-[18px] -translate-y-[5px] rounded-full bg-current group-has-[:popover-open]:translate-y-0 group-has-[:popover-open]:rotate-45 motion-safe:transition-transform"
        />
        <span
          aria-hidden="true"
          className="absolute h-0.5 w-[18px] rounded-full bg-current group-has-[:popover-open]:opacity-0 motion-safe:transition-opacity"
        />
        <span
          aria-hidden="true"
          className="absolute h-0.5 w-[18px] translate-y-[5px] rounded-full bg-current group-has-[:popover-open]:translate-y-0 group-has-[:popover-open]:-rotate-45 motion-safe:transition-transform"
        />
      </button>
      <div
        id="mobile-navigation"
        ref={panel}
        popover="auto"
        onClick={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("a[href]")
          ) {
            panel.current?.hidePopover()
          }
        }}
        className={`fixed inset-auto ${studio ? "top-14 left-3" : "top-[calc(4.25rem+var(--offer-offset,0rem))] right-5"} m-0 max-h-[calc(100dvh-5rem-var(--offer-offset,0rem))] w-56 max-w-[calc(100vw-2.5rem)] -translate-y-3 overflow-y-auto rounded-2xl border border-black/10 bg-[#f4f4f2]/95 p-3 text-neutral-900 opacity-0 shadow-lg backdrop-blur-xl motion-safe:transition-[translate,opacity,display,overlay] motion-safe:transition-discrete motion-safe:duration-200 motion-safe:ease-out sm:hidden [&:popover-open]:translate-y-0 [&:popover-open]:opacity-100 starting:[&:popover-open]:-translate-y-3 starting:[&:popover-open]:opacity-0`}
      >
        {children}
      </div>
    </div>
  )
}
