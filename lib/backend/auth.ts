import { cookies } from "next/headers"
import { createServerClient } from "@supabase/ssr"
import type { User } from "@supabase/supabase-js"
import { redirect } from "next/navigation"

export function configured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  )
}

export function hasUploadAgreement(user: User): boolean {
  return typeof user.app_metadata.upload_terms_accepted_at === "string"
}

export async function sessionClient() {
  const jar = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (changes) => {
          try {
            for (const { name, value, options } of changes)
              jar.set(name, value, options)
          } catch {
            /* Server Components cannot write cookies. Proxy refreshes them. */
          }
        },
      },
    }
  )
}

export async function viewer(): Promise<User | null> {
  if (!configured()) return null
  const { data } = await (await sessionClient()).auth.getUser()
  return data.user?.app_metadata.provider === "google" ? data.user : null
}

export function returnPath(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\/(studio(?:[/?]|$)|wardrobe(?:\/planner)?(?:\?|$)|(?:discover|planner|creator|pricing)(?:\?|$)|p\/[a-f0-9-]+$)/.test(value) ||
    /[\\\r\n]/.test(value)
  )
    return "/studio"
  return value
}

export async function requireViewer(path = "/studio"): Promise<User> {
  const user = await viewer()
  if (!user)
    redirect("/auth/google?next=" + encodeURIComponent(returnPath(path)))
  return user
}
