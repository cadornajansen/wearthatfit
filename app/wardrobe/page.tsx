import { siteName } from "@/lib/site-metadata"
import Link from "next/link"
import { redirect } from "next/navigation"
import { WorkspaceHeader } from "@/components/workspace-header"
import { WardrobeQueue } from "@/components/wardrobe-queue"
import { StudioLibrary } from "@/components/studio-library"
import { PostGrid } from "@/components/community-feed"
import { requireViewer } from "@/lib/backend/auth"
import { loadStudio, postFields } from "@/lib/backend/studio"
import { database, checked } from "@/lib/backend/store"
import type { PublicPost } from "@/lib/backend/types"

export const metadata = {
  title: `My wardrobe — ${siteName}`,
  robots: { index: false },
}
const tabs = ["All", "Favorites", "Published", "Queue"] as const

export default async function Wardrobe({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; edit?: string; start?: string }>
}) {
  const query = await searchParams
  const tab = tabs.find((t) => t.toLowerCase() === query.tab) ?? "All"
  const path =
    tab === "All" ? "/wardrobe" : "/wardrobe?tab=" + tab.toLowerCase()
  const wantsUpload = tab === "All" && query.start === "upload"
  const returnPath = wantsUpload ? "/wardrobe?start=upload" : path
  const user = await requireViewer(
    query.edit === "profile" ? "/wardrobe?edit=profile" : returnPath
  )
  const data = await loadStudio(user, null, [])
  if (query.edit === "profile") redirect("/u/" + data.handle + "?edit=profile")
  if (wantsUpload && data.wardrobeOnboardingPending) redirect("/wardrobe")
  const db = database()
  let posts: PublicPost[] = []
  if (tab === "Published") {
    posts = checked(
      await db
        .from("posts")
        .select(postFields)
        .eq("author_id", user.id)
        .is("withdrawn_at", null)
        .order("published_at", { ascending: false })
    ) as unknown as PublicPost[]
  } else if (tab === "Favorites") {
    const marks = checked(
      await db.from("bookmarks").select("post_id").eq("owner_id", user.id)
    )
    if (marks.length)
      posts = checked(
        await db
          .from("posts")
          .select(postFields)
          .in(
            "id",
            marks.map((m) => m.post_id)
          )
          .is("withdrawn_at", null)
      ) as unknown as PublicPost[]
  }
  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-[#f6f6f4] text-[#262825]">
      <WorkspaceHeader
        activePath="/wardrobe"
        profile={data}
        showOnboarding={!wantsUpload}
      />
      <main
        aria-labelledby="wardrobe-title"
        tabIndex={0}
        className="min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:#91928d_transparent] overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto max-w-[94rem] px-4 pt-9 pb-16 sm:px-8 lg:px-14">
          <h1
            id="wardrobe-title"
            className="text-4xl font-semibold tracking-[-0.055em]"
          >
            My wardrobe
          </h1>
          <nav
            aria-label="Wardrobe views"
            className="mt-4 mb-8 flex gap-6 border-b border-black/10"
          >
            {tabs.map((t) => (
              <Link
                key={t}
                id={"wardrobe-tab-" + t.toLowerCase()}
                aria-current={t === tab ? "page" : undefined}
                href={
                  t === "All" ? "/wardrobe" : "/wardrobe?tab=" + t.toLowerCase()
                }
                scroll={false}
                className="border-b-2 border-transparent py-3 text-sm font-medium text-neutral-500 hover:text-neutral-900 aria-[current=page]:border-neutral-900 aria-[current=page]:text-neutral-900"
              >
                {t}
              </Link>
            ))}
          </nav>
          {tab === "Queue" ? (
            <WardrobeQueue jobs={data.jobs} />
          ) : tab === "Published" ? (
            <PostGrid posts={posts} />
          ) : (
            <StudioLibrary
              data={data}
              favoritesOnly={tab === "Favorites"}
              startWithUpload={wantsUpload}
            />
          )}
          {tab === "Favorites" && posts.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-xl font-semibold tracking-tight">
                Bookmarked looks
              </h2>
              <PostGrid posts={posts} />
            </section>
          )}
        </div>
      </main>
    </div>
  )
}
