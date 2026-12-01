import { pageMetadata, siteName, siteOrigin } from "@/lib/site-metadata"
import type { ReactElement } from "react"
import { Sampayan } from "@/components/sampayan"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { LandingMotion } from "@/components/landing-motion"

import { LandingSections } from "@/components/landing-sections"
import { headers } from "next/headers"
import { getRegionalPricing } from "@/lib/pricing"

export const metadata = pageMetadata(
  "/",
  `${siteName} — Your next favorite outfit is already in your closet.`,
  "Discover, compose, and remix outfits using your own wardrobe."
)

export default async function HomePage(): Promise<ReactElement> {
  const pricing = getRegionalPricing(
    (await headers()).get("x-vercel-ip-country")
  )
  return (
    <div
      id="top"
      data-landing-page
      className="relative isolate min-h-dvh bg-[#f4f4f2] text-[#313332]"
    >
      <LandingMotion />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: siteName,
            url: siteOrigin,
            description:
              "Discover, compose, and remix outfits using your own wardrobe.",
          }),
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[clamp(16rem,43dvh,36rem)] bg-[url('/soft-sky.webp')] mask-b-from-55% mask-b-to-100% bg-cover bg-[position:75%_center] sm:bg-center"
      />
      <SiteHeader pricing={pricing} />

      <main>
        <Sampayan>
          <h1 className="text-center text-[min(9.7vw,clamp(2.155rem,min(8.736vw,7.164dvh),6.406rem))] leading-[1.1] font-medium tracking-[-0.067em] md:text-[clamp(2.155rem,min(5.183vw,7.164dvh),6.406rem)]">
            <span
              data-enter="0"
              className="block bg-[#2053d9] bg-[repeating-linear-gradient(125deg,transparent_0_2px,#fff2_2px_3px),linear-gradient(105deg,#163fa8_0%,#245de8_40%,#394fc8_73%,#302e87_100%)] bg-clip-text text-transparent forced-colors:bg-none forced-colors:text-[CanvasText]"
            >
              Your next favorite outfit
            </span>{" "}
            <span data-enter="1" className="block">
              is already in your closet.
            </span>
          </h1>
        </Sampayan>
        <LandingSections pricing={pricing} />
      </main>

      <SiteFooter />
    </div>
  )
}
