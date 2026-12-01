import { siteName } from "@/lib/site-metadata"
import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteName} — Outfit Studio`,
    short_name: siteName,
    description: "Mix and remix outfits with your wardrobe.",
    start_url: "/studio",
    display: "standalone",
    background_color: "#f6f6f4",
    theme_color: "#245be0",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
