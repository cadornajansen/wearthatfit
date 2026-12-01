import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { database, uuid } from "@/lib/backend/store"

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const { visit } = await jsonBody(request)
    if (!uuid(visit)) throw new InputError("Invalid visit.")
    const { data, error } = await database().rpc("claim_founder_welcome", {
      p_owner: user.id,
      p_visit: visit,
    })
    if (error) throw error
    return Response.json(
      { expiresAt: data },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  })
}
