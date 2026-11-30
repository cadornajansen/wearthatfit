import { pageMetadata } from "@/lib/site-metadata"
import type { ReactElement } from "react"

export const metadata = pageMetadata(
  "/roadmap",
  "Roadmap — wearthat",
  "What you can wear today, and what we’re exploring next.",
)

export default function Page(): ReactElement {
  return (
    <>
      <h1>Roadmap</h1>
      <p className="text-lg">
        What you can wear today, and what we’re exploring next.
      </p>
      <h2>Available today</h2>
      <p>
        Pair tops and pants on the outfit racks. Filter by style, lock a piece
        you love, and remix the other half. Add a garment photo and save your
        favorite pairings on this device.
      </p>
      <h2>Planned</h2>
      <p>
        Garment extraction would let you start with a whole outfit photo and
        pick out individual pieces. Fit Check would preview a pairing on your
        own photo. Shareable Moods would let someone try your styling idea with
        their wardrobe.
      </p>
      <h2>Shape what comes next</h2>
      <p>
        Which part of getting dressed would you like help with? Tell us at{" "}
        <a href="mailto:support@wearthat.fit">support@wearthat.fit</a>.
      </p>
    </>
  )
}
