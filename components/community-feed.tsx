import Image from "next/image"
import Link from "next/link"
import type { PublicPost } from "@/lib/backend/types"
export function PostGrid({ posts }: { posts: PublicPost[] }) {
  if (!posts.length)
    return <p className="py-8 text-neutral-600">No published looks here yet.</p>
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
      {posts.map((post) => (
        <article key={post.id}>
          <Link href={"/p/" + post.id}>
            <Image
              unoptimized
              width={320}
              height={230}
              src={"/api/media/" + post.thumbnail_id}
              alt={post.published_snapshot.title}
              className="aspect-[4/3] w-full rounded-xl bg-neutral-100 object-contain"
            />
            <h2 className="mt-2 font-semibold">
              {post.published_snapshot.title}
            </h2>
          </Link>
          <Link
            href={"/u/" + post.profiles.handle}
            className="text-sm underline"
          >
            @{post.profiles.handle}
          </Link>
        </article>
      ))}
    </div>
  )
}
