import { authenticated, InputError } from "@/lib/backend/http"
import { database, uuid } from "@/lib/backend/store"
import { after } from "next/server"
import { processNextJob } from "@/lib/backend/process-job"
export const maxDuration = 300
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  return authenticated(request, async (user) => {
    const { id } = await params
    if (!uuid(id)) throw new InputError("Unknown job", 404)
    const { data, error } = await database()
      .from("ai_jobs")
      .select(
        "id,kind,source_id,outfit_id,status,scan_stage,results,error,reviewed_at"
      )
      .eq("owner_id", user.id)
      .in("kind", ["extract", "outfit_image"])
      .eq("id", id)
      .maybeSingle()
    if (error) throw error
    if (!data) throw new InputError("Unknown job", 404)
    if (data.status === "queued" && process.env.VERCEL)
      after(async () => {
        await processNextJob(id)
      })
    return Response.json(data, { headers: { "Cache-Control": "no-store" } })
  })
}
