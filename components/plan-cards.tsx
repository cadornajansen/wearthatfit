import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight, Check } from "lucide-react"
import { OfferCountdown } from "@/components/offer-countdown"
import { PaidPlanButton } from "@/components/paid-plan-button"
import { StudioEntryLink } from "@/components/studio-entry-link"
import {
  getPrice,
  planFeatures,
  type PlanTier,
  type RegionalPricing,
} from "@/lib/pricing"

const tiers = ["free", "pro", "influencer"] as const
const names = { free: "Free", pro: "Pro", influencer: "Influencer" } as const
const purpose = {
  free: "Find new ways to wear your favorites.",
  pro: "Plan a week of outfits from your wardrobe.",
  influencer: "Publish your looks and see what gets remixed.",
}
const button =
  "flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 disabled:opacity-70"

export function PlanCards({
  pricing,
  compact = false,
  current,
  selected,
}: {
  pricing: RegionalPricing
  compact?: boolean
  current?: PlanTier
  selected?: string
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {tiers.map((tier) => {
        const dark = tier === "pro"
        const promo = tier !== "free" && pricing.offerActive
        const regular = getPrice(tier, pricing.currency)
        const price = getPrice(tier, pricing.currency, promo)
        const actionClass =
          button +
          (dark
            ? " bg-white text-black hover:bg-blue-50"
            : " bg-[#222522] text-white hover:bg-black")
        return (
          <article
            id={compact ? undefined : tier}
            key={tier}
            aria-label={names[tier] + " plan"}
            className={`relative isolate flex min-w-0 scroll-mt-36 flex-col overflow-hidden rounded-[1.65rem] border p-5 lg:p-7 ${dark ? "border-[#262a28] bg-[#202421] text-white" : "border-black/10 bg-white text-[#161916]"} ${selected === tier ? "ring-2 ring-[#315bce] ring-offset-2" : ""}`}
          >
            {tier === "influencer" && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 overflow-hidden"
              >
                <Image
                  src="/moods/field-notes.webp"
                  alt=""
                  fill
                  sizes="(min-width: 768px) 28vw, 95vw"
                  className="object-cover object-[50%_32%]"
                />
                <div className="absolute inset-0 bg-linear-to-r from-white via-white/90 to-white/5" />
                <div className="absolute inset-0 bg-linear-to-t from-white via-transparent to-transparent" />
              </div>
            )}
            <h3 className="text-2xl font-semibold tracking-[-0.055em]">
              {names[tier]}
            </h3>
            <p
              className={`mt-2 max-w-60 text-sm ${dark ? "text-white/75" : "text-neutral-600"}`}
            >
              {purpose[tier]}
            </p>
            <div className="mt-8 flex flex-wrap items-baseline gap-x-2">
              <strong className="text-[clamp(2.6rem,3.6vw,4rem)] leading-none font-medium tracking-[-0.08em]">
                {price}
              </strong>
              <span className="text-sm">
                {tier === "free"
                  ? "forever"
                  : promo
                    ? "first month"
                    : "/ month"}
              </span>
            </div>
            <p
              className={`mt-2 min-h-5 text-xs ${dark ? "text-white/75" : "text-neutral-600"}`}
            >
              {promo
                ? "Then " + regular + "/month"
                : tier === "free"
                  ? "No card required"
                  : "Billed monthly"}
            </p>
            <ul
              className={`my-5 flex-1 space-y-2.5 border-t pt-5 text-sm ${dark ? "border-white/15" : "border-black/10"}`}
            >
              {(compact
                ? planFeatures[tier].slice(0, 3)
                : planFeatures[tier]
              ).map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-[#b9e89a] text-[#173b19]">
                    <Check size={11} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {feature}
                </li>
              ))}
            </ul>
            {compact ? (
              <Link
                href={"/pricing?tier=" + tier + "#" + tier}
                className={actionClass}
              >
                Explore {names[tier]}{" "}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ) : tier === "free" ? (
              current && current !== "free" ? (
                <PaidPlanButton tier="pro" manage className={actionClass}>
                  Manage subscription
                </PaidPlanButton>
              ) : (
                <StudioEntryLink className={actionClass}>
                  Open Studio <ArrowUpRight size={15} aria-hidden="true" />
                </StudioEntryLink>
              )
            ) : current === tier ? (
              <Link
                href={tier === "pro" ? "/planner" : "/creator"}
                className={actionClass}
              >
                {tier === "pro" ? "Open outfit planner" : "Open creator tools"}
              </Link>
            ) : (
              <PaidPlanButton
                tier={tier}
                activeTier={current}
                className={actionClass}
              >
                {current === "influencer"
                  ? "Switch to Pro"
                  : "Get " + names[tier]}
              </PaidPlanButton>
            )}
            {promo && !compact && (
              <p
                className={`mt-2 text-center text-xs ${dark ? "text-white/75" : "text-neutral-600"}`}
              >
                Renews at {regular}/month ·{" "}
                <strong>{tier === "pro" ? "LAUNCH50" : "LAUNCH150"}</strong>{" "}
                applied
              </p>
            )}
            {tier === "free" && pricing.offerActive && !compact && (
              <div aria-hidden="true" className="hidden h-6 md:block" />
            )}
          </article>
        )
      })}
    </div>
  )
}

export function OfferDeadline({ pricing }: { pricing: RegionalPricing }) {
  if (!pricing.offerActive || !pricing.endsAt) return null
  return (
    <p className="mt-4 text-sm text-neutral-600">
      First paid subscriptions only. <OfferCountdown endsAt={pricing.endsAt} />
    </p>
  )
}
