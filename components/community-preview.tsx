import Link from "next/link"
import Image from "next/image"
import type { CSSProperties, ReactElement } from "react"
import { StylePicker, type StudioLook } from "@/components/style-picker"

const sampleMoods = [
  {
    name: "Sunday knit",
    photo: "sunday-knit",
    pieces: ["Knit polo", "Carpenter jeans"],
  },
  {
    name: "Court blue",
    photo: "court-blue",
    pieces: ["Cobalt long sleeve", "Pleated trousers"],
  },
  {
    name: "Field notes",
    photo: "field-notes",
    pieces: ["Striped tee", "Olive cargos"],
  },
] as const satisfies readonly {
  name: string
  photo: string
  pieces: StudioLook
}[]

// Numbers select portraits from the four-column, three-row contact sheet.
const photoRows = [
  [0, 1, "sunday-knit", 2, 3, 4, "field-notes", 5],
  [6, "court-blue", 7, 8, 9, "sunday-knit", 10, 11],
] as const

function PhotoRow({ row }: { row: 0 | 1 }): ReactElement {
  const portraits = photoRows[row].map((photo, index) => {
    const tile =
      "relative mx-[clamp(0.425rem,1.6vw,2rem)] size-[clamp(4.37rem,8.92vw,11.04rem)] shrink-0 overflow-hidden rounded-[16%] shadow-[0_10px_18px_-11px_#262d4190]"
    const offset = [
      "-translate-y-[10%]",
      "translate-y-[13%]",
      "-translate-y-[4%]",
      "translate-y-[6%]",
    ][(index + row) % 4]
    if (typeof photo === "string") {
      return (
        <div key={photo} className={`${tile} ${offset}`}>
          <Image
            src={`/moods/${photo}.webp`}
            alt=""
            fill
            sizes="(max-width: 780px) 70px, (min-width: 1980px) 177px, 9vw"
            className="object-cover object-[center_15%]"
          />
        </div>
      )
    }
    const crop: CSSProperties = {
      backgroundPosition: `${((photo % 4) / 3) * 100}% ${Math.floor(photo / 4) * 50}%`,
    }
    return (
      <div
        key={photo}
        style={crop}
        className={`${tile} ${offset} bg-[url('/moods/community-sheet.webp')] bg-size-[400%_300%] bg-no-repeat`}
      />
    )
  })

  return (
    <div aria-hidden="true" className="py-5 sm:py-8">
      <div
        className={`flex w-max motion-safe:animate-portrait-loop ${row === 1 ? "motion-safe:[animation-direction:reverse]" : ""}`}
      >
        {[0, 1].map((copy) => (
          <div
            key={copy}
            className="flex min-w-screen shrink-0 items-center justify-around"
          >
            {portraits}
          </div>
        ))}
      </div>
    </div>
  )
}

export function CommunityPreview(): ReactElement {
  return (
    <section
      id="discover"
      aria-labelledby="discover-title"
      className="relative scroll-mt-3 overflow-clip py-8 sm:py-12"
    >
      <span id="moods" aria-hidden="true" className="absolute top-0" />
      <PhotoRow row={0} />
      <div className="mx-auto max-w-4xl px-5 py-8 text-center sm:py-12">
        <p className="text-sm font-semibold text-[#2351c2]">
          Discover
        </p>
        <h2
          id="discover-title"
          data-enter="0"
          className="mt-4 text-[clamp(2.8rem,5.5vw,5.6rem)] leading-[0.97] font-medium tracking-[-0.07em] text-neutral-950"
        >
          Find your people.
          <br />
          Remix their fits.
        </h2>
        <p data-enter="1" className="mx-auto mt-5 max-w-[46ch] text-sm leading-relaxed text-balance text-neutral-600 sm:text-base">
          Explore outfits and save inspiration for your wardrobe.{" "}<Link href="/discover" className="underline">Browse Discover</Link>
        </p>
        <div
          aria-label="Sample Moods to remix"
          data-enter="2"
          role="group"
          className="mt-6 flex flex-wrap justify-center gap-2"
        >
          {sampleMoods.map((mood) => (
            <StylePicker
              key={mood.name}
              look={mood.pieces}
              previewPhoto={`/moods/${mood.photo}.webp`}
              label={`Remix ${mood.name}`}
            />
          ))}
        </div>
      </div>
      <PhotoRow row={1} />
    </section>
  )
}
