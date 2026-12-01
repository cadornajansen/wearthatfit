import { siteName } from "@/lib/site-metadata"
import Link from "next/link"
import { StudioEntryLink } from "@/components/studio-entry-link"
import type { ReactElement } from "react"

const groups = [
  {
    title: "Explore",
    links: [
      ["Open studio", "/studio"],
      ["Back to the rack", "/#clothes-rack"],
      ["Wardrobe", "/#wardrobe"],
      ["Discover", "/#discover"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "Help",
    links: [
      ["FAQ", "/#faq"],
      ["Support", "/support"],
      ["Roadmap", "/roadmap"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
    ],
  },
] as const

export function SiteFooter(): ReactElement {
  return (
    <footer className="bg-[#ebebe8] px-6 py-10 text-[#252623] sm:px-10 sm:py-14">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-3 gap-x-4 gap-y-9 md:grid-cols-[2fr_repeat(3,1fr)]">
          <div className="col-span-3 md:col-span-1">
            <Link
              href="/"
              aria-label={siteName + " home"}
              className="inline-flex items-center gap-2 text-2xl font-semibold tracking-[-0.07em]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 256 256"
                className="size-5 fill-[#245be0]"
              >
                <path d="M256 256H128L0 128h128zM256 128H128L0 0h128z" />
              </svg>
              {siteName}
            </Link>
            <p className="mt-3 max-w-60 text-sm leading-relaxed text-neutral-600">
              An outfit studio for the clothes you already own.
            </p>
            <p className="mt-5 max-w-60 text-xs leading-relaxed">
              Built for Marc Lou’s{" "}
              <a
                className="underline decoration-black/30 underline-offset-4 hover:decoration-black"
                href="https://ship-or-die.com/100k-hackathon"
              >
                Ship or Die hackathon
              </a>
              .
            </p>
          </div>
          {groups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="mb-3 text-xs font-semibold text-neutral-600">
                {title}
              </h2>
              <ul className="space-y-1">
                {links.map(([label, href]) => {
                  const FooterLink = href === "/studio" ? StudioEntryLink : Link
                  return (
                    <li key={href}>
                      <FooterLink
                        className="inline-block py-1 text-sm hover:underline hover:underline-offset-4"
                        href={href}
                      >
                        {label}
                      </FooterLink>
                    </li>
                  )
                })}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-8 flex items-center justify-between border-t border-black/10 pt-5 text-xs text-neutral-600">
          <span>© 2026 {siteName}</span>
          <a href="#top" className="py-2 hover:underline">
            Back to top ↑
          </a>
        </div>
      </div>
    </footer>
  )
}
