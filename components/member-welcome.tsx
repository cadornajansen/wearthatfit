"use client"

import Link from "next/link"
import { ArrowLeft, ArrowUpRight, Share2, X } from "lucide-react"
import { useEffect, useRef, useState, type ReactElement } from "react"
import { MemberCardPreview, MemberCardShare } from "@/components/member-card"
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogSurface,
  DialogTitle,
} from "@/components/ui/dialog"
import type { MemberCardIdentity } from "@/lib/member-card"
import type { PaidTier } from "@/lib/pricing"

const confirmationDelays = [1000, 2000, 4000, 8000, 16000, 30000]
const welcomeEndpoint = "/api/plan/member-welcome"

async function acknowledgeWelcome(
  visit: string,
  tier: PaidTier
): Promise<void> {
  for (const delay of [0, ...confirmationDelays]) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
    try {
      const response = await fetch(welcomeEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "presented", visit, tier }),
        keepalive: true,
      })
      if (response.status < 500 && response.status !== 429) return
    } catch {
      // A dropped acknowledgement can safely be sent again for this visit.
    }
  }
}

function clearCheckoutHint(): void {
  const url = new URL(window.location.href)
  if (
    url.pathname !== "/studio" ||
    url.searchParams.get("checkout") !== "returned"
  )
    return
  url.searchParams.delete("checkout")
  const hint = url.searchParams.get("tier")
  if (hint === "pro" || hint === "influencer") url.searchParams.delete("tier")
  window.history.replaceState(
    window.history.state,
    "",
    url.pathname + url.search + url.hash
  )
}

export function MemberWelcome({
  displayName,
  handle,
  checkoutReturn,
  expectedTier,
}: {
  displayName: string | null
  handle: string | null
  checkoutReturn: boolean
  expectedTier?: PaidTier
}): ReactElement {
  const visit = useRef("")
  const presented = useRef(false)
  const [tier, setTier] = useState<PaidTier | null>(null)
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let fetching = false
    let reserved = false
    let retry = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new MutationObserver(() => void check())

    function stop(): void {
      controller.abort()
      clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener("visibilitychange", visibilityChanged)
    }

    function visibilityChanged(): void {
      if (reserved && document.hidden && !presented.current) {
        // If the tab hid before the opening animation finished, reacquire its lease on return.
        reserved = false
        setTier(null)
        observer.observe(document.body, { childList: true, subtree: true })
      }
      if (!document.hidden) void check()
    }

    function canOpen(): boolean {
      return (
        !document.hidden &&
        !document.querySelector('[role="dialog"], dialog[open]')
      )
    }

    async function check(): Promise<void> {
      if (
        controller.signal.aborted ||
        fetching ||
        reserved ||
        presented.current ||
        timer !== undefined ||
        !canOpen()
      )
        return
      fetching = true
      let retryDelay: number | undefined
      try {
        visit.current ||= crypto.randomUUID()
        const response = await fetch(welcomeEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "reserve",
            visit: visit.current,
            expectedTier: checkoutReturn ? expectedTier : undefined,
          }),
          signal: controller.signal,
        })
        if (response.status >= 500 || response.status === 429)
          throw new Error("Retry reservation")
        if (!response.ok) return stop()
        const claim = await response.json()
        if (controller.signal.aborted) return
        if (claim?.tier === "pro" || claim?.tier === "influencer") {
          // Another Studio dialog (or a hidden tab) may have interrupted this request.
          if (!canOpen()) return
          reserved = true
          observer.disconnect()
          setTier(claim.tier)
          return
        }
        if (
          typeof claim?.retryAfterMs === "number" &&
          Number.isFinite(claim.retryAfterMs)
        )
          retryDelay = Math.max(250, claim.retryAfterMs)
        else if (checkoutReturn) retryDelay = confirmationDelays[retry++]
      } catch {
        retryDelay = confirmationDelays[retry++]
      } finally {
        fetching = false
      }
      if (controller.signal.aborted) return
      if (retryDelay !== undefined) {
        timer = setTimeout(() => {
          timer = undefined
          void check()
        }, retryDelay)
      } else {
        stop()
        if (checkoutReturn) clearCheckoutHint()
      }
    }

    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener("visibilitychange", visibilityChanged)
    void check()
    return stop
  }, [checkoutReturn, expectedTier])

  function markPresented(): void {
    if (!tier || document.hidden || presented.current) return
    presented.current = true
    void acknowledgeWelcome(visit.current, tier)
    window.dispatchEvent(new Event("wearthatfit:membership-confirmed"))
    if (checkoutReturn) clearCheckoutHint()
  }

  return (
    <Dialog
      open={tier !== null && !dismissed}
      onOpenChange={(open) => {
        if (!open) {
          markPresented()
          setDismissed(true)
        }
      }}
      onOpenChangeComplete={(open) => {
        if (open) markPresented()
      }}
    >
      {tier && (
        <MemberWelcomeContent
          member={{ displayName, handle, level: tier }}
          onPresented={markPresented}
        />
      )}
    </Dialog>
  )
}

export function MemberWelcomeContent({
  member,
  onPresented,
}: {
  member: MemberCardIdentity
  onPresented?: () => void
}): ReactElement {
  const [sharing, setSharing] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const shareButton = useRef<HTMLButtonElement>(null)
  const influencer = member.level === "influencer"
  const firstName = member.displayName?.trim().split(/\s+/)[0]
  const greeting =
    firstName && /^[\p{L}\p{M}][\p{L}\p{M}’'-]{0,23}$/u.test(firstName)
      ? `You’re in, ${firstName}.`
      : "You’re in."

  function switchView(showShare: boolean): void {
    setSharing(showShare)
    requestAnimationFrame(() =>
      (showShare ? title : shareButton).current?.focus()
    )
  }

  return (
    <DialogSurface
      initialFocus={title}
      backdrop="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200"
      className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-[min(26.25rem,calc(100%-1.5rem))] -translate-1/2 [scrollbar-width:thin] overflow-y-auto overscroll-contain rounded-3xl bg-[#fafaf8] p-5 text-[#222420] shadow-2xl outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:data-starting-style:scale-[.98] sm:p-6"
    >
      <header className="flex items-start gap-2">
        {sharing && (
          <button
            type="button"
            aria-label="Back to welcome"
            onClick={() => switchView(false)}
            className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <ArrowLeft size={17} aria-hidden />
          </button>
        )}
        <DialogTitle
          ref={title}
          tabIndex={-1}
          className="my-auto min-w-0 flex-1 text-[1.8rem] leading-tight font-semibold tracking-[-.06em] text-balance outline-none"
        >
          {sharing ? "Share your card" : greeting}
        </DialogTitle>
        <DialogClose
          aria-label="Close member welcome"
          className="-mr-1 grid size-10 shrink-0 place-items-center rounded-full text-neutral-600 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <X size={18} aria-hidden />
        </DialogClose>
      </header>
      <DialogDescription
        className={
          sharing ? "sr-only" : "mt-1.5 text-sm leading-relaxed text-[#545750]"
        }
      >
        {sharing
          ? "Choose a format for your member card."
          : influencer
            ? "Welcome to WearThatFit Influencer. Your wardrobe now has unlimited room, 5,000 monthly scans, and lookbooks you can publish."
            : "Thanks for joining WearThatFit Pro. Plan your week, keep track of what you wore, and scan up to 1,000 photos each month."}
      </DialogDescription>
      {sharing ? (
        <div className="mt-4">
          <MemberCardShare member={member} />
        </div>
      ) : (
        <>
          <MemberCardPreview
            member={member}
            className="mt-5 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
          />
          <div className="mt-5 grid gap-1.5">
            <Link
              href={influencer ? "/creator" : "/planner"}
              onClick={onPresented}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#244fc6] px-4 text-sm font-semibold text-white hover:bg-[#1b3da1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 motion-safe:transition-colors"
            >
              {influencer ? "Create a lookbook" : "Open my planner"}{" "}
              <ArrowUpRight size={15} aria-hidden />
            </Link>
            <button
              ref={shareButton}
              type="button"
              onClick={() => {
                onPresented?.()
                switchView(true)
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-blue-700 motion-safe:transition-colors"
            >
              <Share2 size={15} aria-hidden /> Share my card
            </button>
          </div>
        </>
      )}
    </DialogSurface>
  )
}
