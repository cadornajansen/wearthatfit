"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactElement } from "react"
import { ArrowRight, Settings2 } from "lucide-react"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { StudioActionButton } from "@/components/ui/studio-action-button"
import { WardrobeRail } from "@/components/wardrobe-rail"
import type { WardrobeUpgradeStatus } from "@/lib/backend/wardrobe-upgrade"
import { message, readResponse } from "@/lib/studio-client"
import { studioWardrobe } from "@/lib/studio-wardrobe"

const samples = studioWardrobe.filter((piece) => piece.slot === "top")

export async function updateSideViews(
  owner: string,
  change:
    | { action: "announce" | "enable" | "disable" }
    | { action: "retry"; job: string }
): Promise<{ show?: boolean }> {
  const result = await readResponse<{ show?: boolean; ok?: boolean }>(
    await fetch("/api/wardrobe/side-views", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ owner, ...change }),
    })
  )
  if (
    change.action === "announce"
      ? typeof result?.show !== "boolean"
      : result?.ok !== true
  )
    throw new Error("We couldn’t confirm your choice. Please try again.")
  return result
}

export function preparingSideViews(
  status?: WardrobeUpgradeStatus | null
): boolean {
  return Boolean(
    status?.enabled && status.ready + status.failed.length < status.total
  )
}

export function WardrobeUpgrade({
  status,
  autoOpen,
}: {
  status: WardrobeUpgradeStatus
  autoOpen: boolean
}): ReactElement {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [intro, setIntro] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const title = useRef<HTMLHeadingElement>(null)
  // Consuming ?start=upload must not make an upload visit eligible mid-session.
  const eligible = useRef(autoOpen && !status.seen)
  const { enabled, owner, total, ready } = status
  const preparing = preparingSideViews(status)
  const missing = total - ready - status.failed.length

  useEffect(() => {
    if (!eligible.current || !autoOpen || enabled || status.seen) return
    let active = true
    function available(): boolean {
      return (
        !document.hidden &&
        !document.querySelector(
          '[role="dialog"], dialog[open], [data-checkout-welcome-pending]'
        )
      )
    }
    async function announce(): Promise<void> {
      if (!available() || !eligible.current) return
      eligible.current = false
      observer.disconnect()
      document.removeEventListener("visibilitychange", announce)
      try {
        const result = await updateSideViews(owner, { action: "announce" })
        if (active && result.show === true && available()) {
          setIntro(true)
          setOpen(true)
        }
      } catch {
        // The manual control remains available if the announcement fails.
      }
    }
    const observer = new MutationObserver(() => void announce())
    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener("visibilitychange", announce)
    const frame = requestAnimationFrame(() => void announce())
    return () => {
      active = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      document.removeEventListener("visibilitychange", announce)
    }
  }, [autoOpen, enabled, owner, status.seen])

  useEffect(() => {
    if (!preparing || open) return
    const timer = window.setInterval(() => {
      if (!document.hidden) router.refresh()
    }, 12000)
    return () => window.clearInterval(timer)
  }, [open, preparing, router])

  async function changeSetting(): Promise<void> {
    setBusy(true)
    setError("")
    try {
      await updateSideViews(owner, { action: enabled ? "disable" : "enable" })
      setOpen(false)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 text-sm">
      {enabled && ready < total && (
        <Link
          href="/wardrobe?tab=queue"
          className="rounded-sm text-xs text-[#244fa9] underline-offset-4 hover:underline focus-visible:outline-2"
        >
          {ready} of {total} side views ready · Queue
        </Link>
      )}
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (busy) return
          eligible.current = false
          if (next) {
            setIntro(false)
            setError("")
          }
          setOpen(next)
        }}
      >
        <DialogTrigger className="inline-flex min-h-10 items-center gap-1.5 rounded-md text-xs font-medium text-neutral-600 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2">
          <Settings2 size={15} aria-hidden />
          {enabled ? "Side views · On" : "Try side views"}
        </DialogTrigger>
        <DialogContent>
          <p className="mb-2 text-xs font-medium tracking-wide text-[#244fa9]">
            {intro ? "What’s new in 2.0" : "Wardrobe · Side views"}
          </p>
          <DialogTitle
            ref={title}
            tabIndex={-1}
            className="text-[1.7rem] leading-tight font-semibold tracking-[-.05em] text-balance outline-none"
          >
            {intro
              ? "Meet your new wardrobe."
              : enabled
                ? "Automatic side views are on"
                : "Let’s hang up your clothes."}
          </DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-relaxed text-neutral-700">
            {intro ? (
              "Browse your clothes on a rail. Hover or tap a piece below to turn it toward you."
            ) : enabled ? (
              "We’ll show each new piece on a hanger from the front and side. Turn this off to stop new requests and keep your existing previews."
            ) : (
              <>
                {missing > 0
                  ? `AI will show ${missing} saved ${missing === 1 ? "piece" : "pieces"} and new ones on hangers.`
                  : "AI will show new pieces on hangers."}{" "}
                Previews stay private. Your originals stay unchanged.
              </>
            )}
          </DialogDescription>
          {intro ? (
            <div className="mt-4 overflow-hidden rounded-xl bg-[#efefec] py-3">
              <WardrobeRail garments={samples} slot="top" preview />
            </div>
          ) : (
            !enabled && (
              <p className="mt-3 text-sm font-medium">
                It’s free and uses no scans. Turn it off anytime in Wardrobe.
              </p>
            )
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="mt-5 grid gap-1.5">
            {intro ? (
              <StudioActionButton
                onClick={() => {
                  setIntro(false)
                  requestAnimationFrame(() => title.current?.focus())
                }}
              >
                Continue <ArrowRight size={16} aria-hidden />
              </StudioActionButton>
            ) : (
              <StudioActionButton
                disabled={busy}
                onClick={() => void changeSetting()}
              >
                {busy
                  ? "Saving…"
                  : enabled
                    ? "Turn off automatic side views"
                    : "Upgrade my wardrobe"}
              </StudioActionButton>
            )}
            <DialogClose
              disabled={busy}
              className="min-h-11 rounded-xl text-sm font-medium text-neutral-600 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {enabled ? "Keep on" : "Maybe later"}
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
