import { CreatorProfileEditor } from "@/components/creator-profile-editor"
import { MemberBadge } from "@/components/member-badge"
import { memberLevel } from "@/lib/member-card"
import { viewer } from "@/lib/backend/auth"
import { studioPlan } from "@/lib/backend/plans"
import { WorkspaceHeader } from "@/components/workspace-header"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { PostGrid } from "@/components/community-feed"
import { database, checked } from "@/lib/backend/store"
import { postFields, workspaceProfile } from "@/lib/backend/studio"
import type { PublicPost } from "@/lib/backend/types"
export default async function Profile({
  params,
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>
  params: Promise<{ handle: string }>
}) {
  const { handle } = await params
  const db = database()
  const user = await db
    .from("profiles")
    .select("id,handle,display_name,bio,avatar_id")
    .eq("handle", handle)
    .maybeSingle()
  if (user.error) throw user.error
  if (!user.data) notFound()
  const profile = user.data
  const level = memberLevel(await studioPlan(profile.id))
  const books = checked(
    await db
      .from("lookbooks")
      .select("id,title")
      .eq("owner_id", profile.id)
      .eq("published", true)
      .order("updated_at", { ascending: false })
  )
  const posts = checked(
    await db
      .from("posts")
      .select(postFields)
      .eq("author_id", profile.id)
      .is("withdrawn_at", null)
      .order("published_at", { ascending: false })
  ) as unknown as PublicPost[]
  const signedIn = await viewer()
  const account = signedIn ? await workspaceProfile(signedIn) : null
  const owner = signedIn?.id === profile.id
  const edit = (await searchParams).edit === "profile"
  return (
    <div className="min-h-dvh bg-[#f6f6f4] text-[#262825]">
      {account && <WorkspaceHeader profile={account} />}
      <main className="mx-auto max-w-5xl px-5 py-10 sm:px-10 sm:py-16">
        {!owner && (
          <Link
            href="/discover"
            className="mb-10 inline-block text-sm text-neutral-600"
          >
            ← Discover
          </Link>
        )}
        <section className="border-b border-black/10 pb-8">
          <div className="flex flex-wrap items-center gap-5 sm:gap-7">
            <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#dde4dc] text-3xl font-medium sm:size-28">
              {profile.avatar_id ? (
                <Image
                  unoptimized
                  src={"/api/media/" + profile.avatar_id}
                  alt=""
                  width={112}
                  height={112}
                  className="size-full object-cover"
                />
              ) : (
                profile.display_name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-[-0.055em] sm:gap-3 sm:text-5xl">
                <span className="min-w-0 break-words">
                  {profile.display_name || handle}
                </span>
                {level && <MemberBadge level={level} className="size-6 sm:size-8" />}
              </h1>
              <p className="mt-1 text-sm break-all text-neutral-600">
                @{handle}
              </p>
            </div>
          </div>
          {profile.bio && (
            <p className="mt-5 max-w-prose break-words whitespace-pre-line text-neutral-700">
              {profile.bio}
            </p>
          )}
          {owner && (
            <Link
              href="/creator"
              className="mt-4 inline-block text-sm font-medium text-blue-700 underline"
            >
              Creator tools
            </Link>
          )}
          {owner && (
            <CreatorProfileEditor
              key={handle + String(edit)}
              initiallyOpen={edit}
              profile={{
                handle,
                display_name: profile.display_name,
                bio: profile.bio,
              }}
            />
          )}
        </section>
        {books.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 text-xl font-semibold tracking-tight">
              Lookbooks
            </h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {books.map((book) => (
                <li key={book.id}>
                  <Link
                    href={"/lookbooks/" + book.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-black/10 bg-white px-4 py-3 text-sm font-semibold hover:text-blue-700"
                  >
                    <span className="break-words">{book.title}</span>
                    <span aria-hidden="true">↗</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="mt-8">
          <h2 className="mb-5 text-xl font-semibold tracking-tight">
            Published looks
          </h2>
          <PostGrid posts={posts} />
        </section>
      </main>
    </div>
  )
}
