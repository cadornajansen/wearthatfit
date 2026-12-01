import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { hasUploadAgreement } from "@/lib/backend/auth"
import { checked, database, uuid } from "@/lib/backend/store"

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    if (!hasUploadAgreement(user))
      throw new InputError("Accept the upload terms first.", 403)
    const { requestKey } = await jsonBody(request)
    if (!uuid(requestKey)) throw new InputError("Invalid photo submission")
    const db = database()
    const state = checked(
      await db.rpc("reserve_scan", { p_owner: user.id, p_key: requestKey })
    )
    if (state === "exhausted")
      throw new InputError(
        "Your scan allowance is fully used or reserved.",
        429
      )
    if (state === "submitted") {
      const job = checked(
        await db
          .from("ai_jobs")
          .select("id")
          .eq("owner_id", user.id)
          .eq("request_key", requestKey)
          .single()
      )
      return Response.json({ jobId: job.id })
    }
    return Response.json({ waiting: state === "wait" })
  })
}
export async function DELETE(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const { requestKey } = await jsonBody(request)
    if (!uuid(requestKey)) throw new InputError("Invalid photo submission")
    const { error } = await database()
      .from("scan_uploads")
      .delete()
      .eq("owner_id", user.id)
      .eq("request_key", requestKey)
    if (error) throw error
    return new Response(null, { status: 204 })
  })
}
