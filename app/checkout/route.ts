import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import {
  hasPaidBefore,
  launchDiscount,
  polar,
  productId,
  productTier,
} from "@/lib/backend/billing"
import { upgradeCheckout } from "@/lib/backend/tier-upgrade"
import { studioPlan } from "@/lib/backend/plans"
import {
  getCurrency,
  getPriceMinor,
  isLaunchOfferActive,
  type Currency,
  type PaidTier,
} from "@/lib/pricing"

export type CheckoutResult =
  | { kind: "checkout"; url: string }
  | {
      kind: "scheduled-quote"
      effectiveAt: string
      amount: number
      currency: Currency
    }
  | { kind: "scheduled"; effectiveAt: string }

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const isJson = request.headers
      .get("content-type")
      ?.includes("application/json")
    const body = isJson ? await jsonBody(request) : { tier: "pro" }
    const origin = new URL(request.url).origin
    const finish = (result: CheckoutResult): Response =>
      result.kind === "checkout" &&
      !isJson &&
      request.headers.get("accept") !== "application/json"
        ? Response.redirect(result.url, 303)
        : Response.json(result, {
            headers: { "Cache-Control": "private, no-store" },
          })
    const plan = await studioPlan(user.id)
    if (body.action === "manage") {
      if (plan.billingTier === "free") throw new InputError("No active paid plan to manage.", 409)
      const session = await polar().customerSessions.create({
        external_customer_id: user.id,
        return_url: origin + "/pricing",
      })
      return finish({ kind: "checkout", url: session.customer_portal_url })
    }
    if (body.tier !== "pro" && body.tier !== "influencer")
      throw new InputError("Choose a paid plan.")
    if (
      body.action !== undefined &&
      body.action !== "quote" &&
      body.action !== "confirm"
    )
      throw new InputError("Choose a valid checkout action.")
    const tier: PaidTier = body.tier
    const subscriptions = await polar().subscriptions.list({
      external_customer_id: user.id,
      active: true,
      limit: 2,
    })
    const subscription = subscriptions.items[0]
    if (subscriptions.items.length > 1)
      throw new InputError(
        "Multiple subscriptions need review. Contact support.",
        409
      )
    if (!subscription) {
      if (plan.billingTier !== "free")
        throw new InputError(
          "Your paid subscription is syncing. Please try again shortly.",
          409
        )
      const currency = getCurrency(request.headers.get("x-vercel-ip-country"))
      const offer =
        isLaunchOfferActive() &&
        plan.canUseLaunchOffer &&
        !(await hasPaidBefore(user.id))
      const discount = offer ? launchDiscount(tier) : null
      const checkout = await polar().checkouts.create({
        products: [productId(tier)],
        external_customer_id: user.id,
        customer_email: user.email,
        currency,
        discount_id: discount,
        allow_discount_codes: false,
        allow_trial: false,
        success_url: origin + `/studio?checkout=returned&tier=${tier}`,
        return_url: origin + "/pricing",
      })
      if (
        checkout.currency !== currency ||
        checkout.discount_id !== discount ||
        checkout.amount - checkout.discount_amount !==
          getPriceMinor(tier, currency, offer)
      )
        throw new InputError(
          "The checkout price changed. Please reload pricing.",
          409
        )
      return finish({ kind: "checkout", url: checkout.url })
    }
    if (plan.billingTier === "free" || !productTier(subscription.product_id))
      throw new InputError(
        "Your payment is syncing. Please try again shortly.",
        409
      )
    if (plan.billingTier === tier)
      throw new InputError("This is already your plan.", 409)
    if (subscription.status !== "active" || subscription.cancel_at_period_end)
      throw new InputError(
        "Manage your subscription to resolve or resume it before switching plans.",
        409
      )
    const currency = subscription.currency
    if (currency !== "php" && currency !== "usd")
      throw new InputError(
        "Contact support to change this subscription currency.",
        409
      )
    const effectiveAt = subscription.current_period_end
    if (tier === "influencer") {
      const url = await upgradeCheckout(user.id, subscription, currency, origin)
      if (url) return finish({ kind: "checkout", url })
      // Near renewal a one-time charge cannot safely settle within the old period.
    }
    if (body.action !== "confirm")
      return finish({
        kind: "scheduled-quote",
        effectiveAt,
        currency,
        amount: getPriceMinor(tier, currency, false),
      })
    if (productId(tier) === subscription.product_id) {
      if (subscription.pending_update)
        await polar().subscriptions.update(subscription.id, {
          pending_update: null,
        })
    } else if (subscription.pending_update?.product_id !== productId(tier)) {
      await polar().subscriptions.update(subscription.id, {
        product_id: productId(tier),
        proration_behavior: "next_period",
        discount_id: null,
      })
    }
    return finish({ kind: "scheduled", effectiveAt })
  })
}
