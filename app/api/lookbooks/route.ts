import { authenticated, field, InputError, jsonBody } from "@/lib/backend/http"
import { database, uuid } from "@/lib/backend/store"

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const body = await jsonBody(request)
    if (!uuid(body.id)) throw new InputError("Invalid lookbook")
    const db = database()
    if (body.action === "unpublish") {
      const result = await db
        .from("lookbooks")
        .update({ published: false, updated_at: new Date().toISOString() })
        .eq("id", body.id)
        .eq("owner_id", user.id)
        .select("id")
        .maybeSingle()
      if (result.error) throw result.error
      if (!result.data) throw new InputError("Lookbook unavailable", 404)
    } else if (body.action === "publish") {
      const title = field(body.title, 80)
      if (
        !Array.isArray(body.posts) ||
        body.posts.length < 1 ||
        body.posts.length > 100 ||
        !body.posts.every(uuid)
      )
        throw new InputError("Choose 1 to 100 published looks")
      const result = await db.rpc("publish_lookbook", {
        p_book: body.id,
        p_owner: user.id,
        p_title: title,
        p_posts: body.posts,
      })
      if (result.error?.code === "42501")
        throw new InputError(result.error.message, 403)
      if (result.error?.code === "22023")
        throw new InputError(result.error.message)
      if (result.error) throw result.error
    } else {
      throw new InputError("Unknown lookbook action")
    }
    return Response.json({ id: body.id })
  })
}
