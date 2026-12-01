# wearthatfit subscription billing

The production Polar organization is `wearthatfit`. The existing monthly Pro product retains its original ID. The private Influencer product supports monthly subscriptions. A separate private one-time product covers the remaining days of a paid Pro subscription when its owner upgrades. PHP is the organization default.

| Monthly plan | Philippines | International | Eligible first invoice |
| --- | --- | --- | --- |
| Pro | ₱249 | US$4.99 | ₱199 or US$3.99 with LAUNCH50 |
| Influencer | ₱649 | US$12.99 | ₱499 or US$9.99 with LAUNCH150 |

## Payment flow

1. Pricing and **My plan** show the currency for the country Vercel detected. An unavailable country defaults to PHP. Existing subscriptions retain their currency when switching tiers.
2. A signed-in account selects a paid tier. `POST /checkout` selects its configured product, checks Supabase payment history and confirms first-purchase eligibility against Polar before applying a launch discount. Polar shows the final total before payment. Both discounts apply once, each is restricted to its product, and checkout locks code entry.
3. Polar sends `order.paid` to `https://wearthat.fit/api/webhook/polar` (endpoint ID `1d7790c5-4763-42f4-a1b1-6e73ac3d81f2`). The SDK verifies the signature. A paid order for the configured subscription grants access between its billing timestamps. The order ID makes redelivery safe.
4. A paid renewal opens a fresh allowance of 1,000 scans for Pro or 5,000 for Influencer. Both tiers allow three concurrent scans. Pro can keep 50 tops and 50 pairs of pants. Influencer has unlimited tops and pants. A canceled subscription retains the paid period. At expiry, Studio applies Free limits for new additions and retains existing garments and planner history.
5. Upgrading opens a hosted checkout with a fixed one-time amount. The quote credits the Pro price purchased for the unused part of the current cycle. Only one checkout can be surfaced for that subscription and cycle at once. Its signed paid receipt grants Influencer for the original scan window and schedules Influencer on the existing subscription for renewal. An expiring cycle or an amount below Polar's minimum offers a change at renewal for confirmation.
6. A downgrade schedules Pro on the existing subscription at renewal. The hosted customer portal lets a subscriber manage payments and cancel. Tier selection goes through the app, and Polar disallows multiple subscriptions for a customer.

Keep `customer_portal_settings.subscription.update_plan` set to `false` so a portal visit cannot bypass the app's upgrade quote. Polar's subscription settings also specify `allow_multiple_subscriptions: false` and `proration_behavior: next_period`.

## Configuration

The server reads `POLAR_SERVER`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_PRO_PRODUCT_ID`, `POLAR_INFLUENCER_PRODUCT_ID`, `POLAR_UPGRADE_PRODUCT_ID`, `POLAR_PRO_LAUNCH_DISCOUNT_ID`, `POLAR_INFLUENCER_LAUNCH_DISCOUNT_ID`, and `LAUNCH_OFFER_STARTS_AT`. Each Polar environment needs its own credentials, product IDs, discount IDs and webhook secret. Local configuration is ignored by Git.

Set `LAUNCH_OFFER_STARTS_AT` to one ISO timestamp with an explicit time zone. When production is ready, run the following against the same environment. It verifies both product restrictions and monetary amounts, sets the end exactly 168 hours after the start, and reads both saved windows back. A retry with the original launch instant is safe.

```powershell
node --env-file=.env.local scripts/activate-launch-offer.ts $env:LAUNCH_OFFER_STARTS_AT
```

## Release checks

- Verify the custom domain opens Studio through Google sign-in. Confirm the callback uses the same host.
- Check the merchant account's **checkout payments** and **subscription renewals** capabilities before announcing paid availability.
- Check a paid subscription or provider-authorized test order through webhook delivery before claiming an end-to-end payment. Opening checkout alone cannot verify a payment.
- When resuming the cost benchmark, compare total scanner cost including retries with the number of usable results. The live benchmark was deferred.

## Changed files

| File | Purpose |
| --- | --- |
| `package.json`, `pnpm-lock.yaml` | Install and pin the Polar SDK. |
| `.env.local` (ignored) | Local Polar configuration and Vercel project linkage credentials. |
| `.vercel/project.json` (ignored) | Link the checkout to the existing Vercel project. |
| `.vercelignore` | Exclude local secrets and database tooling metadata from deployment. |
| `supabase/migrations/20261201000300_studio_plans.sql` | Store paid periods, reserve scan capacity, enforce wardrobe limits, and save planned outfits. |
| `supabase/migrations/20261201000400_billing_tiers.sql` | Preserve existing Pro periods and scan windows, store tier changes, and deduplicate upgrade fulfillment. |
| `supabase/migrations/20261201000600_influencer_limits.sql` | Set the Influencer scan allowance to 5,000 and skip the wardrobe cap for Influencer additions. |
| `supabase/tests/billing.sql`, `supabase/tests/influencer_limits.sql` | Rollback checks for first-purchase eligibility, duplicate delivery, the 5,000th scan, unlimited wardrobe growth, and retention after a downgrade. |
| `lib/backend/billing.ts`, `lib/backend/tier-upgrade.ts` | Restrict checkout to configured products, credit the original paid receipt, and synchronize the paid upgrade. |
| `scripts/activate-launch-offer.ts` | Check or activate both coupons with one fixed start and end. |
| `supabase/tests/plans.sql` | Rollback-only checks for limits, resets, failed scans, and planning. |
| `app/checkout/route.ts` | Start authenticated, region-priced checkout. |
| `app/api/webhook/polar/route.ts` | Verify a payment notification and grant the paid period once. |
| `lib/backend/plans.ts`, `app/api/plan/route.ts` | Read and serve the user's current plan, balance, and reset timestamp. |
| `app/api/scans/reserve/route.ts` | Admit uploads or ask a waiting tab to retry. |
| `app/api/assets/route.ts`, `lib/studio-client.ts` | Check the upload reservation and fit large phone images within the hosted request limit. |
| `app/api/jobs/route.ts`, `app/api/jobs/[id]/route.ts` | Enqueue work and run queued jobs on Vercel. |
| `lib/backend/process-job.ts`, `scripts/studio-worker.ts` | Share job processing between Vercel and three local worker lanes. |
| `app/api/studio/route.ts`, `components/studio-add-item.tsx` | Surface per-category limits and allow a new scan before reviewing an earlier result. |
| `components/studio-plan-summary.tsx`, `components/studio-account-controls.tsx` | Show membership, balance, renewal timing, checkout, and the planner in Studio. |
| `app/wardrobe/planner/page.tsx` | Browse weeks, plan or swap a saved outfit, and record wear. |
| `app/u/[handle]/page.tsx` | Show the badge during an active paid period. |
| `lib/backend/auth.ts`, `proxy.ts` | Preserve authentication when opening the planner or checkout. |
| `POLAR_SETUP.md` | Payment flow, deployment settings, and release checks. |
