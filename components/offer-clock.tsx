"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

export function OfferClock({ endsAt, active }: { endsAt: string | null; active: boolean }) {
  const router = useRouter()
  useEffect(() => {
    if (!endsAt) return
    const end = Date.parse(endsAt)
    const start = end - 7 * 24 * 60 * 60 * 1000
    let timer: ReturnType<typeof setTimeout>
    function sync(): void {
      clearTimeout(timer)
      const now = Date.now()
      if ((now >= start && now < end) !== active) {
        router.refresh()
        return
      }
      const boundary = now < start ? start : end
      if (boundary > now) timer = setTimeout(sync, boundary - now + 100)
    }
    sync()
    window.addEventListener("focus", sync)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("focus", sync)
    }
  }, [active, endsAt, router])
  return null
}
