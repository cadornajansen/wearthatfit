import { configured, returnPath, sessionClient } from "@/lib/backend/auth"
import { NextResponse } from "next/server"

export async function GET(request: Request): Promise<Response> {
  const current = new URL(request.url)
  if (!configured())
    return NextResponse.redirect(new URL("/auth/problem", current))
  const callback = new URL("/auth/callback", current)
  callback.searchParams.set(
    "next",
    returnPath(current.searchParams.get("next"))
  )
  const { data, error } = await (
    await sessionClient()
  ).auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callback.href },
  })
  return NextResponse.redirect(
    !error && data.url ? data.url : new URL("/auth/problem", current)
  )
}
