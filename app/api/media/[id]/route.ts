import { viewer, configured } from "@/lib/backend/auth"
import { database, uuid, checked } from "@/lib/backend/store"
import {
  garmentThumbnail,
  thumbnailVersion,
} from "@/lib/backend/garment-thumbnail"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params
  const missing = () =>
    new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    })
  if (!uuid(id) || !configured()) return missing()
  const size = new URL(request.url).searchParams.get("size")
  if (size !== null && size !== "thumb") return missing()
  const db = database()
  const { data } = await db
    .from("assets")
    .select("owner_id,object_path,kind")
    .eq("id", id)
    .maybeSingle()
  if (!data) return missing()
  const garment = data.kind === "garment" || data.kind === "candidate"
  if (size === "thumb" && !garment) return missing()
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
  const headers = new Headers({
    "Content-Type": "image/webp",
    "Cache-Control": garment ? "private, no-cache" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
    Vary: "Cookie",
  })
  if (garment) {
    // storeImage writes immutable content-addressed objects. Use the asset ID
    // for older object names. Always authorize before honoring a validator.
    const hash = data.object_path.match(/([a-f0-9]{64})\.webp$/)?.[1] ?? id
    const tag =
      '"' + hash + (size === "thumb" ? "-" + thumbnailVersion : "") + '"'
    headers.set("ETag", size === "thumb" ? "W/" + tag : tag)
    const matches = request.headers
      .get("if-none-match")
      ?.split(",")
      .some((value) => {
        const candidate = value.trim()
        return candidate === "*" || candidate.replace(/^W\//, "") === tag
      })
    if (matches) return new Response(null, { status: 304, headers })
  }
  const bucket = db.storage.from("studio")
  try {
    const image =
      size === "thumb"
        ? await garmentThumbnail(bucket, data.object_path)
        : checked(await bucket.download(data.object_path))
    return new Response(image, { headers })
  } catch {
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    })
  }
}
