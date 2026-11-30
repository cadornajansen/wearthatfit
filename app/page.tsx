import { pageMetadata, siteOrigin } from "@/lib/site-metadata"
import Link from "next/link"
import type { ReactElement } from "react"
import { Sampayan } from "@/components/sampayan"
import { SiteFooter } from "@/components/site-footer"
import { MobileMenu } from "@/components/mobile-menu"
import { LandingMotion } from "@/components/landing-motion"

import { LandingSections } from "@/components/landing-sections"
import { StudioProvider } from "@/components/style-picker"

const navigation = ["Wardrobe", "Discover", "FAQ"]

export const metadata = pageMetadata(
  "/",
  "wearthat — Your next favorite outfit is already in your closet.",
  "Discover, compose, and remix outfits using your own wardrobe.",
)

export default function HomePage(): ReactElement {
  const headerLinks = (
    <>
      <nav aria-label="Page sections" className="flex flex-col sm:flex-row sm:gap-8">
        {navigation.map((item) => (
          <a
            key={item}
            href={`#${item.toLowerCase()}`}
            className="flex min-h-11 items-center rounded-md px-3 text-sm font-medium hover:bg-black/5 focus-visible:outline-2 sm:min-h-0 sm:px-0 sm:text-xs sm:text-neutral-600 sm:hover:bg-transparent sm:hover:text-black"
          >
            {item}
          </a>
        ))}
      </nav>
      <button type="button" disabled className="mt-2 rounded-full border border-black/15 px-3 py-1.5 text-xs font-medium sm:mt-0 sm:ml-4">
        Launch offer <span aria-hidden="true">✳</span>
      </button>
    </>
  )
  return (
    <div
      id="top"
      className="relative isolate min-h-dvh bg-[#f4f4f2] text-[#313332]"
    >
      <LandingMotion />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "WebSite", name: "wearthat", url: siteOrigin,
        description: "Discover, compose, and remix outfits using your own wardrobe.",
      }) }} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[clamp(16rem,43dvh,36rem)] bg-[url('/soft-sky.webp')] mask-b-from-55% mask-b-to-100% bg-cover bg-[position:75%_center] sm:bg-center"
      />
      <header className="sticky top-0 z-40 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-[clamp(1.25rem,3.2vw,4rem)] pt-4 pb-3 sm:flex sm:pt-5 sm:pb-4 md:px-[max(8.8%,calc((100%_-_98rem)/2))]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 border-b border-black/8 bg-[#f4f4f2]/80 backdrop-blur-xl motion-safe:supports-[animation-timeline:scroll()]:animate-surface-fade motion-safe:supports-[animation-timeline:scroll()]:[animation-range:0px_100px] motion-safe:supports-[animation-timeline:scroll()]:[animation-timeline:scroll(root)]"
        />
        <Link
          href="/"
          aria-label="wearthat home"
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
            wearthat
          </span>
        </Link>
        <MobileMenu>{headerLinks}</MobileMenu>
        <div data-enter="1" className="ml-auto hidden items-center gap-x-4 sm:flex">{headerLinks}</div>
      </header>
      <StudioProvider>
        <main>
          <Sampayan>
            <h1 className="text-center text-[min(9.7vw,clamp(2.155rem,min(8.736vw,7.164dvh),6.406rem))] leading-[1.1] font-medium tracking-[-0.067em] md:text-[clamp(2.155rem,min(5.183vw,7.164dvh),6.406rem)]">
              <span data-enter="0" className="block bg-[#2053d9] bg-[repeating-linear-gradient(125deg,transparent_0_2px,#fff2_2px_3px),linear-gradient(105deg,#163fa8_0%,#245de8_40%,#394fc8_73%,#302e87_100%)] bg-clip-text text-transparent forced-colors:bg-none forced-colors:text-[CanvasText]">
                Your next favorite outfit
              </span>{" "}
              <span data-enter="1" className="block">is already in your closet.</span>
            </h1>
          </Sampayan>
          <LandingSections />
        </main>
      </StudioProvider>
      <SiteFooter />
    </div>
  )
}
