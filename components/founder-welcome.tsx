"use client"

import { useEffect, useRef, useState, type ReactElement } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, X } from "lucide-react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  founderPassArtwork,
  founderThankYou,
  invitationTitle,
} from "@/lib/founder-invitation"
import { manilaDeadline } from "@/lib/pricing"

export function FounderWelcome({
  pending,
  displayName,
}: {
  pending: boolean
  displayName: string
}): ReactElement {
  const [expiry, setExpiry] = useState<string | null>(null)
  const visit = useRef("")
  useEffect(() => {
    if (!pending) return
    // A paid checkout can return before its webhook updates the current pass.
    if (
      window.location.pathname === "/studio" &&
      new URLSearchParams(window.location.search).get("checkout") === "returned"
    ) return
    let active = true
    let requested = false
    let claimedExpiry: string | null = null
    let timer: ReturnType<typeof setTimeout>
    // Let profile setup and any open Studio dialog finish first.
    async function claim(): Promise<void> {
      if (document.hidden || document.querySelector('[role="dialog"]')) return
      if (claimedExpiry) {
        observer.disconnect()
        document.removeEventListener("visibilitychange", claim)
        setExpiry(claimedExpiry)
        return
      }
      if (requested) return
      requested = true
      visit.current ||= crypto.randomUUID()
      try {
        const response = await fetch("/api/plan/welcome", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visit: visit.current }),
        })
        if (!response.ok) throw new Error("Welcome unavailable")
        const { expiresAt } = await response.json()
        if (!active) return
        if (typeof expiresAt === "string") {
          claimedExpiry = expiresAt
          void claim()
        } else {
          observer.disconnect()
          document.removeEventListener("visibilitychange", claim)
        }
      } catch {
        if (active)
          timer = setTimeout(() => {
            requested = false
            void claim()
          }, 10000)
      }
    }
    const observer = new MutationObserver(() => void claim())
    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener("visibilitychange", claim)
    void claim()
    return () => {
      active = false
      observer.disconnect()
      document.removeEventListener("visibilitychange", claim)
      clearTimeout(timer)
    }
  }, [pending])

  return (
    <Dialog
      open={Boolean(expiry)}
      onOpenChange={(open) => {
        if (!open) setExpiry(null)
      }}
    >
      <FounderInvitation
        expiry={expiry}
        displayName={displayName}
        onContinue={() => setExpiry(null)}
      />
    </Dialog>
  )
}

export function FounderInvitation({
  expiry,
  displayName,
  onContinue,
}: {
  expiry: string | null
  displayName: string
  onContinue: () => void
}): ReactElement {
  return (
    <DialogContent appearance="invitation">
      <div className="relative">
        <Image
          src={founderPassArtwork}
          alt="WearThatFit Founder Pass · 30 days of Pro"
          width={1440}
          height={516}
          unoptimized
          className="block h-auto w-full rounded-[12px]"
        />
        <DialogClose
          aria-label="Close invitation"
          className="absolute top-0 right-0 grid size-11 place-items-center rounded-full text-neutral-900 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <span className="grid size-7 place-items-center rounded-full bg-white/95 shadow-sm">
            <X size={15} />
          </span>
        </DialogClose>
      </div>
      <div className="px-3 pt-4 pb-2 sm:px-4">
        <DialogTitle className="text-[clamp(1.4rem,4vw,1.68rem)] leading-[1.1] font-semibold tracking-[-.055em] text-balance text-[#252623]">
          {invitationTitle(displayName)}
        </DialogTitle>
        <DialogDescription className="mt-2 text-[.84rem] leading-[1.5] text-[#50534e]">
          {founderThankYou}
        </DialogDescription>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-3 border-t border-[#ddded6] pt-3">
          <div className="text-[.7rem] leading-relaxed text-[#555950]">
            {expiry && (
              <p>
                Ends <time dateTime={expiry}>{manilaDeadline(expiry)}</time>
              </p>
            )}
            <p>No card or automatic renewal.</p>
          </div>
          <Link
            href="/studio"
            onClick={onContinue}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#204fc8] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#183ea3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Open Studio <ArrowUpRight size={15} aria-hidden />
          </Link>
        </div>
      </div>
    </DialogContent>
  )
}
