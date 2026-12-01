import { pageMetadata, siteName } from "@/lib/site-metadata"
import type { ReactElement } from "react"

export const metadata = pageMetadata(
  "/terms",
  `Terms of use — ${siteName}`,
  `These terms cover using ${siteName} and bringing your own photos into Studio.`,
)

export default function Page(): ReactElement {
  return (
    <>
      <h1>Terms of use</h1>
      <p className="mb-6 text-sm text-neutral-600">
        Last updated November 30, 2026
      </p>
      <p className="text-lg">
        These terms cover using {siteName} and bringing your own photos into
        Studio.
      </p>
      <h2>Using Studio</h2>
      <p>
        Use the wardrobe to compare pieces, remix an outfit, and save
        combinations. Studio is an evolving prototype. Keep your original photos
        and a separate copy of any look you want to keep.
      </p>
      <h2>Your photos</h2>
      <p>
        You keep your rights to the photos you add. Choose images you took or
        have permission to use. Ask permission before sharing an image that
        identifies someone else.
      </p>
      <h2>Respect other people</h2>
      <p>
        Use the site lawfully, respect the work and privacy of others, and
        access only accounts and content you have permission to use.
      </p>
      <h2>Questions</h2>
      <p>
        For questions about these terms or the use of your content, email{" "}
        <a href="mailto:support@wearthat.fit">support@wearthat.fit</a>.
      </p>
    </>
  )
}
