import Link from "next/link"
import type { Metadata } from "next"
export const metadata: Metadata = { title: "Sign-in help — wearthat", robots: { index: false } }
import { configured } from "@/lib/backend/auth"
export default function SignInProblem() {
  return <main className="mx-auto max-w-md space-y-5 px-6 py-24"><h1 className="text-3xl font-semibold">Studio sign-in is unavailable</h1><p>{configured() ? "Google sign-in did not finish. You can try again." : "Google sign-in has not been configured for this installation."}</p><Link className="underline" href={configured()?"/auth/google":"/"}>{configured()?"Try Google again":"Back to the landing page"}</Link></main>
}
