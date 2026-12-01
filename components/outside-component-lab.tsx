"use client"

import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

export function OutsideComponentLab({
  children,
}: {
  children: ReactNode
}): ReactNode {
  const pathname = usePathname()
  return pathname === "/lab" || pathname.startsWith("/lab/") ? null : children
}
