import type { models } from "@polar-sh/sdk/2026-10"
import { getPriceMinor, type Currency } from "@/lib/pricing"
import { polar, productId } from "./billing"
import { InputError } from "./http"
import { database } from "./store"

type UpgradeCheckout = {
  owner_id: string
  subscription_id: string
  starts_at: string
  ends_at: string
  checkout_id: string
  amount: number
  currency: Currency
  fulfilled_order_id: string | null
  renewal_synchronized: boolean
}

export async function upgradeCheckout(
  owner: string,
  subscription: models.Subscription,
  currency: Currency,
  origin: string
): Promise<string | null> {
  const sku = process.env.POLAR_UPGRADE_PRODUCT_ID
  if (!sku)
    throw new InputError("Upgrade checkout is temporarily unavailable.", 503)
  const db = database()
  const start = subscription.current_period_start
  const end = subscription.current_period_end
  const existing = await db
    .from("tier_upgrade_checkouts")
    .select("*")
    .eq("subscription_id", subscription.id)
    .eq("starts_at", start)
    .maybeSingle<UpgradeCheckout>()
  if (existing.error) throw new Error(existing.error.message)
  const previous = existing.data
  if (previous) {
    const checkout = await polar().checkouts.get(previous.checkout_id)
    if (
      checkout.status === "open" &&
      Date.parse(checkout.expires_at) > Date.now()
    )
      return checkout.url
    if (checkout.status !== "expired" && checkout.status !== "failed")
      throw new InputError(
        "An upgrade is already processing. Refresh shortly.",
        409
      )
  }
  if (subscription.product_id !== productId("pro"))
    throw new InputError(
      "Your latest paid plan is syncing. Refresh shortly.",
      409
    )
  const receipt = await db
    .from("pro_periods")
    .select("order_id")
    .eq("owner_id", owner)
    .eq("starts_at", start)
    .eq("ends_at", end)
    .eq("tier", "pro")
    .limit(1)
    .maybeSingle<{ order_id: string }>()
  if (receipt.error) throw new Error(receipt.error.message)
  if (!receipt.data)
    throw new InputError(
      "Your current paid receipt is syncing. Refresh shortly.",
      409
    )
  const order = await polar().orders.get(receipt.data.order_id)
  if (
    order.subscription_id !== subscription.id ||
    order.currency !== currency ||
    !order.paid
  )
    throw new InputError(
      "Your subscription receipt needs review. Contact support.",
      409
    )
  // Credit the price actually purchased, including an introductory discount.
  const paidProPrice = order.subtotal_amount - order.discount_amount
  const remaining = Math.min(
    1,
    Math.max(
      0,
      (Date.parse(end) - Date.now()) / (Date.parse(end) - Date.parse(start))
    )
  )
  const amount = Math.round(
    (getPriceMinor("influencer", currency, false) - paidProPrice) * remaining
  )
  // Polar requires the organization's default currency in every custom price
  // list. Supply both catalog currencies and explicitly select the subscriber's.
  const otherCurrency = currency === "php" ? "usd" : "php"
  const intro = Boolean(
    order.discount_id &&
    order.discount_id === process.env.POLAR_PRO_LAUNCH_DISCOUNT_ID
  )
  const otherAmount = Math.round(
    remaining *
      (getPriceMinor("influencer", otherCurrency, false) -
        getPriceMinor("pro", otherCurrency, intro))
  )
  const amounts =
    currency === "php"
      ? { php: amount, usd: otherAmount }
      : { php: otherAmount, usd: amount }
  if (amounts.php < 3500 || amounts.usd < 50) return null
  const checkout = await polar().checkouts.create({
    products: [sku],
    prices: {
      [sku]: (["php", "usd"] as const).map((priceCurrency) => ({
        amount_type: "fixed",
        price_currency: priceCurrency,
        price_amount: amounts[priceCurrency],
      })),
    },
    currency,
    external_customer_id: owner,
    allow_discount_codes: false,
    allow_trial: false,
    success_url: origin + "/studio?checkout=returned&tier=influencer",
    return_url: origin + "/pricing",
    metadata: {
      paid_subscription: subscription.id,
      period_start: start,
      period_end: end,
    },
  })
  if (
    checkout.currency !== currency ||
    checkout.amount !== amount ||
    checkout.discount_amount !== 0
  )
    throw new InputError(
      "The upgrade quote changed. Please refresh pricing.",
      409
    )
  if (Date.parse(checkout.expires_at) + 60_000 >= Date.parse(end)) return null
  const row = {
    owner_id: owner,
    subscription_id: subscription.id,
    starts_at: start,
    ends_at: end,
    checkout_id: checkout.id,
    amount,
    currency,
  }
  const saved = previous
    ? await db
        .from("tier_upgrade_checkouts")
        .update(row)
        .eq("checkout_id", previous.checkout_id)
        .is("fulfilled_order_id", null)
        .select("checkout_id")
    : await db
        .from("tier_upgrade_checkouts")
        .upsert(row, {
          onConflict: "subscription_id,starts_at",
          ignoreDuplicates: true,
        })
        .select("checkout_id")
  if (saved.error) throw new Error(saved.error.message)
  if (!saved.data?.length)
    throw new InputError(
      "Another tab opened this upgrade. Try again to use its checkout.",
      409
    )
  return checkout.url
}

export async function fulfillUpgrade(order: models.Order): Promise<void> {
  if (!order.checkout_id || !order.customer.external_id)
    throw new Error("Upgrade receipt lacks a checkout or owner")
  const db = database()
  const found = await db
    .from("tier_upgrade_checkouts")
    .select("*")
    .eq("checkout_id", order.checkout_id)
    .single<UpgradeCheckout>()
  if (found.error || !found.data)
    throw new Error("Upgrade receipt has no matching quote")
  const quote = found.data
  if (quote.renewal_synchronized && quote.fulfilled_order_id === order.id)
    return
  if (
    quote.owner_id !== order.customer.external_id ||
    quote.currency !== order.currency ||
    Date.parse(order.created_at) < Date.parse(quote.starts_at) ||
    Date.parse(order.created_at) >= Date.parse(quote.ends_at) ||
    (order.subtotal_amount !== quote.amount &&
      order.subtotal_amount + order.tax_amount !== quote.amount) ||
    (quote.fulfilled_order_id && quote.fulfilled_order_id !== order.id)
  )
    throw new Error("Upgrade receipt does not match its locked quote")
  // A lease prevents two deliveries from racing a later customer downgrade.
  const claim = await db.rpc("claim_tier_upgrade", {
    p_checkout_id: order.checkout_id,
    p_order_id: order.id,
  })
  if (claim.error) throw new Error(claim.error.message)
  if (claim.data === "done") return
  if (claim.data !== "claimed")
    throw new Error("Upgrade fulfillment is already running")
  const subscription = await polar().subscriptions.get(quote.subscription_id)
  if (subscription.customer_id !== order.customer_id)
    throw new Error("Upgrade subscription owner mismatch")
  const influencer = productId("influencer")
  if (
    subscription.status === "active" &&
    !subscription.cancel_at_period_end &&
    subscription.product_id !== influencer &&
    subscription.pending_update?.product_id !== influencer
  ) {
    await polar().subscriptions.update(subscription.id, {
      product_id: influencer,
      proration_behavior: "next_period",
      discount_id: null,
    })
  }
  const fulfilled = await db.rpc("complete_tier_upgrade", {
    p_checkout_id: order.checkout_id,
    p_order_id: order.id,
    p_paid_at: order.created_at,
  })
  if (fulfilled.error) throw new Error(fulfilled.error.message)
}
