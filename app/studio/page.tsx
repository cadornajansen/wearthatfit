import { siteName } from "@/lib/site-metadata"
import { notFound } from "next/navigation"
import { requireViewer } from "@/lib/backend/auth"
import { catalog, loadStudio, livePost } from "@/lib/backend/studio"
import { uuid } from "@/lib/backend/store"
import { StudioScreen } from "@/components/studio-screen"
export const metadata = { title: `Style studio — ${siteName}` }
export default async function Studio({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string; remix?: string }>
}) {
  const { sample, remix } = await searchParams
  const query = new URLSearchParams()
  if (typeof sample === "string") query.set("sample", sample)
  if (typeof remix === "string") query.set("remix", remix)
  const user = await requireViewer("/studio?" + query)
  const reference = uuid(remix) ? await livePost(remix) : null
  if (remix && !reference) notFound()
  const names = typeof sample === "string" ? sample.split("|").slice(0, 2) : []
  const keys = names.flatMap((n) =>
    catalog.filter((g) => g.name === n).map((g) => g.id)
  )
  return <StudioScreen data={await loadStudio(user, reference, keys)} />
}
