import { viewer } from "@/lib/backend/auth"

export async function GET(): Promise<Response> {
  const user = await viewer()
  return Response.json(
    { signedIn: Boolean(user), userId: user?.id ?? null },
    { headers: { "Cache-Control": "private, no-store" } }
  )
}
