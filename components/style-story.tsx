import Image from "next/image"
import type { CSSProperties, ReactElement } from "react"

const lines = [
  "Start with the jeans you live in.",
  "Borrow a color from a look you love.",
  "Put them together your way.",
] as const
const statement = lines.join(" ")
const letterFade =
  "motion-safe:supports-[animation-timeline:view()]:animate-ink-reveal motion-safe:supports-[animation-timeline:view()]:[animation-timeline:--statement] motion-safe:supports-[animation-timeline:view()]:[animation-range:var(--reveal-range)]"

function revealLine(line: string): ReactElement[] {
  const offset = statement.indexOf(line)
  return Array.from(line.matchAll(/\S+/g), ({ 0: word, index }) => (
    <span key={index}>
      {index > 0 && " "}
      <span className="whitespace-nowrap">
        {Array.from(word, (letter, i) => {
          const position = offset + index + i
          const start = 4 + (position / (statement.length - 1)) * 45
          const range = { "--reveal-range": `${start}% ${start + 6}%` } as CSSProperties
          return (
            <span key={i} style={range} className={letterFade}>
              {letter}
            </span>
          )
        })}
      </span>
    </span>
  ))
}

export function StyleStory(): ReactElement {
  return (
    <section
      id="style-story"
      aria-labelledby="style-statement"
      className="isolate px-5 py-[clamp(4rem,10svh,7rem)] text-center"
    >
      <h2
        id="style-statement"
        className="mx-auto max-w-[22em] text-balance text-[clamp(1.9rem,4.05vw,4.15rem)] leading-[1.035] font-medium tracking-[-0.072em] text-[#0b0b0c] [view-timeline-inset:0px] [view-timeline-name:--statement]"
      >
        <span className="sr-only">{statement}</span>
        <span aria-hidden="true">
          {lines.map((line, index) => (
            <span key={line} className="block">
              {index === 2 ? (
                <>
                  {revealLine("Put them together")}{" "}
                  <span className="relative isolate whitespace-nowrap after:absolute after:inset-x-[0.02em] after:bottom-[0.025em] after:-z-10 after:h-[0.16em] after:-rotate-2 after:rounded-full after:bg-[#dce7ff]">
                    {revealLine("your way.")}
                  </span>
                </>
              ) : (
                <>
                  {revealLine(line)}{" "}
                  <span className="relative inline-block h-[0.76em] w-[1.32em] overflow-hidden rounded-[0.25em] align-baseline">
                    <Image
                      src={index === 0 ? "/moods/sunday-knit.webp" : "/moods/court-blue.webp"}
                      alt=""
                      fill
                      sizes="90px"
                      className={index === 0 ? "object-cover object-[center_72%]" : "object-cover object-[center_38%]"}
                    />
                  </span>
                </>
              )}
            </span>
          ))}
        </span>
      </h2>
    </section>
  )
}
