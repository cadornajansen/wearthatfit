import type { ReactElement } from "react"
import { memberLevelNames, type MemberLevel } from "@/lib/member-card"
import { cn } from "@/lib/utils"

export function MemberSeal(): ReactElement {
  return (
    <>
      <path
        fill="#245be0"
        d="M12 1.1c1.2 0 2 1.4 3.1 1.7s2.5-.3 3.4.4.9 2.3 1.6 3.2 2.2 1.3 2.5 2.4-.6 2.4-.6 3.5.9 2.3.5 3.4-1.9 1.4-2.6 2.3-.8 2.5-1.8 3.1-2.4 0-3.5.3-2 1.6-3.1 1.5-1.9-1.4-3-1.8-2.6.2-3.5-.5-.8-2.3-1.5-3.2-2.1-1.3-2.4-2.5.7-2.3.7-3.4-.8-2.4-.4-3.5 1.9-1.3 2.7-2.2.9-2.4 1.9-3 2.4.1 3.5-.2S10.9 1.1 12 1.1Z"
      />
      <path
        d="m7.4 12.1 3.1 3.1 6.1-6.3"
        fill="none"
        stroke="white"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.35"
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
