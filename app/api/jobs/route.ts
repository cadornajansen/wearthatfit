import { authenticated, InputError, jsonBody } from "@/lib/backend/http"
import { checked, database, uuid } from "@/lib/backend/store"
import { workspaceProfile } from "@/lib/backend/studio"
import { hasUploadAgreement } from "@/lib/backend/auth"
import { after } from "next/server"
import { processNextJob } from "@/lib/backend/process-job"
export const maxDuration = 300
export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const { kind, inputId, requestKey } = await jsonBody(request)
    if (
      !uuid(inputId) ||
      !uuid(requestKey) ||
      (kind !== "extract" && kind !== "outfit_image")
    )
      throw new InputError("Invalid job")
    if (kind === "extract" && !hasUploadAgreement(user))
      throw new InputError(
        "Open Add item and agree to the upload terms first.",
        403
      )
    const limit = Number(process.env.AI_DAILY_USER_LIMIT)
    const budget = Number(process.env.AI_DAILY_BUDGET_CENTS)
    const cost = Number(
      process.env[
        kind === "extract" ? "AI_EXTRACT_MAX_CENTS" : "AI_OUTFIT_MAX_CENTS"
      ]
    )
    if (![limit, budget, cost].every((n) => Number.isSafeInteger(n) && n > 0))
      throw new InputError("AI processing has not been enabled", 503)
    await workspaceProfile(user)
    const result = await database().rpc("enqueue_studio_job", {
      p_owner: user.id,
      p_key: requestKey,
      p_kind: kind,
      p_input: inputId,
      p_daily: limit,
      p_budget: budget,
      p_cost: cost,
    })
    if (result.error?.message === "Scan wait")
      throw new InputError("Waiting for an upload slot.", 409)
    if (result.error?.message === "Scan exhausted")
      throw new InputError(
        "Your scan allowance is fully used or reserved.",
        429
      )
    if (result.error?.message === "Service budget reached")
      throw new InputError("Scanning is temporarily at capacity.", 503)
    if (result.error?.message.includes("limit reached"))
      throw new InputError("Today's generation allowance has been reached", 429)
    const id: string = checked(result)
    if (process.env.VERCEL)
      after(async () => {
        await processNextJob(id)
      })
    return Response.json({ id }, { status: 202 })
  })
}
