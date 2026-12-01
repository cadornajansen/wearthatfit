"use client"
import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { message, studioAction } from "@/lib/studio-client"
export function PostActions({
  post,
  owner,
  signedIn,
  bookmarked,
}: {
  post: string
  owner: boolean
  signedIn: boolean
  bookmarked: boolean
}) {
  const router = useRouter(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)
  async function change(action: "bookmark" | "withdraw") {
    setBusy(true)
    try {
      await studioAction(action, { post, saved: !bookmarked })
      if (action === "withdraw") router.push("/discover")
      router.refresh()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <Link
        className="rounded-full bg-black px-4 py-2 text-white"
        href={"/studio?remix=" + post}
      >
        Remix this fit
      </Link>
      {signedIn ? (
        <button disabled={busy} onClick={() => change("bookmark")}>
          {bookmarked ? "Remove bookmark" : "Bookmark"}
        </button>
      ) : (
        <Link href={"/auth/google?next=/p/" + post}>Sign in to bookmark</Link>
      )}
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(location.href)
            setError("Share link copied.")
          } catch {
            setError(location.href)
          }
        }}
      >
        Copy share link
      </button>
      {owner && (
        <button disabled={busy} onClick={() => change("withdraw")}>
          Unpublish
        </button>
      )}
      <p role="status">{error}</p>
    </div>
  )
}
