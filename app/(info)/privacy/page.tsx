import { ContestTrafficSettings } from "@/components/contest-traffic"
import { pageMetadata } from "@/lib/site-metadata"
import type { ReactElement } from "react"

export const metadata = pageMetadata(
  "/privacy",
  "Privacy policy — wearthat",
  "Here’s what happens to your garment photos, saved outfits, and support messages."
)

export default function Page(): ReactElement {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="mb-6 text-sm text-neutral-600">
        Last updated December 1, 2026
      </p>
      <p className="text-lg">
        Here’s what happens to your garment photos, saved outfits, and support
        messages.
      </p>
      <h2>Trying Studio on this device</h2>
      <p>
        When you choose a photo in the local Studio, your browser reads and
        resizes it for the rack. Added pieces stay in the current session.
        Saving a fit stores the pairing and any attached garment photos in this
        browser’s local storage.
      </p>
      <h2>Removing a saved fit</h2>
      <p>
        Use the trash button beside a saved fit to remove that pairing. A photo
        used in another saved fit is kept with that fit. Clearing site data in
        your browser removes all locally saved fits and their photos for this
        site.
      </p>
      <h2>Using an account</h2>
      <p>
        If you sign in with Google, Google handles sign-in and wearthat uses a
        session cookie. Images you send through signed-in upload features are
        stored for your account. For help with account data, email{" "}
        <a href="mailto:support@wearthat.fit">support@wearthat.fit</a>.
      </p>
      <h2 id="contest-analytics">Optional contest analytics</h2>
      <p>
        If you allow contest analytics, Ship or Die receives the page path,
        referring site, campaign source and medium when present, and whether the
        link includes a paid ad marker. This helps the organizers verify traffic
        for their hackathon. Like other web requests, this can also expose your
        IP address to the recipient. The tracker does not set cookies or
        persistent browser identifiers. WearThatFit remembers your choice in
        this browser. You can change it below or use Global Privacy Control. See{" "}
        <a href="https://www.ship-or-die.com/privacy#hackathon-traffic-verification">
          Ship or Die’s privacy policy
        </a>
        .
      </p>
      <ContestTrafficSettings />
      <h2>Emailing support</h2>
      <p>
        When you contact support, your email address and anything you include in
        your message reach our support inbox so we can respond. You can describe
        an issue without sending a personal photo.
      </p>
    </>
  )
}
