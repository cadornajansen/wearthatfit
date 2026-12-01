"use client"

import { useEffect, useState, type ReactElement } from "react"

function formatRemaining(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds / 3600) % 24
  const minutes = Math.floor(seconds / 60) % 60
  const pad = (value: number): string => String(value).padStart(2, "0")
  return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds % 60)}s`
}

export function OfferCountdown({ endsAt }: { endsAt: string }): ReactElement {
  const [seconds, setSeconds] = useState<number | null>(null)

  useEffect(() => {
    const deadline = Date.parse(endsAt)
    let timer: ReturnType<typeof setTimeout>
    function tick(): void {
      clearTimeout(timer)
      const remaining = Math.max(0, deadline - Date.now())
      setSeconds(Math.ceil(remaining / 1000))
      if (remaining > 0) timer = setTimeout(tick, remaining % 1000 || 1000)
    }
    timer = setTimeout(tick, 0)
    document.addEventListener("visibilitychange", tick)
    return () => {
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [endsAt])

  return (
    <span role="timer" aria-live="off" className="whitespace-nowrap tabular-nums">
      {seconds === 0 ? "Offer ended" : `Ends in ${seconds === null ? "—d —h —m —s" : formatRemaining(seconds)}`}
    </span>
  )
}
