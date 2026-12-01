import { permanentRedirect } from "next/navigation"

export default async function LegacyPlanner({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; notice?: string }>
}): Promise<never> {
  const { week, notice } = await searchParams
  const query = new URLSearchParams()
  if (typeof week === "string") query.set("week", week)
  if (typeof notice === "string") query.set("notice", notice)
  permanentRedirect("/planner" + (query.size ? "?" + query.toString() : ""))
}
