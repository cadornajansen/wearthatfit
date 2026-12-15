# Wearthat backend

## Founder Pass pilot

To grant access in the live app, set `FOUNDER_PASS_DB_TARGET=hosted`,
`FOUNDER_PASS_APP_URL=https://wearthat.fit`, and `FOUNDER_PASS_EMAIL_MODE=resend`
in the operator's `.env.local`. The command uses the signed-in Supabase CLI and
targets the project from `NEXT_PUBLIC_SUPABASE_URL`. Apply the Founder Pass
migration first. Run `pnpm founder-pass grant tester@example.com` after signup.
Repeating it preserves the expiry and skips email already accepted by Resend.

Ask an invited tester to sign up with Google and tell you the email they used.
After signup, run the following from the project root against a **local** Supabase
stack with the project migrations applied:

```sh
pnpm founder-pass grant tester@example.com
pnpm founder-pass revoke tester@example.com
```

Use Node 24 and the PostgreSQL `psql` client. The command connects to
`127.0.0.1:54322/postgres` as the local database administrator. Supply the
local database password with `PGPASSWORD` or your PostgreSQL password file.
`FOUNDER_PASS_DB_PORT` overrides the port for an isolated local fixture.
The command reads `.env.local`. It also accepts an account UUID.

The email must match one verified Auth account. A grant starts a single
30-day window with the advertised Pro benefits. A repeat prints the existing
expiry, including after revocation. Select the five participants manually.
The pass uses a separate scan allowance from a subsequent purchase. Billing
history and the option to purchase are independent of the pass.

### Email and welcome

Local setup defaults to `FOUNDER_PASS_EMAIL_MODE=preview`. A grant writes the
exact email to the local preview path printed by the command. Previewing uses
no API key. To exercise the Resend delivery path with a local verified fixture,
set the following server-only values in `.env.local`:

```dotenv
FOUNDER_PASS_EMAIL_MODE=resend
FOUNDER_PASS_FROM="WearThatFit <hello@wearthat.fit>"
FOUNDER_PASS_APP_URL=http://localhost:3000
RESEND_API_KEY=<your sending key>
```

In Resend, use a sending key for the verified `wearthat.fit` domain. For a
provider smoke test use a local fixture whose confirmed email is
`delivered@resend.dev` (Resend's simulated delivery recipient). With
`resend` enabled the grant command sends to the verified email of the account
you specify. Set the app URL to the intended recipient-facing origin before
using real email. Return to `preview` for everyday local testing.

If delivery fails, the grant remains active. Rerun the same grant after fixing
the problem. The command uses a stable Resend idempotency key and stores the
provider message ID after acceptance. If a prior attempt is more than 23 hours
old and has no recorded message ID, check Resend's email log before attempting
manual recovery. Revoking a pass does not send a welcome email.

Opening a signed-in workspace shows the welcome dialog once per active pass.
It waits for existing dialogs, gives the expiry date, and explains that there
is no automatic renewal. The account menu retains the expiry afterward.

To verify the database behavior on a migrated local stack, run
`psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -f supabase/tests/founder_passes.sql`.
The fixtures roll back. Set `FOUNDER_PASS_DB_TARGET=local` for local tests.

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

## Wardrobe side views

`pnpm dev` shows the hanging rails with paired artwork for the six starter
pieces and 18 older catalog pieces. Other pieces use their angled fronts
until previews are available. Set `WARDROBE_RAILS=true` on the web
server to show this view outside development. The rails alone send no photos
for generation.

For the demo, set `WARDROBE_SIDE_OWNER_ID` to the same private profile UUID
on the web server and worker. Without it generation stays off. Only that
account can enable side views and send cutouts for processing. Keep the ID
server-side. Rail browsing is available to everyone with a wardrobe.

To enable personal side views in production, use this rollout order.

1. Apply `20261214160000_wardrobe_sides.sql` and deploy the updated web app
   and worker. The migration claims a hanger job in the same transaction
   that reserves it, keeping it out of the queue for older scan workers.
2. Set the same positive whole numbers on the web server and worker for
   `AI_SIDE_PREVIEW_DAILY_LIMIT` (attempts per account per UTC day),
   `AI_SIDE_PREVIEW_MAX_CENTS` (reserve enough for one transparent 1536×1024
   image edit and one comparison of the original with the two views), and
   `AI_DAILY_BUDGET_CENTS` (shared across all AI work).
   Keep the per-piece amount within the daily budget.
   Check actual provider spend against the reservation. Users spend no scans.
3. Set `WARDROBE_SIDE_VIEWS=true` on the long-running `pnpm worker`, then
   on the web server. Keep the worker running even when the web app uses
   Vercel. Only the worker looks for missing side images after a tab closes.

For local use against the linked project, run `pnpm worker --hangers` in a
separate terminal alongside `pnpm dev`. This mode handles only hanger jobs
and their cleanup. Keep it running until Wardrobe → Queue is complete.

After a person agrees, the worker looks for saved cutouts without hanging
views, including future saves. It keeps the original image for Studio. Each
private WebP contains two 720×720 frames, front on the left and side on the
right, with the hanger hook centered 14px from the top.
It processes one piece per account at a time. It checks
permission before sending each request to OpenAI. Turning off side views stops
new requests. A request already sent may still incur costs. Failed pieces
require an explicit retry in Queue. Reaching a daily cap defers remaining pieces.

To pause generation globally, turn off `WARDROBE_SIDE_VIEWS` on every worker
before disabling it on the web server. This keeps the off switch available
while any worker can still send requests.
Keep the migration and updated worker in place. Private side images live in
the `studio` bucket under `<owner>/garment_side/`. Include this folder when
erasing an account's stored files. Archiving a piece preserves its side image
for restoration. The enabled worker clears files from unsuccessful attempts.

Run `node --test scripts/side-views.test.ts` for offline checks and
`supabase/tests/wardrobe_sides.sql` on a disposable migrated database.

## Data relationships

A Google account has one public profile and a private wardrobe. Each saved outfit references one top and one pair of pants through outfit items. A Mood references an outfit and adds palette, silhouette and styling notes. Publishing snapshots an outfit or Mood and its approved cover into a post. A remix remembers its source post, and a published remix links back to it. Bookmarks are private account-to-post links.

## Verify

Run `pnpm lint`, `pnpm typecheck`, and `pnpm build`. Run `supabase/tests/studio.sql` against a disposable migrated Postgres database with the Supabase roles and schemas. Its two-account fixtures roll back after checking ownership, queue limits, save and publish retries, extraction approval, remix lineage, and withdrawal.

For a browser check, sign into Studio, save a fit, then open My library and preview the Studio composition. Publish it, open the shared link in a signed-out window, then unpublish it and reload the link. For AI checks, first start the configured worker and choose Add item → Scan photo and review the results.
