import type { Metadata } from "next"

export const siteOrigin = "https://wearthat.fit"
export const publicPaths = [
  "/",
  "/studio",
  "/roadmap",
  "/support",
  "/terms",
  "/privacy",
] as const

export function pageMetadata(
  path: (typeof publicPaths)[number],
  title: string,
  description: string
): Metadata {
  const studio = path === "/studio"
  const image = {
    url: new URL(
      studio ? "/brand/studio-share.png" : "/brand/wearthat-share.png",
      siteOrigin
    ).href,
    width: 1200,
    height: 630,
    alt: studio
      ? "wearthat Studio — Remix your wardrobe. A racing jersey paired with charcoal jeans."
      : "wearthat — Same clothes. New outfit. An ivory shirt paired with sage cargos.",
  }
  return {
    title,
    description,
    alternates: { canonical: new URL(path, siteOrigin).href },
    openGraph: {
      type: "website",
      siteName: "wearthat",
      locale: "en_US",
      url: new URL(path, siteOrigin).href,
      title,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  }
}
