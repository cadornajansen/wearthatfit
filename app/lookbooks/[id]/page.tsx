import Link from "next/link"
import type { ReactElement } from "react"
import { notFound } from "next/navigation"
import { PostGrid } from "@/components/community-feed"
import { publicLookbook } from "@/lib/backend/lookbooks"
import { uuid } from "@/lib/backend/store"

export default async function LookbookPage({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<ReactElement> {
  const { id } = await params
  if (!uuid(id)) notFound()
  const book = await publicLookbook(id)
  if (!book) notFound()
  const posts = book.lookbook_posts
    .sort((a, b) => a.position - b.position)
    .map((item) => item.post)
  return (
    <main className="min-h-dvh bg-[#f4f4f2] px-5 py-10 text-[#171917] sm:px-10 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <Link
          href={"/u/" + book.profiles.handle}
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          @{book.profiles.handle}
        </Link>
        <header className="mt-5 mb-8 border-b border-black/10 pb-7">
          <p className="mb-2 text-sm text-neutral-600">
            Lookbook by {book.profiles.display_name}
          </p>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-[-0.065em] break-words sm:text-7xl">
            {book.title}
          </h1>
        </header>
        <PostGrid posts={posts} />
      </div>
    </main>
  )
}
