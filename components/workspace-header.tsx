"use client"

import { siteName } from "@/lib/site-metadata"
import { WardrobeIcon } from "@/components/wardrobe-icon"
import Link from "next/link"
import { Maximize } from "lucide-react"
import { useState, type ReactElement, type Ref } from "react"
import { MobileMenu } from "@/components/mobile-menu"
import { StudioAccountControls } from "@/components/studio-account-controls"
import { ProfileSetupDialog } from "@/components/profile-setup-dialog"
import type { WorkspaceProfile } from "@/lib/backend/types"

const studioLinks = [
  ["Studio", "/studio", "studio"],
  ["Wardrobe", "/wardrobe", "wardrobe"],
  ["Planner", "/planner", "planner"],
  ["Discover", "/discover", "discover"],
] as const

export function WorkspaceHeader({
  activePath,
  profile,
  showOnboarding = true,
  headerHidden = false,
  onHide,
  hideButton,
}: {
  activePath?: (typeof studioLinks)[number][1]
  profile: WorkspaceProfile | null
  showOnboarding?: boolean
  headerHidden?: boolean
  onHide?: () => void
  hideButton?: Ref<HTMLButtonElement>
}): ReactElement {
  // Upload can refresh this page after consuming its one-time entry URL.
  const [showOnboardingOnEntry] = useState(showOnboarding)
  return (
    <header
      inert={headerHidden}
      className={`grid shrink-0 motion-safe:transition-[grid-template-rows] motion-safe:duration-300 motion-safe:ease-in-out ${headerHidden ? "grid-rows-[0fr]" : "grid-rows-[1fr]"}`}
    >
      <div className="min-h-0 overflow-hidden">
        <div
          className={`border-b border-[#111210] bg-linear-to-br from-[#363735] via-[#232422] to-[#191a19] text-[#fafaf7] shadow-[inset_0_1px_0_#5c5d59,inset_0_-2px_1px_#111210] motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-in-out ${headerHidden ? "-translate-y-full" : ""}`}
        >
          <div className="mx-auto grid max-w-[94rem] grid-cols-[1fr_auto] items-center px-3 py-1 sm:h-16 sm:grid-cols-[1fr_auto_1fr] sm:px-4 sm:py-0 md:px-8 lg:px-14">
            <div className="@container/brand flex min-w-0 items-center gap-1">
              <MobileMenu studio>
                <nav aria-label="Studio navigation" className="grid">
                  {studioLinks.map(([label, href, icon]) => (
                    <Link
                      key={href}
                      href={href}
                      aria-current={href === activePath ? "page" : undefined}
                      className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm hover:bg-black/5 aria-[current=page]:bg-black/5 aria-[current=page]:font-semibold"
                    >
                      <WardrobeIcon name={icon} size={16} />
                      {label}
                    </Link>
                  ))}
                </nav>
              </MobileMenu>
              <Link
                href="/"
                aria-label={siteName + " home"}
                className="inline-flex w-fit items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <svg
                  viewBox="0 0 256 256"
                  aria-hidden="true"
                  className="size-5 fill-[#7ca0ff]"
                >
                  <path d="M 256 256 L 128 256 L 0 128 L 128 128 Z M 256 128 L 128 128 L 0 0 L 128 0 Z" />
                </svg>
                <span className="hidden text-[1.38rem] leading-none font-semibold tracking-[-0.07em] sm:@[9rem]/brand:block @[12rem]/brand:block">
                  {siteName}
                </span>
              </Link>
            </div>
            <nav
              aria-label="Studio navigation"
              className="hidden items-center justify-center justify-self-center text-sm sm:col-start-2 sm:row-start-1 sm:flex"
            >
              {studioLinks.map(([label, href, icon], index) => (
                <span className="flex items-center" key={href}>
                  {index > 0 && (
                    <span
                      aria-hidden="true"
                      className="mx-1 h-3 w-px bg-white/20"
                    />
                  )}
                  <Link
                    href={href}
                    aria-current={href === activePath ? "page" : undefined}
                    className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-2 text-neutral-300 hover:text-white aria-[current=page]:font-semibold aria-[current=page]:text-white md:px-3"
                  >
                    <WardrobeIcon name={icon} size={16} />
                    {label}
                  </Link>
                </span>
              ))}
            </nav>
            <div className="col-start-2 row-start-1 flex items-center gap-1 justify-self-end sm:col-start-3 sm:gap-2">
              {onHide && (
                <button
                  ref={hideButton}
                  type="button"
                  onClick={onHide}
                  aria-label="Hide studio header"
                  title="Hide studio header"
                  className="hidden size-10 place-items-center rounded-lg hover:bg-white/10 focus-visible:outline-2 sm:grid"
                >
                  <Maximize size={16} aria-hidden="true" />
                </button>
              )}
              {profile ? (
                <StudioAccountControls
                  handle={profile.handle}
                  displayName={profile.displayName}
                  avatarId={profile.avatarId}
                />
              ) : (
                <a
                  href="/auth/google?next=/discover"
                  className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-neutral-900"
                >
                  Sign in
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      {showOnboardingOnEntry && showOnboarding && profile && (
        <ProfileSetupDialog profile={profile} />
      )}
    </header>
  )
}
