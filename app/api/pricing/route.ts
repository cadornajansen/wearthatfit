import { getRegionalPricing } from "@/lib/pricing"

export function GET(request: Request): Response {
  return Response.json(
    getRegionalPricing(request.headers.get("x-vercel-ip-country")),
    {
      headers: { "Cache-Control": "private, no-store" },
    }
  )
}
