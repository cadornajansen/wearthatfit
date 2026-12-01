import { sessionClient } from "@/lib/backend/auth"
import { NextResponse } from "next/server"
export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403 })
  const { error } = await (
    await sessionClient()
  ).auth.signOut({ scope: "local" })
  if (error)
    return new Response("Sign-out failed. Please try again.", { status: 503 })
  return NextResponse.redirect(new URL("/", request.url), 303)
}
