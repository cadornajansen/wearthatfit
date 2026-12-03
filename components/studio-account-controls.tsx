"use client"
import { DialogSurface } from "@/components/ui/dialog"

import {
  StudioPlanSummary,
  type Membership,
} from "@/components/studio-plan-summary"
import { WardrobeIcon } from "@/components/wardrobe-icon"
import { FounderWelcome } from "@/components/founder-welcome"
import { Dialog } from "@base-ui/react/dialog"
import { Popover } from "@base-ui/react/popover"
import { ArrowLeft, ChevronDown, LogOut, Settings, Share2, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useEffect, useRef, useState, type ReactElement } from "react"
import type { StudioData } from "@/lib/backend/types"
import type { StudioPlan } from "@/lib/backend/plans"
import { manilaDeadline, type RegionalPricing } from "@/lib/pricing"
import { readResponse } from "@/lib/studio-client"
import { playStudioSound } from "@/lib/studio-sound"
import { memberLevel, memberLevelNames } from "@/lib/member-card"
import { MemberBadge } from "@/components/member-badge"
import { MemberCardShare } from "@/components/member-card"

type Profile = Pick<StudioData, "handle" | "displayName" | "avatarId">

export function StudioAccountControls({
  handle,
  displayName,
  avatarId,
}: Profile): ReactElement {
  const [open, setOpen] = useState(false)
  const [result, setResult] = useState<
    (Membership & { handle: string }) | null
  >(null)
  const [failed, setFailed] = useState(false)
  const refreshPlan = useRef<() => void>(() => {})
  const membership = result?.handle === handle ? result : null
  const level = membership && memberLevel(membership.plan)
  const isFree = membership?.plan.tier === "free"

  useEffect(() => {
    const controller = new AbortController()
    let loading = false
    let refreshAfterRead = false
    let lastSuccessfulRead = 0

    async function refresh(): Promise<void> {
      if (loading || Date.now() - lastSuccessfulRead < 4000) return
      loading = true
      const options = { cache: "no-store", signal: controller.signal } as const
      try {
        const [plan, pricing] = await Promise.all([
          fetch("/api/plan", options).then((res) =>
            readResponse<StudioPlan>(res)
          ),
          fetch("/api/pricing", options).then((res) =>
            readResponse<RegionalPricing>(res)
          ),
        ])
        if (controller.signal.aborted) return
        // Older installations return the original paid flag without a tier.
        const tier = plan.tier ?? (plan.pro ? "pro" : "free")
        setResult({
          handle,
          plan: { ...plan, tier, billingTier: plan.billingTier ?? tier },
          pricing,
        })
        setFailed(false)
        lastSuccessfulRead = Date.now()
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        loading = false
        if (refreshAfterRead && !controller.signal.aborted) {
          refreshAfterRead = false
          onConfirmed()
        }
      }
    }
    function onConfirmed(): void {
      lastSuccessfulRead = 0
      if (loading) refreshAfterRead = true
      else void refresh()
    }
    refreshPlan.current = refresh
    void refresh()
    window.addEventListener("focus", refresh)
    window.addEventListener("wearthatfit:membership-confirmed", onConfirmed)
    return () => {
      controller.abort()
      window.removeEventListener("focus", refresh)
      window.removeEventListener("wearthatfit:membership-confirmed", onConfirmed)
    }
  }, [handle])

  useEffect(() => {
    if (!open) return
    refreshPlan.current()
    const timer = window.setInterval(() => refreshPlan.current(), 5000)
    return () => window.clearInterval(timer)
  }, [open])

  const initials = (displayName.trim() || handle)
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase()
  const avatar = (
    <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#dce3d8] text-xs font-bold text-[#343c32]">
      {avatarId ? (
        <Image
          src={`/api/media/${avatarId}`}
          width={32}
          height={32}
          alt=""
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        initials
      )}
    </span>
  )
  return (
    <>
      <FounderWelcome
        key={handle}
        displayName={displayName}
        pending={Boolean(membership?.plan.founderWelcomePending)}
      />
      <Popover.Root>
        <Popover.Trigger
          aria-label={
            level
              ? `Open profile options, ${memberLevelNames[level]} member`
              : "Open profile options"
          }
          onClick={() => playStudioSound("open")}
          className="inline-flex min-h-10 items-center gap-1 rounded-full px-1 hover:bg-white/10 focus-visible:outline-2"
        >
          <span className="relative shrink-0" aria-hidden="true">
            {avatar}
            {level && (
              <MemberBadge
                level={level}
                className="pointer-events-none absolute -right-0.5 -bottom-0.5 size-4 rounded-full bg-[#252624] p-px"
              />
            )}
          </span>
          <ChevronDown size={13} aria-hidden="true" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner align="end" sideOffset={8} className="z-50">
            <Popover.Popup
              aria-label="Profile options"
              className="w-60 rounded-2xl border border-white/10 bg-[#252624] p-2 text-white shadow-xl outline-none"
            >
              <Link
                href={`/u/${handle}`}
                className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-white/5"
              >
                {avatar}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <span className="min-w-0 truncate">
                      {displayName || handle}
                    </span>
                    {level && <MemberBadge level={level} className="size-4" />}
                  </span>
                  <span className="block truncate text-xs text-neutral-300">
                    @{handle}
                  </span>
                </span>
              </Link>
              <div className="mt-1 border-t border-white/10 pt-1">
                {membership?.plan.founderPassExpiresAt && (
                  <p className="px-3 py-2 text-xs leading-relaxed text-neutral-300">
                    Founder Pass · Pro until{" "}
                    {manilaDeadline(membership.plan.founderPassExpiresAt)}.
                    <span className="block">
                      No charge or automatic renewal.
                    </span>
                  </p>
                )}
                {membership && isFree && (
                  <p className="px-3 py-2 text-xs leading-relaxed text-neutral-300">
                    {Math.max(
                      0,
                      membership.plan.allowance -
                        membership.plan.used -
                        membership.plan.reserved
                    )}{" "}
                    free scans available
                    <span className="block">
                      Resets {manilaDeadline(membership.plan.reset)}.
                    </span>
                  </p>
                )}
                <Link
                  href={`/u/${handle}?edit=profile`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm hover:bg-white/8"
                >
                  <Settings size={15} /> Settings
                </Link>
                <form method="post" action="/auth/signout">
                  <button
                    type="submit"
                    className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm hover:bg-white/8"
                  >
                    <LogOut size={15} /> Log out
                  </button>
                </form>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Trigger
          onClick={() => playStudioSound("open")}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#7ca0ff] bg-[linear-gradient(118deg,transparent_22%,#ffffff50_32%,#ffffff18_33%,transparent_45%),linear-gradient(165deg,#aac2ff,#7ca0ff_54%,#688df0)] bg-size-[150%_100%,100%_100%] bg-position-[right_center,center] px-4 text-xs font-bold text-[#101b38] shadow-[inset_0_1px_0_#e1eaff,inset_0_-1px_0_#4c70c8,0_2px_4px_#0005] hover:bg-position-[left_center,center] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c6d7ff] active:translate-y-px motion-safe:transition-[background-position] motion-safe:duration-300"
        >
          <WardrobeIcon name="upgrade" size={15} />
          {!membership
            ? "Plans"
            : membership.plan.founderPassExpiresAt
              ? "Founder Pass"
              : isFree
                ? "Upgrade"
                : "My plan"}
        </Dialog.Trigger>
        <PlanSurface
          membership={membership}
          failed={failed}
          profile={{ handle, displayName }}
        />
      </Dialog.Root>
    </>
  )
}

type PlanSurfaceProps = {
  membership: Membership | null
  failed: boolean
  profile?: Pick<Profile, "handle" | "displayName">
}

export function PlanSurface(props: PlanSurfaceProps): ReactElement {
  return (
    <DialogSurface
      backdrop="fixed inset-0 z-50 bg-black/45 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200"
      className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-1.5rem)] w-max max-w-[calc(100vw-1.5rem)] -translate-1/2 overflow-auto rounded-3xl bg-[#fafaf8] text-[#242522] shadow-2xl outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[opacity,scale] motion-safe:duration-200"
    >
      <PlanDetails {...props} />
    </DialogSurface>
  )
}

function PlanDetails({
  membership,
  failed,
  profile,
}: PlanSurfaceProps): ReactElement {
  const [sharing, setSharing] = useState(false)
  const shareButton = useRef<HTMLButtonElement>(null)
  const backButton = useRef<HTMLButtonElement>(null)
  const wasSharing = useRef(false)
  const level = membership && memberLevel(membership.plan)
  const member = level && profile ? { ...profile, level } : null
  const showCard = sharing && member !== null

  useEffect(() => {
    if (showCard) backButton.current?.focus()
    else if (wasSharing.current) shareButton.current?.focus()
    wasSharing.current = showCard
  }, [showCard])

  return (
    <>
      <Dialog.Close
        aria-label="Close plan details"
        className="absolute top-2 right-2 z-10 grid size-10 place-items-center rounded-full bg-white/90 text-neutral-800 hover:bg-white focus-visible:outline-2 focus-visible:outline-blue-700"
      >
        <X size={18} />
      </Dialog.Close>
      {showCard ? (
        <div className="w-[min(26rem,calc(100vw-1.5rem))] p-4 sm:p-5">
          <button
            ref={backButton}
            type="button"
            onClick={() => setSharing(false)}
            className="mb-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-neutral-600 hover:text-black focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <ArrowLeft size={15} aria-hidden /> My plan
          </button>
          <Dialog.Title className="mb-3 text-2xl font-semibold tracking-tight">
            Share your card
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            Choose a format and save or share your image.
          </Dialog.Description>
          <MemberCardShare member={member} />
        </div>
      ) : (
        <>
          <Dialog.Title className="sr-only">
            {membership?.plan.founderPassExpiresAt
              ? "Founder Pass details"
              : membership?.plan.tier === "free"
                ? "Upgrade your Studio plan"
                : "Your Studio plan"}
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            {membership?.plan.founderPassExpiresAt
              ? "Your Pro access, scan balance and pass expiry"
              : membership?.plan.tier === "free"
                ? "Compare Pro and Influencer upgrades"
                : "Your membership and billing options"}
          </Dialog.Description>
          <StudioPlanSummary
            membership={membership}
            failed={failed}
            cardAction={
              member && (
                <button
                  ref={shareButton}
                  type="button"
                  onClick={() => setSharing(true)}
                  className="mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-sm text-xs font-semibold text-[#254daa] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <Share2 size={14} aria-hidden /> Share my card
                </button>
              )
            }
          />
        </>
      )}
    </>
  )
}
