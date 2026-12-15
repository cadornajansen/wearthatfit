import { pageMetadata, siteName } from "@/lib/site-metadata"
import type { ReactElement } from "react"

export const metadata = pageMetadata(
  "/privacy",
  `Privacy policy — ${siteName}`,
  "Here’s what happens to your garment photos, saved outfits, and support messages.",
)

export default function Page(): ReactElement {
  return (
    <>
      <h1>Privacy policy</h1>
      <p className="mb-6 text-sm text-neutral-600">
        Last updated December 14, 2026
      </p>
      <p className="text-lg">
        Here’s what happens to your garment photos, saved outfits, and support
        messages.
      </p>
      <h2 id="wardrobe-photos">Wardrobe photos and AI processing</h2>
      <p>Studio stores your wardrobe images and saved outfits privately in Supabase. Choosing Scan photo sends your image to OpenAI to identify visible garments and prepare individual previews when needed. You choose which pieces to save. Generating an outfit flat lay also sends the selected garments to OpenAI.</p>
      <h2 id="side-views">Optional wardrobe side views</h2>
      <p>
        If you turn on side views, {siteName} sends your saved garment cutouts
        to OpenAI to show each piece on a hanger from the front and side. This includes new pieces
        as you save them. The AI estimates details it can’t see. Your originals
        stay unchanged and the previews stay private in your account. Turn
        off side views in Wardrobe to stop new requests. You’ll keep the images
        already made.
      </p>
      <h2>Publishing and importing</h2>
      <p>Your public posts show the cover, caption, styling details and creator profile you publish. Unpublish a post to remove its share page. Removing a saved fit from your library is separate from unpublishing it. Older device saves are imported only when you choose to import them.</p>
      <h2>Using an account</h2>
      <p>
        If you sign in with Google, Google handles sign-in and {siteName} uses a
        session cookie. Images you send through signed-in upload features are
        stored for your account. For help with account data, email{" "}
        <a href="mailto:support@wearthat.fit">support@wearthat.fit</a>.
      </p>
      <h2>Emailing support</h2>
      <p>
        When you contact support, your email address and anything you include in
        your message reach our support inbox so we can respond. You can describe
        an issue without sending a personal photo.
      </p>
    </>
  )
}
