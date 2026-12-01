import { viewer } from "@/lib/backend/auth"

export async function GET(): Promise<Response> {
  return Response.json(
    { signedIn: Boolean(await viewer()) },
    { headers: { "Cache-Control": "private, no-store" } }
  )
}
