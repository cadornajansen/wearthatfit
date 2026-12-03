import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (
    request.nextUrl.pathname === "/studio" &&
    request.nextUrl.searchParams.has("customer_session_token")
  ) {
    const clean = request.nextUrl.clone()
    clean.searchParams.delete("customer_session_token")
    clean.searchParams.set("checkout", "returned")
    return NextResponse.redirect(clean, {
      status: 303,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    })
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  let response = NextResponse.next({ request })
  if (!url || !key) return response
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes) {
        for (const { name, value } of changes) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of changes)
          response.cookies.set(name, value, options)
        response.headers.set("Cache-Control", "private, no-store")
      },
    },
  })
  await client.auth.getClaims()
  return response
}
export const config = {
  matcher: [
    "/studio/:path*",
    "/wardrobe/:path*",
    "/planner",
    "/creator/:path*",
    "/pricing",
    "/checkout",
    "/api/:path*",
    "/p/:path*",
    "/discover",
    "/u/:path*",
  ],
}
