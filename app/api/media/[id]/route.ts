import { viewer, configured } from "@/lib/backend/auth"
import { database, uuid, checked } from "@/lib/backend/store"
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    })
  if (!uuid(id) || !configured()) return missing()
  const db = database()
  const { data } = await db
    .from("assets")
    .select("owner_id,object_path,kind")
    .eq("id", id)
    .maybeSingle()
  if (!data) return missing()
  let available = false
  if (data.kind === "cover" || data.kind === "thumbnail") {
    const column = data.kind === "cover" ? "cover_asset_id" : "thumbnail_id"
    const live = await db
      .from("posts")
      .select("id")
      .eq(column, id)
      .is("withdrawn_at", null)
      .limit(1)
    available = Boolean(live.data?.length)
  }
  if (data.kind === "avatar") {
    available = Boolean(
      (await db.from("profiles").select("id").eq("avatar_id", id).limit(1)).data
        ?.length
    )
  }
  if (!available && (await viewer())?.id !== data.owner_id) return missing()
  const image = checked(
    await db.storage.from("studio").download(data.object_path)
  )
  return new Response(image, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
