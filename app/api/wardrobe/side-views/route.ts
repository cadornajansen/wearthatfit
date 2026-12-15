import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { checked, database, uuid } from "@/lib/backend/store"
import { wardrobeUpgradeAvailable } from "@/lib/backend/wardrobe-upgrade"

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    if (!wardrobeUpgradeAvailable(user.id))
      throw new InputError("Side views are unavailable right now.", 503)
    const { action, owner, job } = await jsonBody(request)
    // The account in a different tab may have changed since the dialog opened.
    if (owner !== user.id)
      throw new InputError("Your account changed. Refresh your wardrobe.", 403)
    const db = database()
    if (action === "retry") {
      if (!uuid(job)) throw new InputError("Choose a failed side view.")
      const accepted = checked(
        await db.rpc("retry_side_preview", { p_owner: user.id, p_job: job })
      )
      if (accepted !== true)
        throw new InputError(
          "This side view can’t be retried. Refresh the queue.",
          409
        )
      return Response.json({ ok: true })
    }
    const now = new Date().toISOString()
    if (action === "announce") {
      // Only one tab wins. Seeing the announcement never starts generation.
      const { data, error } = await db
        .from("profiles")
        .update({ side_views_seen_at: now })
        .eq("id", user.id)
        .is("side_views_seen_at", null)
        .select("id")
        .maybeSingle()
      if (error) throw error
      return Response.json({ show: Boolean(data) })
    }
    if (action !== "enable" && action !== "disable")
      throw new InputError("Choose a side view setting.")
    checked(
      await db
        .from("profiles")
        .update({
          side_views_enabled: action === "enable",
          side_views_seen_at: now,
        })
        .eq("id", user.id)
        .select("id")
        .single()
    )
    return Response.json({ ok: true })
  })
}
