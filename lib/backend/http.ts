import { viewer } from "./auth"
import { NextResponse } from "next/server"
import type { User } from "@supabase/supabase-js"
export class InputError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message)
  }
}
export async function authenticated(
  request: Request,
  run: (user: User) => Promise<Response>
): Promise<Response> {
  try {
    const origin = request.headers.get("origin")
    if (
      request.method !== "GET" &&
      origin &&
      origin !== new URL(request.url).origin
    )
      throw new InputError("Unexpected origin", 403)
    const user = await viewer()
    if (!user) throw new InputError("Please sign in with Google", 401)
    return await run(user)
  } catch (error) {
    if (error instanceof InputError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      )
    console.error(
      "Studio request failed",
      error instanceof Error ? error.message : "storage or database error"
    )
    return NextResponse.json(
      { error: "The request could not be completed. Refresh and try again." },
      { status: 500 }
    )
  }
}
export async function jsonBody(
  request: Request
): Promise<Record<string, unknown>> {
  const value: unknown = await request.json().catch(() => null)
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new InputError("Invalid request")
  return value as Record<string, unknown>
}
export function field(value: unknown, max: number, required = true): string {
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  )
    throw new InputError("Check the text fields")
  return value.trim()
}
