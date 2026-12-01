"use client"
import { useStudioServices } from "@/components/studio-services"

import { useRef, useState, type ReactElement, type ReactNode } from "react"
import type { Currency, PaidTier, PlanTier } from "@/lib/pricing"

type ScheduledQuote = {
  effectiveAt: string
  amount: number
  currency: Currency
}

export function PaidPlanButton({
  tier,
  activeTier,
  manage = false,
  children,
  className,
  onBusyChange,
}: {
  tier: PaidTier
  activeTier?: PlanTier
  manage?: boolean
  children: ReactNode
  className?: string
  onBusyChange?: (busy: boolean) => void
}): ReactElement {
  const { request } = useStudioServices()
  const locked = useRef(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [quote, setQuote] = useState<ScheduledQuote | null>(null)
  const [scheduled, setScheduled] = useState(false)

  async function checkout(): Promise<void> {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    onBusyChange?.(true)
    setMessage("")
    try {
      const response = await request("/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          tier,
          action: manage ? "manage" : quote ? "confirm" : "quote",
        }),
      })
      if (response.status === 401) {
        const signIn = new URL("/auth/google", window.location.origin)
        signIn.searchParams.set("next", "/pricing?tier=" + tier + "#" + tier)
        window.location.assign(signIn)
        return
      }
      const result = await response.json()
      if (!response.ok)
        throw new Error(
          typeof result.error === "string"
            ? result.error
            : "Checkout is unavailable. Try again."
        )
      if (typeof result.url === "string") {
        window.location.assign(result.url)
      } else if (result.kind === "scheduled-quote") {
        setQuote(result)
      } else if (result.kind === "scheduled") {
        setScheduled(true)
        setQuote(null)
        setMessage("Your plan change is scheduled for renewal.")
      } else {
        throw new Error("We couldn’t open checkout. Please try again.")
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Couldn’t reach checkout."
      )
    } finally {
      locked.current = false
      setBusy(false)
      onBusyChange?.(false)
    }
  }

  return (
    <div>
      {quote && (
        <p className="mb-2 text-sm" role="status">
          Switch to {tier === "pro" ? "Pro" : "Influencer"} on{" "}
          {new Date(quote.effectiveAt).toLocaleDateString("en-PH", {
            timeZone: "Asia/Manila",
            dateStyle: "medium",
          })}{" "}
          for{" "}
          {new Intl.NumberFormat("en-PH", {
            style: "currency",
            currency: quote.currency,
          }).format(quote.amount / 100)}
          /month.
        </p>
      )}
      <button
        type="button"
        className={className}
        onClick={() => void checkout()}
        disabled={busy || scheduled || (!manage && activeTier === tier)}
        aria-busy={busy}
      >
        {busy
          ? "Opening billing…"
          : scheduled
            ? "Change scheduled"
            : quote
              ? "Confirm change at renewal"
              : children}
      </button>
      {quote && (
        <button
          className="ml-2 text-sm underline underline-offset-4"
          type="button"
          onClick={() => setQuote(null)}
        >
          Keep my plan
        </button>
      )}
      {message && (
        <p role="status" className="mt-2 text-sm">
          {message}
        </p>
      )}
    </div>
  )
}
