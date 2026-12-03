import { webhooks } from "@polar-sh/sdk/2026-10"
import { database, uuid } from "@/lib/backend/store"
import { productTier } from "@/lib/backend/billing"
import { fulfillUpgrade } from "@/lib/backend/tier-upgrade"

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.POLAR_WEBHOOK_SECRET
  if (!secret || !process.env.POLAR_PRO_PRODUCT_ID)
    return new Response("Billing is unconfigured", { status: 503 })
  let event
  try {
    event = await webhooks.validateEvent(
      await request.text(),
      Object.fromEntries(request.headers),
      secret
    )
  } catch {
    return new Response("Invalid webhook", { status: 400 })
  }
  if (event.type !== "order.paid") return new Response(null, { status: 204 })
  const order = event.data
  if (!order.paid) return new Response(null, { status: 204 })
  if (
    order.product_id &&
    order.product_id === process.env.POLAR_UPGRADE_PRODUCT_ID
  ) {
    try {
      await fulfillUpgrade(order)
      return new Response(null, { status: 204 })
    } catch {
      return new Response("Retry upgrade fulfillment", { status: 503 })
    }
  }
  const tier = productTier(order.product_id)
  if (
    !tier ||
    !order.subscription_id ||
    ![
      "subscription_create",
      "subscription_cycle",
      "subscription_update",
    ].includes(order.billing_reason)
  )
    return new Response(null, { status: 204 })
  const user = order.customer.external_id
  const period = order.items.find(
    (item) => !item.proration && item.start_timestamp && item.end_timestamp
  )
  const subscription = order.subscription
  const billedAt = Date.parse(order.created_at)
  const samePeriod =
    subscription &&
    Date.parse(subscription.current_period_start) <= billedAt &&
    billedAt < Date.parse(subscription.current_period_end)
  let startsAt =
    period?.start_timestamp ??
    (samePeriod ? subscription.current_period_start : null)
  let endsAt =
    period?.end_timestamp ??
    (samePeriod ? subscription.current_period_end : null)
  // A proration covers only the remaining days. Its entitlement shares the
  // original scan window, even when the webhook arrives after renewal.
  if (order.billing_reason === "subscription_update" && uuid(user)) {
    const window = await database()
      .from("pro_periods")
      .select("starts_at,ends_at")
      .eq("owner_id", user)
      .eq("subscription_id", order.subscription_id)
      .lte("starts_at", order.created_at)
      .gt("ends_at", order.created_at)
      .order("starts_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ starts_at: string; ends_at: string }>()
    if (window.error || !window.data)
      return new Response("Retry after original payment", { status: 503 })
    startsAt = window.data.starts_at
    endsAt = window.data.ends_at
  }
  if (!uuid(user) || !startsAt || !endsAt)
    return new Response("Missing subscription period or customer", {
      status: 422,
    })
  // Line item dates describe the original payment even when its webhook arrives late.
  const { error } = await database()
    .from("pro_periods")
    .upsert(
      {
        order_id: order.id,
        owner_id: user,
        starts_at: startsAt,
        ends_at: endsAt,
        tier,
        subscription_id: order.subscription_id,
        welcome_eligible: order.billing_reason === "subscription_create",
        effective_at:
          order.billing_reason === "subscription_update"
            ? order.created_at
            : startsAt,
      },
      { onConflict: "order_id", ignoreDuplicates: true }
    )
  return new Response(null, { status: error ? 503 : 204 })
}
