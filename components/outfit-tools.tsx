"use client"
import { useStudioServices } from "@/components/studio-services"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useRef, type FormEvent } from "react"
import { message, readResponse } from "@/lib/studio-client"
import type { SavedOutfit, StudioJob } from "@/lib/backend/types"
const panel =
  "grid min-w-0 gap-2.5 text-xs [&_label]:grid [&_label]:gap-1.5 [&_input]:rounded-lg [&_input]:border [&_input]:p-2 [&_select]:max-w-full [&_select]:rounded-lg [&_select]:border [&_select]:p-2 [&_button]:w-fit [&_button]:rounded-full [&_button]:bg-neutral-100 [&_button]:px-3 [&_button]:py-2"
type Preview = { cover: string; thumb: string; signature: string }
export function OutfitTools({
  fit,
  jobs,
}: {
  fit: SavedOutfit
  jobs: StudioJob[]
}) {
  const { studioAction, request, mediaUrl } = useStudioServices()
  const router = useRouter(),
    [preview, setPreview] = useState<Preview | null>(null),
    [generated, setGenerated] = useState(""),
    [mood, setMood] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [post, setPost] = useState("")
  const publishKey = useRef(""),
    generationKey = useRef("")
  async function getCover() {
    setBusy(true)
    try {
      setPreview(
        await studioAction<Preview>("preview", { outfit: fit.id, generated })
      )
      publishKey.current = crypto.randomUUID()
      setPost("")
      setStatus("")
    } catch (e) {
      setStatus(message(e))
    } finally {
      setBusy(false)
    }
  }
  async function generate() {
    setBusy(true)
    try {
      generationKey.current ||= crypto.randomUUID()
      await readResponse(
        await request("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "outfit_image",
            inputId: fit.id,
            requestKey: generationKey.current,
          }),
        })
      )
      generationKey.current = ""
      setStatus("Flat lay queued.")
      router.refresh()
    } catch (e) {
      setStatus(message(e))
    } finally {
      setBusy(false)
    }
  }
  async function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!preview) return
    const f = new FormData(e.currentTarget)
    setBusy(true)
    try {
      const { id } = await studioAction<{ id: string }>("publish", {
        outfit: fit.id,
        ...preview,
        requestKey: publishKey.current,
        caption: f.get("caption"),
        mood: mood
          ? {
              title: f.get("title"),
              palette: f.get("palette"),
              silhouette: f.get("silhouette"),
              stylingNotes: f.get("notes"),
            }
          : null,
      })
      setPost(id)
      setStatus("")
      router.refresh()
    } catch (e) {
      setStatus(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className={panel} onSubmit={publish}>
      <label>
        Cover
        <select
          value={generated}
          disabled={busy}
          onChange={(e) => {
            setGenerated(e.target.value)
            setPreview(null)
          }}
        >
          <option value="">Studio composition</option>
          {jobs
            .filter(
              (j) =>
                j.kind === "outfit_image" &&
                j.outfit_id === fit.id &&
                j.status === "ready"
            )
            .flatMap((j) =>
              j.results.map((r) => (
                <option key={r.assetId} value={r.assetId}>
                  Flat lay · {j.id.slice(0, 6)}
                </option>
              ))
            )}
        </select>
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={
            busy ||
            jobs.some(
              (j) =>
                j.outfit_id === fit.id &&
                ["queued", "running"].includes(j.status)
            )
          }
          onClick={generate}
        >
          Generate flat lay
        </button>
        <button type="button" disabled={busy} onClick={getCover}>
          Preview cover
        </button>
      </div>
      {preview && (
        <>
          <Image
            unoptimized
            width={512}
            height={360}
            src={mediaUrl(preview.cover)}
            alt="Cover for this post"
            className="rounded-lg object-contain"
          />
          <label>
            Share as
            <select
              value={mood ? "mood" : "fit"}
              onChange={(e) => setMood(e.target.value === "mood")}
            >
              <option value="fit">Outfit</option>
              <option value="mood">Reusable Mood</option>
            </select>
          </label>
          {mood && (
            <>
              <label>
                Mood title
                <input name="title" required maxLength={70} />
              </label>
              <label>
                Palette
                <input name="palette" required maxLength={120} />
              </label>
              <label>
                Silhouette
                <input name="silhouette" required maxLength={120} />
              </label>
              <label>
                Styling notes
                <input name="notes" required maxLength={400} />
              </label>
            </>
          )}
          <label>
            Caption
            <input name="caption" maxLength={600} />
          </label>
          {post ? (
            <Link className="underline" href={"/p/" + post}>
              View shared post ↗
            </Link>
          ) : (
            <button disabled={busy}>Publish to Discover</button>
          )}
        </>
      )}
      <p role="status">{status}</p>
    </form>
  )
}
