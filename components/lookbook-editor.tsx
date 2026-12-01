"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent, type ReactElement } from "react"
import type { Lookbook } from "@/lib/backend/lookbooks"

type LookOption = { id: string; title: string }

export function LookbookEditor({
  book,
  looks,
  canPublish,
}: {
  book: Lookbook | null
  looks: LookOption[]
  canPublish: boolean
}): ReactElement {
  const router = useRouter()
  const [id] = useState(() => book?.id ?? crypto.randomUUID())
  const [title, setTitle] = useState(book?.title ?? "")
  const [selected, setSelected] = useState(
    () =>
      book?.postIds.filter((post) => looks.some((look) => look.id === post)) ??
      []
  )
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const titles = new Map(looks.map((look) => [look.id, look.title]))

  async function save(action: "publish" | "unpublish"): Promise<void> {
    setBusy(true)
    setMessage("")
    try {
      const response = await fetch("/api/lookbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id, title, posts: selected }),
      })
      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.error ?? "Could not save your lookbook.")
      }
      setMessage(
        action === "publish"
          ? "Your lookbook is published."
          : "Your lookbook is now private."
      )
      router.replace("/creator?book=" + id, { scroll: false })
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Try saving again.")
    } finally {
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void save("publish")
  }

  function move(index: number, offset: number): void {
    const ordered = [...selected]
    const [current] = ordered.splice(index, 1)
    ordered.splice(index + offset, 0, current)
    setSelected(ordered)
  }

  async function copy(): Promise<void> {
    const share = new URL("/lookbooks/" + id, window.location.origin).href
    try {
      await navigator.clipboard.writeText(share)
      setMessage("Lookbook link copied.")
    } catch {
      setMessage(share)
    }
  }

  return (
    <section className="rounded-3xl bg-white p-5 sm:p-7">
      <h2 className="mb-5 text-2xl font-semibold tracking-[-0.05em]">
        {book?.title ?? "Create a lookbook"}
      </h2>
      {canPublish && (
        <form onSubmit={submit} className="grid gap-5">
          <label className="grid gap-1.5 text-sm font-medium">
            Lookbook title
            <input
              required
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-black/20 px-3 py-2.5"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Add a published look
            <select
              value=""
              onChange={(e) => setSelected([...selected, e.target.value])}
              disabled={selected.length >= Math.min(looks.length, 100)}
              className="w-full rounded-lg border border-black/20 px-3 py-2.5"
            >
              <option value="">Choose a look</option>
              {looks
                .filter((look) => !selected.includes(look.id))
                .map((look) => (
                  <option key={look.id} value={look.id}>
                    {look.title}
                  </option>
                ))}
            </select>
          </label>
          {!looks.length && (
            <p className="text-sm text-neutral-600">
              <Link className="text-blue-700 underline" href="/wardrobe">
                Publish an outfit from your wardrobe
              </Link>{" "}
              to add your first look.
            </p>
          )}
          {selected.length > 0 && (
            <ol className="divide-y divide-black/10 border-y border-black/10">
              {selected.map((post, index) => (
                <li
                  key={post}
                  className="flex flex-wrap items-center gap-2 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {index + 1}. {titles.get(post)}
                  </span>
                  <button
                    type="button"
                    aria-label={"Move " + titles.get(post) + " up"}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    className="size-8 rounded border border-black/15 disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={"Move " + titles.get(post) + " down"}
                    disabled={index === selected.length - 1}
                    onClick={() => move(index, 1)}
                    className="size-8 rounded border border-black/15 disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={"Remove " + titles.get(post)}
                    onClick={() =>
                      setSelected(selected.filter((id) => id !== post))
                    }
                    className="px-1.5 py-2 underline"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ol>
          )}
          <button
            disabled={busy || !selected.length || !title.trim()}
            className="justify-self-start rounded-full bg-[#234ef6] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy
              ? "Saving…"
              : book?.published
                ? "Save changes"
                : "Publish lookbook"}
          </button>
        </form>
      )}
      {book?.published && (
        <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-black/10 pt-4 text-sm">
          <Link
            href={"/lookbooks/" + book.id}
            className="font-medium text-blue-700 underline"
          >
            View lookbook
          </Link>
          <button type="button" onClick={copy} className="underline">
            Copy link
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void save("unpublish")}
            className="ml-auto text-neutral-600 underline"
          >
            Unpublish
          </button>
        </div>
      )}
      <p role="status" className="mt-2 text-sm break-all text-neutral-700">
        {message}
      </p>
    </section>
  )
}
