"use client"

import { useEffect } from "react"
import { animate } from "motion/mini"

/** Animate only the elements in the initial viewport, including on a restored scroll position. */
export function LandingMotion(): null {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    if (preference.matches) return
    const active = new Set<ReturnType<typeof animate>>()
    const observer = new IntersectionObserver((entries) => {
      observer.disconnect()
      if (preference.matches) return
      for (const { target, intersectionRect } of entries) {
        if (!intersectionRect.width || !intersectionRect.height) continue
        const delay = Number(target.getAttribute("data-enter")) * 0.065
        const entrance = animate(
          target,
          { opacity: [0.12, 1], transform: ["translateY(14px)", "translateY(0px)"] },
          { duration: 0.48, delay, ease: [0.2, 0.75, 0.25, 1] },
        )
        active.add(entrance)
        entrance.then(() => active.delete(entrance))
      }
    })
    for (const target of document.querySelectorAll("#top [data-enter]")) {
      observer.observe(target)
    }
    function finishEntrances(): void {
      for (const animation of active) animation.complete()
      active.clear()
    }
    preference.addEventListener("change", finishEntrances)
    return () => {
      observer.disconnect()
      finishEntrances()
      preference.removeEventListener("change", finishEntrances)
    }
  }, [])
  return null
}
