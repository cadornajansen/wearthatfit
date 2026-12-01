import { notFound } from "next/navigation"
import type { ReactElement } from "react"

export const metadata = {
  title: "Component lab",
  robots: { index: false, follow: false },
}

export default async function LabPage(): Promise<ReactElement> {
  if (process.env.NODE_ENV !== "development") notFound()
  const { ComponentLab } = await import("./component-lab")
  return <ComponentLab />
}
