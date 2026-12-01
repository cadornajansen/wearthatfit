import { createClient, type SupabaseClient } from "@supabase/supabase-js"

export function database(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!url || !secret) throw new Error("Supabase is not configured")
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function checked<T>(result: {
  data: T
  error: { message: string } | null
}): NonNullable<T> {
  if (result.error) throw new Error(result.error.message)
  if (result.data == null) throw new Error("Record is unavailable")
  return result.data
}

export function uuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
  )
}
