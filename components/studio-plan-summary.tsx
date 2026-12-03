"use client"

import { Check, LoaderCircle } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useId, useState, type ReactElement, type ReactNode } from "react"
import { OfferCountdown } from "@/components/offer-countdown"
import { PaidPlanButton } from "@/components/paid-plan-button"
import type { StudioPlan } from "@/lib/backend/plans"
import { founderPassArtwork } from "@/lib/founder-invitation"
import {
  getPrice,
  manilaDeadline,
  planFeatures,
  type PaidTier,
  type RegionalPricing,
} from "@/lib/pricing"

export type Membership = { plan: StudioPlan; pricing: RegionalPricing }

const paidTiers = ["pro", "influencer"] as const
const tierNames = {
  free: "Free",
  pro: "Pro",
  influencer: "Influencer",
} as const
const artwork = {
  pro: {
    image: "/moods/court-blue.webp",
    alt: "Cobalt long sleeve styled with pleated trousers",
    description: "Plan a week of outfits from your wardrobe.",
  },
  influencer: {
    image: "/moods/field-notes.webp",
    alt: "Striped tee styled with olive cargos",
    description:
      "Publish lookbooks and see which outfits your audience saves and remixes.",
  },
}
const upgradeButton =
  "inline-flex min-h-11 w-full items-center justify-center rounded-full border border-[#254daa] bg-[#355ed3] bg-[linear-gradient(108deg,transparent_68%,#ffffff18_81%,#ffffff55_84%,transparent_86%)] px-4 py-2 text-center text-sm font-semibold text-white shadow-[inset_0_1px_0_#a0beff,inset_0_-1px_0_#2648a8,0_2px_5px_#22499524] hover:bg-[#294fb8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#345ccc] disabled:opacity-60"

function Benefits({
  tier,
  heading,
}: {
  tier: PaidTier
  heading: string
}): ReactElement {
  return (
    <div className="mt-4 border-t border-black/10 pt-3">
      <h3 className="font-semibold">{heading}</h3>
      <ul className="mt-2.5 space-y-1.5">
        {planFeatures[tier].map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-2 text-sm leading-snug"
          >
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-[#187242] text-white"
            >
              <Check size={11} strokeWidth={3.5} />
            </span>
            {feature}
          </li>
        ))}
      </ul>
    </div>
  )
}

function OfferTerms({
  tier,
  pricing,
}: {
  tier: PaidTier
  pricing: RegionalPricing
}): ReactElement | null {
  if (!pricing.endsAt) return null
  return (
    <p className="mt-3 text-xs leading-relaxed text-neutral-600">
      First month {getPrice(tier, pricing.currency, true)}, then{" "}
      {getPrice(tier, pricing.currency)}/month.{" "}
      <OfferCountdown endsAt={pricing.endsAt} />
    </p>
  )
}

export function StudioPlanSummary({
  membership,
  failed,
  cardAction,
}: {
  membership: Membership | null
  failed: boolean
  cardAction?: ReactNode
}): ReactElement {
  const [selected, setSelected] = useState<PaidTier>("pro")
  const tierGroup = useId()
  const [checkoutBusy, setCheckoutBusy] = useState(false)

  if (!membership) {
    return (
      <div
        role="status"
        className="flex min-h-24 w-72 max-w-full items-center gap-3 py-5 pr-12 pl-5 text-sm"
      >
        {failed ? (
          "Plan details are unavailable. Trying again…"
        ) : (
          <>
            <LoaderCircle
              aria-hidden="true"
              size={20}
              className="shrink-0 text-[#395dc0] motion-safe:animate-spin"
            />
            Checking your plan…
          </>
        )}
      </div>
    )
  }

  const { plan, pricing } = membership
  const available = Math.max(0, plan.allowance - plan.used - plan.reserved)
  if (plan.founderPassExpiresAt) {
    return (
      <div className="w-[min(25rem,calc(100vw-1.5rem))] p-2">
        <Image
          src={founderPassArtwork}
          alt="WearThatFit Founder Pass · 30 days of Pro"
          width={1440}
          height={516}
          loading="eager"
          unoptimized
          className="h-auto w-full rounded-2xl"
        />
        <div className="px-4 pt-4 pb-3">
          <h2 className="text-xl font-semibold tracking-tight">
            Your Founder Pass
          </h2>
          {cardAction}
          <p className="mt-1 text-sm text-neutral-600">
            Pro access until{" "}
            <time dateTime={plan.founderPassExpiresAt}>
              {manilaDeadline(plan.founderPassExpiresAt)}
            </time>
            .
          </p>
          <div className="mt-4 border-t border-black/10 pt-3">
            <p className="text-sm font-semibold tabular-nums">
              {available.toLocaleString()} of {plan.allowance.toLocaleString()}{" "}
              scans available
            </p>
            <p className="mt-1 text-xs text-neutral-600">
              No charge or automatic renewal.
            </p>
          </div>
          {failed && (
            <p role="status" className="mt-2 text-xs text-amber-800">
              Reconnecting to refresh your plan details.
            </p>
          )}
        </div>
      </div>
    )
  }
  const isFree = plan.billingTier === "free"
  const nextTier = isFree ? selected : "influencer"
  const highestTier = plan.tier === "influencer"
  const promotional =
    plan.canUseLaunchOffer && pricing.offerActive && Boolean(pricing.endsAt)
  const price = getPrice(nextTier, pricing.currency, promotional)

  return (
    <div className="grid w-[min(44rem,calc(100vw-1.5rem))] sm:grid-cols-2">
      <div className="relative h-28 overflow-hidden bg-neutral-200 sm:h-auto">
        {(isFree ? paidTiers : (["influencer"] as const)).map((tier) => (
          <Image
            key={tier}
            src={artwork[tier].image}
            alt={artwork[tier].alt}
            aria-hidden={tier !== nextTier}
            fill
            sizes="(max-width: 639px) 100vw, 352px"
            className={
              "object-cover object-[center_32%] motion-safe:transition-opacity motion-safe:duration-300 sm:object-center " +
              (tier === "pro" || tier === nextTier
                ? "opacity-100"
                : "opacity-0")
            }
          />
        ))}
      </div>
      <div className="min-w-0 px-5 py-4 sm:pt-10 sm:pb-5 lg:px-6">
        {isFree ? (
          <>
            <fieldset
              disabled={checkoutBusy}
              className="relative mb-4 grid w-fit grid-cols-2 rounded-full bg-[#e6e8e3] p-1 disabled:cursor-wait"
            >
              <legend className="sr-only">Choose an upgrade plan</legend>
              <span
                aria-hidden="true"
                className={
                  "pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-white shadow-sm motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out " +
                  (selected === "influencer"
                    ? "translate-x-full"
                    : "translate-x-0")
                }
              />
              {paidTiers.map((tier) => (
                <label key={tier} className="relative cursor-pointer">
                  <input
                    type="radio"
                    name={tierGroup}
                    value={tier}
                    checked={selected === tier}
                    onChange={() => setSelected(tier)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-9 items-center justify-center rounded-full px-3 text-sm font-semibold text-neutral-600 peer-checked:text-[#172656] peer-focus-visible:outline-2 peer-focus-visible:outline-[#355ed3]">
                    {tierNames[tier]}
                  </span>
                </label>
              ))}
            </fieldset>
            {/* Both tiers size the same grid rows, even while one is faded out. */}
            <div className="grid">
              {paidTiers.map((tier) => (
                <div
                  key={tier}
                  inert={tier !== selected}
                  aria-hidden={tier !== selected}
                  className={
                    "col-start-1 row-[1/span_5] grid grid-rows-subgrid motion-safe:transition-opacity motion-safe:duration-200 " +
                    (tier === selected
                      ? "opacity-100"
                      : "pointer-events-none opacity-0")
                  }
                >
                  <h2 className="text-3xl leading-tight font-semibold tracking-[-0.055em]">
                    {tierNames[tier]}
                  </h2>
                  <p className="mt-1.5 text-sm text-neutral-600">
                    {artwork[tier].description}
                  </p>
                  <p className="mt-4">
                    <strong className="text-3xl font-semibold tracking-[-0.05em]">
                      {getPrice(tier, pricing.currency, promotional)}
                    </strong>
                    <span className="ml-2 text-sm text-neutral-600">
                      {promotional ? "first month" : "per month"}
                    </span>
                  </p>
                  <Benefits heading="What’s included" tier={tier} />
                  {promotional && <OfferTerms tier={tier} pricing={pricing} />}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold text-neutral-600">Your plan</p>
            <h2 className="mt-1 text-4xl font-semibold tracking-[-0.055em]">
              {tierNames[plan.tier]}
            </h2>
            {cardAction}
            <div className="mt-5 text-sm">
              <p className="font-semibold tabular-nums">
                {available.toLocaleString()} of{" "}
                {plan.allowance.toLocaleString()} scans available
              </p>
              <p className="mt-1 text-xs text-neutral-600">
                {plan.used.toLocaleString()} used ·{" "}
                {plan.reserved.toLocaleString()} processing
              </p>
              <p className="mt-1 text-xs text-neutral-600">
                Resets {manilaDeadline(plan.reset)}.
              </p>
              <p className="mt-2 text-xs text-neutral-600">
                {plan.slots === null
                  ? "Unlimited tops and pants"
                  : plan.slots +
                    " tops and " +
                    plan.slots +
                    " pairs of pants"}{" "}
                · {plan.concurrency} {plan.concurrency === 1 ? "scan" : "scans"}{" "}
                at once.
              </p>
            </div>
            <Benefits
              tier="influencer"
              heading={
                highestTier
                  ? "Included with Influencer"
                  : "Upgrade to Influencer"
              }
            />
          </>
        )}
        {failed && (
          <p role="status" className="mt-2 text-xs text-amber-800">
            Reconnecting to refresh your plan details.
          </p>
        )}
        {highestTier ? (
          <div className="mt-5">
            <Link href="/creator" className={upgradeButton}>
              Open Creator Studio
            </Link>
            <PaidPlanButton
              tier="pro"
              activeTier={plan.billingTier}
              className="mx-auto mt-2 flex min-h-10 w-fit items-center text-sm underline underline-offset-4"
            >
              Switch to Pro at renewal
            </PaidPlanButton>
          </div>
        ) : (
          <div className="mt-5">
            {plan.billingTier === "pro" && (
              <p className="mb-2 text-xs text-neutral-600">
                Review the prorated charge before changing plans.
              </p>
            )}
            <PaidPlanButton
              key={nextTier}
              tier={nextTier}
              activeTier={plan.billingTier}
              className={upgradeButton}
              onBusyChange={setCheckoutBusy}
            >
              {promotional
                ? "Get " + tierNames[nextTier] + " · " + price + " first month"
                : "Get " + tierNames[nextTier] + " · " + price + "/month"}
            </PaidPlanButton>
            <Link
              href="/pricing"
              className="mx-auto mt-2 flex min-h-10 w-fit items-center text-sm underline underline-offset-4"
            >
              Compare plans
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
