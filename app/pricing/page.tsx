import { headers } from "next/headers"
import { Plus } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { PlanCards } from "@/components/plan-cards"
import { studioPlan } from "@/lib/backend/plans"
import { viewer } from "@/lib/backend/auth"
import { getRegionalPricing } from "@/lib/pricing"
import { pageMetadata } from "@/lib/site-metadata"

export const metadata = pageMetadata(
  "/pricing",
  "Pricing | wearthatfit",
  "Compare Free, Pro and Influencer plans for your wardrobe, weekly outfit planner and shareable lookbooks."
)

const comparison = [
  [
    "Personal wardrobe",
    "5 tops + 5 pants",
    "50 tops + 50 pants",
    "Unlimited tops and pants",
  ],
  ["Photo scans", "10 per day", "1,000 per paid month", "5,000 per paid month"],
  ["Uploads at once", "1", "3", "3"],
  ["Save, share and remix fits", "Included", "Included", "Included"],
  ["Weekly planner and wear history", "—", "Included", "Included"],
  ["Profile badge", "—", "Pro", "Influencer"],
  ["Shareable lookbooks", "—", "—", "Included"],
  ["Private outfit insights", "—", "—", "Saves and remixes"],
]

const questions = [
  [
    "What counts as a scan?",
    "One successfully processed photo uses one scan, even if it contains both a top and pants. Saving a fit, planning it or remixing it uses zero scans.",
  ],
  [
    "When do my scans refresh?",
    "Free scans refresh at midnight in Manila. Paid scans refresh on your billing date. Unused scans expire at the end of that period.",
  ],
  [
    "Can I change or cancel my plan?",
    "Yes. Review the prorated charge before upgrading from Pro to Influencer. A downgrade or cancellation takes effect at renewal. Your saved outfits and planner history stay available.",
  ],
  [
    "What happens to my lookbooks if I downgrade?",
    "Published lookbooks keep their share links, and you can unpublish them. An active Influencer subscription lets you edit lookbooks and see private outfit insights.",
  ],
]

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ tier?: string }>
}) {
  const [requestHeaders, user, query] = await Promise.all([
    headers(),
    viewer(),
    searchParams,
  ])
  const plan = user ? await studioPlan(user.id) : null
  const pricing = getRegionalPricing(requestHeaders.get("x-vercel-ip-country"))
  if (plan && !plan.canUseLaunchOffer) pricing.offerActive = false
  return (
    <div id="top" className="min-h-dvh bg-[#f4f4f0] text-[#191c19]">
      <SiteHeader pricing={pricing} />
      <main className="mx-auto max-w-6xl px-5 pt-12 pb-20 sm:px-10 md:pt-20">
        <header className="mb-8">
          <h1 className="text-6xl leading-none font-medium tracking-[-0.075em] sm:text-8xl">
            Studio pricing
          </h1>
          <p className="mt-4 max-w-xl text-lg text-neutral-600">
            Start with your closet. Add a weekly planner or publish lookbooks
            for your audience.
          </p>
          {pricing.offerActive && (
            <p className="mt-4 text-sm text-neutral-600">Launch prices apply to your first paid month.</p>
          )}
        </header>
        <PlanCards
          pricing={pricing}
          current={plan?.billingTier}
          selected={query.tier}
        />
        <section aria-labelledby="compare" className="mt-16 md:mt-24">
          <h2
            id="compare"
            className="mb-7 text-4xl font-medium tracking-[-0.065em]"
          >
            Compare plans
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-black/10 bg-white">
            <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
              <thead className="bg-[#e9ebe4]">
                <tr>
                  {["Features", "Free", "Pro", "Influencer"].map((name) => (
                    <th
                      key={name}
                      scope="col"
                      className="px-4 py-4 font-semibold"
                    >
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map(([label, ...values]) => (
                  <tr key={label} className="border-t border-black/8">
                    <th className="px-4 py-4 font-medium" scope="row">
                      {label}
                    </th>
                    {values.map((value, i) => (
                      <td key={i} className="px-4 py-4 text-neutral-600">
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="mt-16 grid gap-6 md:mt-24 md:grid-cols-[1fr_1.5fr]">
          <h2 className="text-4xl font-medium tracking-[-0.065em]">
            Billing FAQ
          </h2>
          <div>
            {questions.map(([question, answer]) => (
              <details
                key={question}
                className="group border-t border-black/15 py-4"
              >
                <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {question}
                  <Plus size={18} className="shrink-0 group-open:rotate-45" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
