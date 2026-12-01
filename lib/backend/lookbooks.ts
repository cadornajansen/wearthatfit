import { sessionClient } from "./auth"
import { checked, database } from "./store"
import { postFields } from "./studio"
import type { PublicPost } from "./types"

export type Lookbook = {
  id: string
  title: string
  published: boolean
  postIds: string[]
}
export type PostInsight = { post_id: string; saves: number; remixes: number }
type LookbookRow = {
  id: string
  title: string
  published: boolean
  lookbook_posts: { post_id: string; position: number }[]
}

export async function ownerLookbooks(owner: string): Promise<Lookbook[]> {
  const rows = checked(
    await database()
      .from("lookbooks")
      .select("id,title,published,lookbook_posts(post_id,position)")
      .eq("owner_id", owner)
      .order("updated_at", { ascending: false })
  ) as LookbookRow[]
  return rows.map(({ lookbook_posts, ...book }) => ({
    ...book,
    postIds: lookbook_posts
      .sort((a, b) => a.position - b.position)
      .map((item) => item.post_id),
  }))
}

type PublicLookbook = {
  title: string
  profiles: { handle: string; display_name: string }
  lookbook_posts: { position: number; post: PublicPost }[]
}

export async function publicLookbook(
  id: string
): Promise<PublicLookbook | null> {
  // Use public read policies so unpublishing a look or lookbook also updates every share link.
  const client = await sessionClient()
  const { data, error } = await client
    .from("lookbooks")
    .select(
      `title,profiles(handle,display_name),lookbook_posts(position,post:posts!inner(${postFields}))`
    )
    .eq("id", id)
    .eq("published", true)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data as unknown as PublicLookbook | null
}
