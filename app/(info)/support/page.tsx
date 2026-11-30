import { pageMetadata } from "@/lib/site-metadata"
import type { ReactElement } from "react"

export const metadata = pageMetadata(
  "/support",
  "Support — wearthat",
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
        rack. Save a fit with the piece to keep it in this browser.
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
        Local fits belong to the browser and profile where you saved them. Try
        the original device and browser. Clearing site data or closing a private
        browsing session can remove those fits. If saving fails, check that your
        browser allows site storage and has space available.
      </p>
      <h2>Still need help?</h2>
      <p>
        Email <a href="mailto:support@wearthat.fit">support@wearthat.fit</a>.
        Include your browser, device, and what happened just before the issue.
      </p>
    </>
  )
}
