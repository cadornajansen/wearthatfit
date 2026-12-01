import { createPolar } from "@polar-sh/sdk/2026-10"

// Used for release only. The website reads the same immutable start instant.
const checkOnly = process.argv[2] === "--check"
const expected =
  (checkOnly ? undefined : process.argv[2]) ??
  process.env.LAUNCH_OFFER_STARTS_AT ??
  ""
const start = Date.parse(expected)
if (
  !checkOnly &&
  (!Number.isFinite(start) || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(expected))
)
  throw new Error("Provide the launch timestamp with its UTC offset.")
const configured = process.env.LAUNCH_OFFER_STARTS_AT
if (!checkOnly && configured && Date.parse(configured) !== start)
  throw new Error("The website launch timestamp differs.")
const startsAt = checkOnly ? "" : new Date(start).toISOString()
const endsAt = checkOnly
  ? ""
  : new Date(start + 168 * 60 * 60 * 1000).toISOString()
const staged = Date.parse("2099-01-01T00:00:00Z")
const accessToken = process.env.POLAR_ACCESS_TOKEN
if (!accessToken) throw new Error("Polar access is not configured.")
const polar = createPolar({
  accessToken,
  environment:
    process.env.POLAR_SERVER === "sandbox" ? "sandbox" : "production",
})
const tiers = [
  {
    code: "LAUNCH50",
    id: process.env.POLAR_PRO_LAUNCH_DISCOUNT_ID,
    product: process.env.POLAR_PRO_PRODUCT_ID,
    php: 5000,
    usd: 100,
  },
  {
    code: "LAUNCH150",
    id: process.env.POLAR_INFLUENCER_LAUNCH_DISCOUNT_ID,
    product: process.env.POLAR_INFLUENCER_PRODUCT_ID,
    php: 15000,
    usd: 300,
  },
]
const discounts = await Promise.all(
  tiers.map(async (tier) => {
    if (!tier.id || !tier.product)
      throw new Error("Missing billing environment for " + tier.code)
    const discount = await polar.discounts.get(tier.id)
    if (
      discount.code !== tier.code ||
      discount.type !== "fixed" ||
      discount.duration !== "once" ||
      discount.products.length !== 1 ||
      discount.products[0].id !== tier.product ||
      discount.max_redemptions_per_customer !== 1 ||
      !("amounts" in discount) ||
      discount.amounts?.php !== tier.php ||
      discount.amounts?.usd !== tier.usd
    )
      throw new Error("Unexpected discount configuration for " + tier.code)
    const oldStart = Date.parse(discount.starts_at ?? "")
    if (
      !checkOnly &&
      oldStart !== staged &&
      (oldStart !== start ||
        Date.parse(discount.ends_at ?? "") !== Date.parse(endsAt))
    )
      throw new Error(
        "Refusing to restart the existing launch window for " + tier.code
      )
    return discount
  })
)
for (const discount of discounts) {
  if (checkOnly) {
    console.log(discount.code, discount.starts_at, discount.ends_at)
    continue
  }
  if (Date.parse(discount.starts_at ?? "") !== start)
    await polar.discounts.update(discount.id, {
      starts_at: startsAt,
      ends_at: endsAt,
    })
  const saved = await polar.discounts.get(discount.id)
  if (
    Date.parse(saved.starts_at ?? "") !== start ||
    Date.parse(saved.ends_at ?? "") !== Date.parse(endsAt)
  )
    throw new Error("Could not verify the launch window for " + discount.code)
  console.log(discount.code, startsAt, endsAt)
}
