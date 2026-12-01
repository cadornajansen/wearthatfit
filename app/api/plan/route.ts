import { authenticated } from "@/lib/backend/http"
import { studioPlan } from "@/lib/backend/plans"
export async function GET(request: Request): Promise<Response> {
  return authenticated(request, async (user) =>
    Response.json(await studioPlan(user.id), {
      headers: {
        "Cache-Control": "private, no-store",
        "x-pricing-country": request.headers.get("x-vercel-ip-country") ?? "PH",
      },
    })
  )
}
