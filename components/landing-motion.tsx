"use client"

import { useEffect } from "react"
import { animate } from "motion/mini"

function playCard(card: HTMLElement): Animation[] {
  const animations: Animation[] = []
  function play(element: Element, frames: Keyframe[], duration: number, delay = 0): void {
    animations.push(element.animate(frames, {
      duration, delay, fill: "backwards", easing: "cubic-bezier(.2,.75,.25,1)",
    }))
  }

  const hanger = card.querySelector("[data-hanger]")
  if (hanger) {
    const origin = hanger.getBoundingClientRect()
    play(hanger, [{ transform: "rotate(-360deg) scale(.8)" }, { transform: "none" }], 720)
    card.querySelectorAll("[data-garment]").forEach((bubble, index) => {
      const bounds = bubble.getBoundingClientRect()
      const dx = origin.left + origin.width / 2 - bounds.left - bounds.width / 2
      const dy = origin.top + origin.height / 2 - bounds.top - bounds.height / 2
      play(bubble, [
        { transform: `translate(${dx}px,${dy}px) scale(.14)`, opacity: 0 },
        { transform: "scale(1.06)", opacity: 1, offset: .8 },
        { transform: "none", opacity: 1 },
      ], 610, 90 + index * 35)
    })
  }

  card.querySelectorAll<HTMLElement>("[data-pair-panel]").forEach((panel) => {
    const offset = panel.dataset.pairPanel === "top" ? "-100%" : "100%"
    play(panel, [{ transform: `translateY(${offset})` }, { transform: "none" }], 620)
  })
  card.querySelectorAll("[data-pair-letter]").forEach((letter, index) => {
    play(letter, [{ opacity: 0 }, { opacity: 1 }], 55, 200 + index * 43)
  })

  const wash = card.querySelector("[data-mood-wash]")
  if (wash) {
    play(wash, [
      { backgroundSize: "190% 135%, 175% 115%", backgroundPosition: "100% 0%, 0% 0%" },
      { backgroundSize: "155% 125%, 150% 130%", backgroundPosition: "0% 0%, 100% 0%", offset: .52 },
      { backgroundSize: "100% 100%, 100% 100%", backgroundPosition: "0% 0%, 0% 0%" },
    ], 1550)
  }
  return animations
}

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
    const cardAnimations = new Map<HTMLElement, Animation[]>()
    function replay(card: HTMLElement): void {
      if (preference.matches) return
      cardAnimations.get(card)?.forEach((animation) => animation.cancel())
      cardAnimations.set(card, playCard(card))
    }
    function onPointerEnter(event: PointerEvent): void {
      if (event.pointerType !== "touch" && event.currentTarget instanceof HTMLElement) {
        replay(event.currentTarget)
      }
    }
    const cards = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue
        cards.unobserve(entry.target)
        if (!cardAnimations.has(entry.target)) replay(entry.target)
      }
    }, { threshold: 0.12 })
    const wardrobeCards = document.querySelectorAll<HTMLElement>("[data-wardrobe-card]")
    wardrobeCards.forEach((card) => {
      cards.observe(card)
      card.addEventListener("pointerenter", onPointerEnter)
    })
    function finishEntrances(): void {
      for (const animation of active) animation.complete()
      active.clear()
      cards.disconnect()
      for (const sequence of cardAnimations.values()) {
        sequence.forEach((animation) => animation.cancel())
      }
      cardAnimations.clear()
    }
    preference.addEventListener("change", finishEntrances)
    return () => {
      observer.disconnect()
      wardrobeCards.forEach((card) => card.removeEventListener("pointerenter", onPointerEnter))
      finishEntrances()
      preference.removeEventListener("change", finishEntrances)
    }
  }, [])
  return null
}
