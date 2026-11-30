import { pageMetadata } from "@/lib/site-metadata"
import type { ReactElement } from "react"

import { StudioScreen } from "@/components/studio-screen"

export const metadata = pageMetadata(
  "/studio",
  "Style studio — wearthat",
  "Explore your wardrobe, remix a pairing, and save your favorite fits on this device.",
)

export default function StudioPage(): ReactElement {
  return <StudioScreen />
}
