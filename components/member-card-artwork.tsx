import type { ReactElement, Ref } from "react"
import { MemberSeal } from "@/components/member-badge"
import { memberLevelNames, type MemberCardIdentity } from "@/lib/member-card"
import { siteOrigin } from "@/lib/site-metadata"

export const memberCardHeights = {
  compact: 540,
  square: 1080,
  story: 1920,
} as const
export type ShareFormat = "square" | "story"

const brandMark = "M256 256H128L0 128h128zM256 128H128L0 0h128z"
const layout = {
  compact: {
    top: 52,
    tier: 282,
    rule: 335,
    name: 409,
    handle: 467,
    url: 0,
    mark: "translate(660 -160) scale(2.35)",
  },
  square: {
    top: 76,
    tier: 638,
    rule: 720,
    name: 821,
    handle: 893,
    url: 1002,
    mark: "translate(420 -100) scale(3.25)",
  },
  story: {
    top: 268,
    tier: 1088,
    rule: 1190,
    name: 1320,
    handle: 1410,
    url: 1590,
    mark: "translate(260 140) scale(4.25)",
  },
}

export function MemberCardArtwork({
  member,
  format,
  className,
  ref,
}: {
  member: MemberCardIdentity
  format: keyof typeof memberCardHeights
  className?: string
  ref?: Ref<SVGSVGElement>
}): ReactElement {
  const { top, tier, rule, name, handle, url, mark } = layout[format]
  const height = memberCardHeights[format]
  const compact = format === "compact"
  const plan = memberLevelNames[member.level]
  const displayName =
    member.displayName?.trim() ||
    (member.handle ? `@${member.handle}` : "WearThatFit member")
  const showHandle = member.handle && displayName !== `@${member.handle}`
  const profileUrl = new URL(
    member.handle ? `/u/${encodeURIComponent(member.handle)}` : "/",
    siteOrigin
  )
  const nameLength = Array.from(displayName).length
  const nameSize = Math.min(
    compact ? 62 : 70,
    Math.max(34, Math.floor(1400 / nameLength))
  )

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 1080 ${height}`}
      width="1080"
      height={height}
      ref={ref}
      className={className}
      role="img"
      aria-label={`${displayName} · ${plan} member card`}
      fontFamily="Arial, Helvetica, sans-serif"
    >
      <rect width="1080" height={height} fill="#171b26" />
      <g transform={mark}>
        <path d={brandMark} fill="#27396d" />
        <path
          d={brandMark}
          fill="none"
          stroke="#425b9e"
          strokeWidth="0.65"
          transform="translate(0 5)"
        />
      </g>
      <g transform={`translate(66 ${top})`}>
        <path d={brandMark} transform="scale(.19)" fill="#86a8ff" />
        <text
          x="64"
          y="41"
          fill="#fcfbf7"
          fontSize="54"
          fontWeight="600"
          letterSpacing="-3.9"
        >
          wearthatfit
        </text>
      </g>
      <text
        x="66"
        y={tier - (compact ? 103 : 143)}
        fill="#c1cdf1"
        fontSize={compact ? 24 : 28}
        fontWeight="700"
        letterSpacing="5"
      >
        MEMBER PASS
      </text>
      <text
        x="62"
        y={tier}
        fill="#faf9f4"
        fontSize={compact ? 112 : 144}
        fontWeight="700"
        letterSpacing="-7"
      >
        {plan}
      </text>
      <path d={`M66 ${rule}H1014`} stroke="#5b657c" strokeWidth="2" />
      <g
        transform={`translate(64 ${name - (compact ? 55 : 61)}) scale(${compact ? 2.55 : 2.9})`}
      >
        <g
          className={
            compact
              ? "motion-safe:animate-in motion-safe:delay-150 motion-safe:duration-300 motion-safe:fill-mode-both motion-safe:fade-in"
              : undefined
          }
        >
          <MemberSeal />
        </g>
      </g>
      <text
        x="151"
        y={name}
        fill="#f7f7fb"
        fontSize={nameSize}
        fontWeight="600"
        letterSpacing="-2"
        textLength={
          nameSize * nameLength > 842
            ? Math.min(842, nameLength * nameSize * 0.63)
            : undefined
        }
        lengthAdjust="spacingAndGlyphs"
      >
        {displayName}
      </text>
      {showHandle && (
        <text x="151" y={handle} fill="#c2cbe0" fontSize={compact ? 32 : 38}>
          @{member.handle}
        </text>
      )}
      {!compact && (
        <text
          x="66"
          y={url}
          fill="#ced9fa"
          fontSize="29"
          fontFamily="monospace"
        >
          {profileUrl.host}
          {profileUrl.pathname === "/" ? "" : profileUrl.pathname}
        </text>
      )}
    </svg>
  )
}
