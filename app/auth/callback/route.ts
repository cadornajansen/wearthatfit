import { configured, returnPath, sessionClient } from "@/lib/backend/auth"
import { NextResponse } from "next/server"
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const code = url.searchParams.get("code")
  if (configured() && code) {
    const { error } = await (
      await sessionClient()
    ).auth.exchangeCodeForSession(code)
    if (!error)
      return NextResponse.redirect(
        new URL(returnPath(url.searchParams.get("next")), url)
      )
  }
  return NextResponse.redirect(new URL("/auth/problem", url))
}
