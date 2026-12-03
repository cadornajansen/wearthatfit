import type { ReactElement } from "react"
import { memberLevelNames, type MemberLevel } from "@/lib/member-card"
import { cn } from "@/lib/utils"

export function MemberSeal(): ReactElement {
  return (
    <>
      <polygon
        fill="#1479e8"
        stroke="#1479e8"
        strokeWidth="1.25"
        strokeLinejoin="round"
        points="12,1.05 14.81,3.35 18.44,3.14 19.36,6.65 22.41,8.62 21.1,12 22.41,15.38 19.36,17.35 18.44,20.86 14.81,20.65 12,22.95 9.19,20.65 5.56,20.86 4.64,17.35 1.59,15.38 2.9,12 1.59,8.62 4.64,6.65 5.56,3.14 9.19,3.35"
      />
      <path
        d="m7.4 11.9 3.1 3.1 6.35-6.4"
        fill="none"
        stroke="white"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.65"
      />
    </>
  )
}

export function MemberBadge({
  level,
  className,
}: {
  level: MemberLevel
  className?: string
}): ReactElement {
  const label = `WearThatFit ${memberLevelNames[level]} member`
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 24 24"
      className={cn(
        "inline-block size-[0.7em] shrink-0 align-baseline",
        className
      )}
    >
      <title>{label}</title>
      <MemberSeal />
    </svg>
  )
}
