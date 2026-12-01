import { pageMetadata, siteName } from "@/lib/site-metadata"
import type { ReactElement } from "react"

export const metadata = pageMetadata(
  "/support",
  `Support — ${siteName}`,
  "A quick guide to your wardrobe and saved fits.",
)

export default function Page(): ReactElement {
  return (
    <>
      <h1>Support</h1>
      <p className="text-lg">A quick guide to your wardrobe and saved fits.</p>
      <h2>How do I add a photo?</h2>
      <p>
        In Studio, choose Add item and pick a JPG, PNG, or WebP photo up to 10
        MB. Name the piece, choose its category and style, then select Add to
        rack to keep it in your private wardrobe.
      </p>
      <h2>How do I remix around one piece?</h2>
      <p>
        Open Settings in Fit controls. Select Lock top or Lock pants, then press
        Remix. Unlock the piece to include it in the next roll.
      </p>
      <h2>How do I save or delete a fit?</h2>
      <p>
        Choose Save fit in Fit controls. Select a saved row to try that pairing
        again. Hover over the row or focus it using the keyboard to reveal the
        trash button. On a touchscreen, the button appears beside the fit.
      </p>
      <h2>Where did my saved fits go?</h2>
      <p>
        Sign in with the same Google account to see your private fits. For a fit saved in the old device-only Studio, open My library in the original browser and choose Import saved fits.
      </p>
      <h2>Still need help?</h2>
      <p>
        Email <a href="mailto:support@wearthat.fit">support@wearthat.fit</a>.
        Include your browser, device, and what happened just before the issue.
      </p>
    </>
  )
}
