import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { database, uuid } from "@/lib/backend/store"

export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const { visit, expectedTier } = await jsonBody(request)
    if (!uuid(visit)) throw new InputError("Invalid visit.")
    if (expectedTier != null && expectedTier !== "pro" && expectedTier !== "influencer")
      throw new InputError("Invalid tier.")
    const { data: tier, error } = await database().rpc("claim_member_welcome", {
      p_owner: user.id,
      p_visit: visit,
      p_expected_tier: expectedTier ?? null,
    })
    if (error) throw error
    return Response.json(
      { tier },
      { headers: { "Cache-Control": "private, no-store" } }
    )
  })
}
