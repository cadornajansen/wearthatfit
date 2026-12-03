import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { database, uuid } from "@/lib/backend/store"

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const {
      action = "reserve",
      visit,
      tier,
      expectedTier,
    } = await jsonBody(request)
    if (!uuid(visit)) throw new InputError("Invalid visit.")
    const headers = { "Cache-Control": "private, no-store" }
    if (action === "presented") {
      if (tier !== "pro" && tier !== "influencer")
        throw new InputError("Invalid tier.")
      const { data, error } = await database().rpc(
        "acknowledge_member_welcome",
        {
          p_owner: user.id,
          p_visit: visit,
          p_tier: tier,
        }
      )
      if (error) throw error
      return Response.json({ acknowledged: data }, { headers })
    }
    if (action !== "reserve") throw new InputError("Invalid action.")
    if (
      expectedTier != null &&
      expectedTier !== "pro" &&
      expectedTier !== "influencer"
    )
      throw new InputError("Invalid tier.")
    const { data, error } = await database().rpc("reserve_member_welcome", {
      p_owner: user.id,
      p_visit: visit,
      p_expected_tier: expectedTier ?? null,
    })
    if (error) throw error
    return Response.json(data, { headers })
  })
}
