import Link from "next/link"
import { connection } from "next/server"
import { getRegionalPricing, type RegionalPricing } from "@/lib/pricing"
import { LaunchBar } from "@/components/launch-ticket"
import { OfferClock } from "@/components/offer-clock"
import type { ReactElement } from "react"
import { MobileMenu } from "@/components/mobile-menu"
import { siteName } from "@/lib/site-metadata"

const navigation = [
  ["Wardrobe", "/#wardrobe"],
  ["Discover", "/#discover"],
  ["Pricing", "/pricing"],
  ["FAQ", "/#faq"],
] as const

export async function SiteHeader({
  pricing,
}: {
  pricing?: RegionalPricing
}): Promise<ReactElement> {
  await connection()
  const { offerActive: offer, endsAt } = getRegionalPricing(null)
  const headerLinks = (
    <>
      <nav
        aria-label="Page sections"
        className="flex flex-col sm:flex-row sm:gap-8"
      >
        {navigation.map(([item, href]) => (
          <a
            key={item}
            href={href}
            className="flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-black/5 focus-visible:outline-2 sm:min-h-0 sm:px-0 sm:text-xs sm:text-neutral-600 sm:hover:bg-transparent sm:hover:text-black"
          >
            {item}
          </a>
        ))}
      </nav>
      {(pricing?.offerActive ?? offer) && (
        <Link
          href="/pricing"
          className="mt-2 inline-flex min-h-10 items-center justify-center gap-1 rounded-full border border-black/15 bg-white px-4 py-1.5 text-xs font-medium text-neutral-900 shadow-sm hover:border-black/35 focus-visible:outline-2 sm:mt-0 sm:ml-4 sm:min-h-8"
        >
          Launch offer <span aria-hidden="true">✳</span>
        </Link>
      )}
    </>
  )

  return (
    <header
      className={`sticky top-0 z-40 ${pricing?.offerActive ? "[--offer-offset:3.5rem]" : ""}`}
    >
      {pricing && <LaunchBar pricing={pricing} />}
      <div className="relative isolate grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-[clamp(1.25rem,3.2vw,4rem)] pt-4 pb-3 sm:flex sm:pt-5 sm:pb-4 md:px-[max(8.8%,calc((100%_-_98rem)/2))]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 border-b border-black/8 bg-[#f4f4f2]/80 backdrop-blur-xl motion-safe:supports-[animation-timeline:scroll()]:animate-surface-fade motion-safe:supports-[animation-timeline:scroll()]:[animation-range:0px_100px] motion-safe:supports-[animation-timeline:scroll()]:[animation-timeline:scroll(root)]"
        />
        <OfferClock endsAt={endsAt} active={offer} />
        <Link
          href="/"
          aria-label={siteName + " home"}
          data-enter="0"
          className="inline-flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <svg
            viewBox="0 0 256 256"
            aria-hidden="true"
            className="size-5 fill-[#245be0]"
          >
            <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
          </svg>
          <span className="text-[1.38rem] leading-none font-semibold tracking-[-0.07em]">
            {siteName}
          </span>
        </Link>
        <MobileMenu>{headerLinks}</MobileMenu>
        <div
          data-enter="1"
          className="ml-auto hidden items-center gap-x-4 sm:flex"
        >
          {headerLinks}
        </div>
      </div>
    </header>
  )
}
