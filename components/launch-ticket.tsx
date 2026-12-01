import Link from "next/link"
import { ArrowRight } from "lucide-react"
import type { ReactElement } from "react"
import { OfferCountdown } from "@/components/offer-countdown"
import { getPrice, type RegionalPricing } from "@/lib/pricing"

const offers = [
  { tier: "pro", name: "Pro", code: "LAUNCH50" },
  { tier: "influencer", name: "Influencer", code: "LAUNCH150" },
] as const

export function LaunchBar({
  pricing,
}: {
  pricing: RegionalPricing
}): ReactElement | null {
  if (!pricing.offerActive || !pricing.endsAt) return null
  return (
    <aside
      aria-label="Launch week offer"
      className="flex h-14 items-center justify-center gap-4 bg-[#204ccb] px-3 text-white shadow-[inset_0_-1px_0_#0002] sm:h-10 sm:gap-5"
    >
      <div className="flex flex-col gap-0.5 text-xs sm:flex-row sm:items-center sm:gap-5">
        <div className="grid overflow-hidden leading-4">
          {offers.map(({ tier, name, code }) => (
            <span
              key={tier}
              className="whitespace-nowrap motion-safe:col-start-1 motion-safe:row-start-1 motion-safe:animate-launch-code motion-safe:even:[animation-delay:-4s]"
            >
              {name} {getPrice(tier, pricing.currency, true)}{" "}
              <span className="sr-only">first month</span>
              <span aria-hidden="true" className="mx-1.5 text-blue-200">
                ·
              </span>
              <strong className="tracking-wide">{code}</strong>
            </span>
          ))}
        </div>
        <span className="text-[0.69rem] text-blue-50 sm:border-l sm:border-white/30 sm:pl-5 sm:text-xs">
          <OfferCountdown endsAt={pricing.endsAt} />
        </span>
      </div>
      <Link
        href="/pricing#pro"
        className="inline-flex min-h-7 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-[#173b9f] shadow-sm hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Get the deal <ArrowRight size={13} aria-hidden="true" />
      </Link>
    </aside>
  )
}
