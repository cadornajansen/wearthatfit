import { siteName } from "@/lib/site-metadata"
import Image from "next/image"
import { StudioEntryLink } from "@/components/studio-entry-link"
import { StyleStory } from "@/components/style-story"
import { ArrowUpRight, Layers, Plus } from "lucide-react"
import type { ReactElement } from "react"
import { StylePicker } from "@/components/style-picker"
import { CommunityPreview } from "@/components/community-preview"
import { OfferDeadline, PlanCards } from "@/components/plan-cards"
import type { RegionalPricing } from "@/lib/pricing"
import Link from "next/link"

const questions = [
  [
    "What can I try right now?",
    "Remix the sample rack, or sign in to create and save outfits in your own Studio.",
  ],
  [
    "What makes something a Mood?",
    "A Mood is a styling idea you can repeat. It might pair a boxy top with a wide leg, or pick up one color across two pieces. Discover has three sample Moods you can remix in Studio.",
  ],
  [
    "Can I add my own clothes?",
    "Sign in with Google to upload a garment or extract pieces from an outfit photo. You choose which pieces to keep.",
  ],
  [
    "Can I see an outfit on myself?",
    "Fit Check is planned as a styling preview using your photo and selected garments. Today, Studio lets you compare pieces side by side.",
  ],
]

const sectionWidth = "mx-auto w-full max-w-6xl px-5 sm:px-10"
const displayTitle =
  "text-balance text-[clamp(2.6rem,5.2vw,5rem)] leading-[0.98] font-medium tracking-[-0.067em]"

const featureCard =
  "flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[1.35rem] border border-white/90 bg-white shadow-[0_10px_28px_-20px_#38446955]"
const featureCopy = "px-5 pb-6 pt-4 lg:px-6"
const featureTitle =
  "text-xl font-semibold leading-tight tracking-[-0.045em] text-[#242631]"
const featureDescription = "mt-2 text-sm leading-relaxed text-[#535966]"
const tops = "bg-[url('/sampayan/tops.webp')] bg-size-[500%_100%]"
const pants = "bg-[url('/sampayan/pants.webp')] bg-size-[400%_100%]"
const garmentBubbles = [
  [tops, "bg-position-[25%_center]", "left-[12%] top-0 bg-[#d9f2ef]"],
  [pants, "bg-position-[0%_center]", "left-[40%] -top-3 bg-[#dcdcf8]"],
  [tops, "bg-position-[100%_center]", "left-[84%] top-0 bg-[#ddedc7]"],
  [tops, "bg-position-[50%_center]", "left-[29%] top-9 bg-[#ffedbe]"],
  [pants, "bg-position-[100%_center]", "left-[68%] top-8 bg-[#f7ddce]"],
  [tops, "bg-position-[75%_center]", "left-[51%] top-[3.9rem] bg-[#e2e8ef]"],
] as const

const pairingRow =
  "flex h-8 w-[68%] shrink-0 items-center justify-start gap-2 rounded-md border border-slate-100 bg-white/90 px-3 text-[0.69rem] font-medium text-slate-700 shadow-[0_2px_8px_#46547a09]"

export function LandingSections({ pricing }: { pricing: RegionalPricing }): ReactElement {
  return (
    <>
      <StyleStory />
      <section
        id="wardrobe"
        aria-labelledby="wardrobe-title"
        className="scroll-mt-6 bg-[#f0f1f3]"
      >
        <h2 id="wardrobe-title" className="sr-only">
          Wardrobe, Studio and Moods
        </h2>
        <div
          className={`${sectionWidth} grid gap-5 py-14 sm:py-20 md:grid-cols-3`}
        >
          <article data-wardrobe-card="remix" className={featureCard}>
            <div
              aria-hidden="true"
              className="relative isolate h-52 overflow-hidden bg-linear-to-b from-[#f3f5f8] via-[#fafbfc] to-white"
            >
              <svg
                viewBox="0 0 320 145"
                preserveAspectRatio="none"
                className="absolute inset-x-0 top-0 h-36 w-full fill-none stroke-white/90"
              >
                <path
                  d="M-6 0C50 61 142 62 155 135M45 0c24 54 103 70 112 135M110 0c0 48 44 90 49 135M210 0c-4 55-45 84-48 135M280 0c-30 53-106 77-116 135M326 0c-49 61-150 72-160 135"
                  strokeWidth="2"
                />
              </svg>
              {garmentBubbles.map(([sheet, crop, position]) => (
                <span
                  data-garment
                  key={position}
                  className={`absolute grid size-10 -translate-x-1/2 place-items-center overflow-hidden rounded-full border border-white/90 shadow-[0_2px_6px_#4e62881a] ${position}`}
                >
                  <span
                    className={`block w-8 bg-no-repeat ${sheet === pants ? "aspect-[5/6]" : "aspect-square"} ${sheet} ${crop}`}
                  />
                </span>
              ))}
              <span data-hanger className="absolute top-[6.9rem] left-1/2 grid size-14 -translate-x-1/2 place-items-center rounded-full border border-white/65 bg-linear-to-br from-[#16c3e4] via-[#3477ee] to-[#6558df] shadow-[inset_0_1px_1px_#ffffff9c,0_7px_12px_-4px_#414f9655]">
                <Image
                  src="/remix-hanger.svg"
                  width={34}
                  height={34}
                  alt=""
                  unoptimized
                />
              </span>
              <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-lg border border-slate-100 bg-white/90 px-3 py-1.5 text-xs whitespace-nowrap text-slate-700 shadow-sm">
                Sample wardrobe
              </span>
            </div>
            <div className={featureCopy}>
              <h3 className={featureTitle}>Remix your fits.</h3>
              <p className={featureDescription}>
                Five tops, four pairs of pants. Pick a piece from the sample
                wardrobe and see what you can wear with it.
              </p>
            </div>
          </article>

          <article data-wardrobe-card="pairing" className={featureCard}>
            <div
              aria-hidden="true"
              className="relative isolate grid h-52 grid-rows-[1fr_3.75rem_1fr] overflow-hidden bg-[radial-gradient(ellipse_at_86%_15%,#e7c4fa,transparent_53%),radial-gradient(ellipse_at_7%_25%,#10b1de,transparent_68%),linear-gradient(150deg,#5581ed,#5973e5_55%,#5b55d5)]"
            >
              <div data-pair-panel="top" className="flex flex-col items-center justify-end gap-1.5 overflow-hidden rounded-b-[2.1rem] bg-linear-to-b from-white to-[#f5f6fa] pb-1 shadow-[0_4px_14px_#3549a518]">
                <span className={`${pairingRow} opacity-45`}>
                  <span className="size-2.5 rounded-full bg-[#4866c3]" /> Cobalt
                  long sleeve
                </span>
                <span className={pairingRow}>
                  <span className="size-2.5 rounded-full bg-[#d6c6a8]" /> Knit
                  polo
                </span>
              </div>
              <span className="place-self-center text-[clamp(1.2rem,2vw,1.6rem)] font-semibold tracking-[-0.055em] text-white">
                {Array.from("Studio pairing", (letter, index) => <span key={index} data-pair-letter>{letter}</span>)}
              </span>
              <div data-pair-panel="bottom" className="flex flex-col items-center gap-1.5 overflow-hidden rounded-t-[2.1rem] bg-linear-to-b from-[#f4f5fa] to-white pt-1 shadow-[0_-4px_14px_#3549a517]">
                <span className={pairingRow}>
                  <span className="size-2.5 rounded-full bg-[#324358]" />{" "}
                  Carpenter jeans
                </span>
                <span className={`${pairingRow} opacity-45`}>
                  <span className="size-2.5 rounded-full bg-[#89916c]" /> Olive
                  cargos
                </span>
              </div>
            </div>
            <div className={featureCopy}>
              <h3 className={featureTitle}>Swap one piece.</h3>
              <p className={featureDescription}>
                Keep the jeans. Trade the knit for a striped tee. Studio lets
                you try each combination side by side.
              </p>
            </div>
          </article>

          <article
            data-wardrobe-card="mood"
            className={`${featureCard} relative isolate justify-between`}
          >
            <div
              aria-hidden="true"
              data-mood-wash
              className="absolute inset-x-0 top-0 -z-10 h-56 bg-[radial-gradient(ellipse_at_95%_0%,#72d6ef,transparent_62%),radial-gradient(ellipse_at_10%_0%,#aa99f2,transparent_72%)]"
            />
            <div
              aria-hidden="true"
              className="m-5 grid size-14 place-items-center rounded-full border border-white/65 bg-white/35 text-[#463580] shadow-[inset_0_1px_1px_white] backdrop-blur-md"
            >
              <Layers size={24} strokeWidth={1.6} />
            </div>
            <div className={featureCopy}>
              <h3 className={featureTitle}>Remix a Mood.</h3>
              <p className={featureDescription}>
                Start with Sunday knit, a cream polo and dark denim. Open the
                look in Studio and give it your own spin.
              </p>
              <div className="mt-4">
                <StylePicker
                  look={["Knit polo", "Carpenter jeans"]}
                  label="Try the knit polo"
                />
              </div>
            </div>
          </article>
        </div>
      </section>
      <CommunityPreview />
      <section id="pricing" aria-labelledby="plans-title" className="scroll-mt-16 bg-[#f4f4f0]">
        <div className={`${sectionWidth} py-16 md:py-24`}>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <h2 id="plans-title" className={displayTitle}>Studio plans</h2>
            <Link href="/pricing#compare" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold underline underline-offset-4">Compare all features <ArrowUpRight size={15} /></Link>
          </div>
          <PlanCards pricing={pricing} compact />
          <OfferDeadline pricing={pricing} />
        </div>
      </section>

      <section
        id="faq"
        aria-labelledby="faq-title"
        className="scroll-mt-6 border-t border-black/10 bg-[#fafaf7]"
      >
        <div
          className={`${sectionWidth} grid gap-8 py-16 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:py-24`}
        >
          <div>
            <p className="mb-4 text-sm font-semibold text-[#2351c2]">FAQ</p>
            <h2 data-enter="0" id="faq-title" className={displayTitle}>
              Good to know.
            </h2>
          </div>
          <div className="border-t border-neutral-300">
            {questions.map(([question, answer], index) => (
              <details
                key={question}
                data-enter={index}
                className="group border-b border-neutral-300"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-base font-medium tracking-tight focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-lg [&::-webkit-details-marker]:hidden">
                  {question}
                  <Plus
                    aria-hidden="true"
                    size={18}
                    className="shrink-0 group-open:rotate-45"
                  />
                </summary>
                <p className="max-w-prose pr-6 pb-6 text-sm leading-relaxed text-neutral-600 sm:text-base">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-labelledby="closing-title"
        className="bg-[#fafaf8] px-4 pt-6 pb-12 sm:px-10 sm:pb-20"
      >
        <div
          className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#e5fa70] px-6 py-9 text-[#171910] sm:px-12 sm:py-14 lg:px-16"
        >
          <span aria-hidden="true" className="pointer-events-none absolute -bottom-[0.16em] -left-[0.04em] -z-10 text-[clamp(9rem,25vw,26rem)] leading-none font-semibold tracking-[-0.09em] text-white/25 select-none">{siteName}</span>
          <h2 data-enter="0" id="closing-title" className="flex flex-col items-start text-[clamp(2.8rem,6.2vw,5.8rem)] leading-[0.98] font-medium tracking-[-0.075em] lg:flex-row lg:items-center lg:gap-x-[0.18em]">
            <span>Same clothes.</span>{" "}
            <Image src="/studio/closet/ivory-button-shirt.webp" alt="" width={100} height={100} className="hidden size-[1.15em] -rotate-12 object-contain lg:block" />
            <span>New outfit.</span>
            <Image src="/studio/closet/sage-pocket-cargos.webp" alt="" width={100} height={100} className="hidden size-[1.15em] rotate-12 object-contain lg:block" />
          </h2>
          <div data-enter="1" className="mt-7 flex items-center justify-between gap-2 lg:mt-12">
            <StudioEntryLink className="inline-flex min-h-11 shrink-0 items-center gap-3 rounded-full bg-[#171910] px-5 text-sm font-medium text-white hover:bg-[#303427] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">Open studio <ArrowUpRight size={16} aria-hidden="true" /></StudioEntryLink>
            <div aria-hidden="true" className="flex items-center lg:hidden">
              <Image src="/studio/closet/ivory-button-shirt.webp" width={80} height={80} alt="" className="size-14 -rotate-12 object-contain sm:size-20" />
              <Image src="/studio/closet/sage-pocket-cargos.webp" width={80} height={80} alt="" className="-ml-3 size-14 rotate-12 object-contain sm:size-20" />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
