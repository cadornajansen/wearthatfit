import Image from "next/image"
import Link from "next/link"
import type { ReactElement } from "react"
import { LookbookEditor } from "@/components/lookbook-editor"
import { WorkspaceHeader } from "@/components/workspace-header"
import { requireViewer } from "@/lib/backend/auth"
import { ownerLookbooks, type PostInsight } from "@/lib/backend/lookbooks"
import { studioPlan } from "@/lib/backend/plans"
import { database, checked } from "@/lib/backend/store"
import { workspaceProfile } from "@/lib/backend/studio"
import type { PublicPost } from "@/lib/backend/types"

type CreatorPost = Pick<
  PublicPost,
  "id" | "thumbnail_id" | "published_snapshot"
>

export default async function CreatorPage({
  searchParams,
}: {
  searchParams: Promise<{ book?: string }>
}): Promise<ReactElement> {
  const user = await requireViewer("/creator")
  const [profile, plan, books, query] = await Promise.all([
    workspaceProfile(user),
    studioPlan(user.id),
    ownerLookbooks(user.id),
    searchParams,
  ])
  const canPublish = plan.tier === "influencer"
  const selected = books.find((book) => book.id === query.book) ?? null
  const db = database()
  let posts: CreatorPost[] = []
  let insights: PostInsight[] = []
  if (canPublish) {
    const [postResult, counts] = await Promise.all([
      db
        .from("posts")
        .select("id,thumbnail_id,published_snapshot")
        .eq("author_id", user.id)
        .is("withdrawn_at", null)
        .order("published_at", { ascending: false }),
      db.rpc("creator_post_insights", { p_owner: user.id }),
    ])
    posts = checked(postResult) as CreatorPost[]
    insights = checked(counts) as PostInsight[]
  }
  const countsByPost = new Map(insights.map((row) => [row.post_id, row]))
  return (
    <div className="min-h-dvh bg-[#f4f4f2] text-[#171917]">
      <WorkspaceHeader profile={profile} />
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
        <Link
          href={"/u/" + profile.handle}
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          @{profile.handle}
        </Link>
        <h1 className="mt-2 mb-8 text-4xl font-semibold tracking-[-0.065em] sm:text-6xl">
          Creator tools
        </h1>
        {!canPublish && (
          <div className="mb-7 rounded-2xl bg-white p-5">
            <p>
              Create shareable lookbooks and see which outfits people save and
              remix with Influencer.
            </p>
            <Link
              href="/pricing"
              className="mt-2 inline-block text-sm font-medium text-blue-700 underline"
            >
              See Influencer pricing
            </Link>
          </div>
        )}
        {(canPublish || books.length > 0) && (
          <div className="grid items-start gap-5 md:grid-cols-[1fr_2fr]">
            <section className="rounded-3xl border border-black/10 p-5 sm:p-6">
              <h2 className="mb-4 text-xl font-semibold tracking-tight">
                Your lookbooks
              </h2>
              {books.length ? (
                <ul className="space-y-3">
                  {books.map((book) => (
                    <li key={book.id}>
                      <Link
                        href={"/creator?book=" + book.id}
                        aria-current={
                          selected?.id === book.id ? "page" : undefined
                        }
                        className="block rounded-lg py-1 text-sm hover:text-blue-700 aria-[current=page]:text-blue-700"
                      >
                        <span className="block font-semibold break-words">
                          {book.title}
                        </span>
                        <span className="text-neutral-600">
                          {book.published ? "Public" : "Private"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-neutral-600">
                  Your published collections will appear here.
                </p>
              )}
              {canPublish && selected && (
                <Link
                  href="/creator"
                  className="mt-5 inline-block text-sm font-medium text-blue-700 underline"
                >
                  Create another lookbook
                </Link>
              )}
            </section>
            {(canPublish || selected) && (
              <LookbookEditor
                key={selected?.id ?? "new"}
                book={selected}
                canPublish={canPublish}
                looks={posts.map((post) => ({
                  id: post.id,
                  title: post.published_snapshot.title,
                }))}
              />
            )}
          </div>
        )}
        {canPublish && (
          <section className="mt-12">
            <h2 className="text-3xl font-semibold tracking-[-0.055em]">
              Outfit insights
            </h2>
            <p className="mt-1.5 mb-5 max-w-prose text-sm text-neutral-600">
              Current saves and published remixes of your looks by other people.
              Only you can see these totals.
            </p>
            {posts.length > 0 ? (
              <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
                <caption className="sr-only">
                  Engagement by published look
                </caption>
                <thead>
                  <tr className="text-neutral-600">
                    <th className="w-3/5 border-b border-black/15 py-3 text-left font-medium">
                      Look
                    </th>
                    <th className="border-b border-black/15 text-right font-medium">
                      Saves
                    </th>
                    <th className="border-b border-black/15 text-right font-medium">
                      Remixes
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {posts.map((post) => (
                    <tr key={post.id}>
                      <th
                        scope="row"
                        className="border-b border-black/10 py-2.5 text-left"
                      >
                        <Link
                          href={"/p/" + post.id}
                          className="flex items-center gap-3 hover:text-blue-700"
                        >
                          <Image
                            unoptimized
                            src={"/api/media/" + post.thumbnail_id}
                            alt=""
                            width={48}
                            height={48}
                            className="size-10 shrink-0 rounded-lg bg-white object-contain sm:size-12"
                          />
                          <span className="break-words">
                            {post.published_snapshot.title}
                          </span>
                        </Link>
                      </th>
                      <td className="border-b border-black/10 text-right tabular-nums">
                        {countsByPost.get(post.id)?.saves ?? 0}
                      </td>
                      <td className="border-b border-black/10 text-right tabular-nums">
                        {countsByPost.get(post.id)?.remixes ?? 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-sm text-neutral-600">
                Insights appear when you publish your first look.
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  )
}
