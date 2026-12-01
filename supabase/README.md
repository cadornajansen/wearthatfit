# Wearthat backend

Next.js renders the public feed and creator pages, verifies Google sessions, and mediates writes to Postgres and private Storage. The image worker runs separately, from the same checkout. The local environment file is ignored by Git.

## Configure

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and the server-only `SUPABASE_SECRET_KEY` in the web app environment. Enable Google in Supabase Auth and register the Supabase callback with Google. Allow the application's `/auth/callback` URL in Supabase (including `http://localhost:3000/auth/callback` during development). Disable unused sign-in providers. Studio checks the verified user's provider before granting access.

Apply the migration to your intended Supabase project. It creates owner-scoped tables and a private `studio` bucket. Do not expose the secret key to clients. Public post media is served through the app so unpublishing also disables subsequent anonymous cover requests.

## Images

Add item uploads a private source. Luna checks the outermost top and pants or shorts. A clean transparent garment can reuse its original pixels. Other supported garments get individual transparent flat lays and a second visual check. Review the results in Studio or Wardrobe before saving. Earlier unreviewed extractions need a new scan. Existing saved garments are preserved.

To enable paid jobs, configure these settings explicitly:

| Environment | Values |
|---|---|
| Web | `AI_DAILY_USER_LIMIT`, `AI_DAILY_BUDGET_CENTS`, `AI_EXTRACT_MAX_CENTS`, `AI_OUTFIT_MAX_CENTS` (positive integers) |
| Worker | Supabase URL and secret, `OPENAI_API_KEY`, `gpt-6-luna` Decisions and `gpt-image-2.5-flare` access. Optional `OPENAI_IMAGE_MODEL` overrides the separate outfit-cover model |

Set the reservation amounts using the chosen models' upper-bound costs. Reserve for one classification, up to two low-quality 1024px image edits, and verification of each preview. Flat lays issue one edit. The budget caps reservations per UTC day and depends on those estimates. Review the provider's usage alongside this limit. The app disables submissions until limits are configured.

Run `pnpm dev` for the web app. Run `pnpm worker` in a separate terminal using Node 24 with the same environment. Deploy that command as a long-running worker in production. The jobs table is the durable queue. Claims use a row lock and skip work already taken. An interrupted paid request is marked failed after its lease expires instead of being silently billed again.

## Data relationships

A Google account has one public profile and a private wardrobe. Each saved outfit references one top and one pair of pants through outfit items. A Mood references an outfit and adds palette, silhouette and styling notes. Publishing snapshots an outfit or Mood and its approved cover into a post. A remix remembers its source post, and a published remix links back to it. Bookmarks are private account-to-post links.

## Verify

Run `pnpm lint`, `pnpm typecheck`, and `pnpm build`. Run `supabase/tests/studio.sql` against a disposable migrated Postgres database with the Supabase roles and schemas. Its two-account fixtures roll back after checking ownership, queue limits, save and publish retries, extraction approval, remix lineage, and withdrawal.

For a browser check, sign into Studio, save a fit, then open My library and preview the Studio composition. Publish it, open the shared link in a signed-out window, then unpublish it and reload the link. For AI checks, first start the configured worker and choose Add item → Scan photo and review the results.
