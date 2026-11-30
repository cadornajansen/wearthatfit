import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "wearthat — Outfit Studio",
    short_name: "wearthat",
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
