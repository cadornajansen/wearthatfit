import type { ReactElement, ReactNode } from "react"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"

export default function InfoLayout({
  children,
}: {
  children: ReactNode
}): ReactElement {
  return (
    <div id="top" className="bg-[#fafaf8] text-[#252623]">
      <SiteHeader />
      <main className="mx-auto min-h-[60dvh] max-w-3xl px-6 pt-10 pb-20 sm:pt-16">
        <article className="max-w-[65ch] text-base leading-relaxed text-neutral-700 [&_a]:underline [&_a]:underline-offset-4 [&_h1]:mb-3 [&_h1]:text-5xl [&_h1]:font-semibold [&_h1]:tracking-[-0.06em] [&_h1]:text-neutral-950 [&_h2]:mt-9 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-neutral-900">
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  )
}
