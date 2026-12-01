import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ProfileSetupDialog } from "@/components/profile-setup-dialog"
import { livePost, workspaceProfile } from "@/lib/backend/studio"
import { viewer } from "@/lib/backend/auth"
import { database, uuid } from "@/lib/backend/store"
import { PostActions } from "@/components/post-actions"
export default async function Post({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!uuid(id)) notFound()
  const post = await livePost(id)
  if (!post) notFound()
  const user = await viewer(),
    shot = post.published_snapshot
  const account = user ? await workspaceProfile(user) : null
  const bookmark =
    user &&
    (
      await database()
        .from("bookmarks")
        .select("post_id")
        .eq("owner_id", user.id)
        .eq("post_id", id)
        .maybeSingle()
    ).data
  const parent = post.parent_post_id && (await livePost(post.parent_post_id))
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 py-10">
      {account?.setup && (
        <ProfileSetupDialog
          profile={account.setup}
          currentHandle={account.handle}
        />
      )}
      <Link href="/discover">← Discover</Link>
      <Image
        unoptimized
        priority
        src={"/api/media/" + post.cover_asset_id}
        alt={shot.title}
        width={1000}
        height={720}
        className="max-h-[55dvh] w-full rounded-xl object-contain"
      />
      <h1 className="text-4xl font-medium">{shot.title}</h1>
      <Link className="underline" href={"/u/" + post.profiles.handle}>
        @{post.profiles.handle}
      </Link>
      <p>{post.caption}</p>
      <p>{shot.pieces.map((p) => p.name).join(" + ")}</p>
      {shot.palette && <p>Palette · {shot.palette}</p>}
      {shot.silhouette && <p>Silhouette · {shot.silhouette}</p>}
      <p>{shot.stylingNotes}</p>
      {parent && (
        <Link className="underline" href={"/p/" + parent.id}>
          Remixed from @{parent.profiles.handle}’s{" "}
          {parent.published_snapshot.title}
        </Link>
      )}
      <PostActions
        post={id}
        signedIn={!!user}
        owner={user?.id === post.author_id}
        bookmarked={!!bookmark}
      />
    </main>
  )
}
