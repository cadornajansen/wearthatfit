"use client"

import { playStudioSound } from "@/lib/studio-sound"
import { ImagePlus, Plus, X } from "lucide-react"
import Image from "next/image"
import {
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactElement,
} from "react"
import type { Garment, Slot } from "@/lib/studio-wardrobe"

const photoTypes = ["image/jpeg", "image/png", "image/webp"]
const fieldClass =
  "min-h-11 w-full rounded-lg border border-black/15 bg-white px-3 text-sm text-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"

async function preparePhoto(file: File): Promise<string> {
  if (!photoTypes.includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP photo.")
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Choose a photo smaller than 10 MB.")
  }
  const url = URL.createObjectURL(file)
  try {
    const photo = new window.Image()
    photo.src = url
    await photo.decode()
    const scale = Math.min(
      1,
      640 / Math.max(photo.naturalWidth, photo.naturalHeight)
    )
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale))
    const context = canvas.getContext("2d")
    if (!context) throw new Error()
    context.drawImage(photo, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/webp", 0.8)
  } catch {
    throw new Error("Couldn't read this photo. Try another image.")
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function StudioAddItem({
  onAdd,
}: {
  onAdd: (garment: Garment) => void
}): ReactElement {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const revision = useRef(0)
  const [photo, setPhoto] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function choosePhoto(file: File | undefined): Promise<void> {
    const current = ++revision.current
    setPhoto("")
    setError("")
    setLoading(Boolean(file))
    if (!file) return
    try {
      const resized = await preparePhoto(file)
      if (revision.current === current) setPhoto(resized)
    } catch (cause) {
      if (revision.current === current) {
        setError(cause instanceof Error ? cause.message : "Try another photo.")
      }
    } finally {
      if (revision.current === current) setLoading(false)
    }
  }

  function resetDialog(): void {
    // A previous file may finish decoding after the dialog has closed.
    revision.current += 1
    form.current?.reset()
    setPhoto("")
    setError("")
    setLoading(false)
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const name = String(values.get("name") ?? "").trim()
    if (!name || !photo || loading) return
    const slot: Slot = values.get("slot") === "pants" ? "pants" : "top"
    const style = values.get("style") === "Formal" ? "Formal" : "Streetwear"
    const uniqueId = Array.from(
      crypto.getRandomValues(new Uint32Array(4))
    ).join("-")
    playStudioSound("submit")
    onAdd({
      id: `photo-${uniqueId}`,
      name,
      slot,
      style,
      art: { kind: "photo", src: photo },
    })
    dialog.current?.close()
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-black/15 bg-linear-to-b from-[#fffefa] to-[#eeeee9] px-3.5 text-sm font-medium text-neutral-800 shadow-[inset_0_1px_0_white,0_1px_2px_#15151112] hover:to-[#e4e4df] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-blue-600 active:translate-y-px sm:px-4"
        onClick={() => {
          playStudioSound("add")
          dialog.current?.showModal()
        }}
      >
        <Plus aria-hidden="true" size={16} /> Add item
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={resetDialog}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,27rem)] overflow-y-auto rounded-3xl border border-black/10 bg-[#fafaf7] p-0 text-left text-neutral-900 shadow-2xl backdrop:bg-black/40"
      >
        <form ref={form} onSubmit={submit} className="space-y-5 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2
              id={titleId}
              className="text-2xl font-semibold tracking-[-0.055em]"
            >
              Add item
            </h2>
            <button
              type="button"
              aria-label="Close add item"
              onClick={() => {
                playStudioSound("close")
                dialog.current?.close()
              }}
              className="grid size-11 place-items-center rounded-full hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <X aria-hidden="true" size={18} />
            </button>
          </div>
          <div>
            <label className="relative flex min-h-28 cursor-pointer items-center gap-4 rounded-xl border border-dashed border-neutral-400 bg-white px-4 py-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-600">
              {photo ? (
                <Image
                  src={photo}
                  alt=""
                  width={64}
                  height={72}
                  unoptimized
                  className="h-[4.5rem] w-16 rounded object-contain"
                />
              ) : (
                <ImagePlus
                  aria-hidden="true"
                  size={25}
                  strokeWidth={1.5}
                  className="text-neutral-500"
                />
              )}
              <span>
                <span className="block text-sm font-semibold">
                  {photo ? "Change photo" : "Choose a photo"}
                </span>
                <span className="mt-1 block text-xs text-neutral-600">
                  JPG, PNG or WebP · Up to 10 MB
                </span>
              </span>
              <input
                type="file"
                onClick={() => playStudioSound("photo")}
                accept={photoTypes.join(",")}
                aria-label="Garment photo"
                required
                autoFocus
                onChange={(event) =>
                  void choosePhoto(event.currentTarget.files?.[0])
                }
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
            <p
              role="status"
              className="mt-1 text-xs text-neutral-600 empty:hidden"
            >
              {loading ? "Preparing photo…" : ""}
            </p>
            <p role="alert" className="mt-1 text-sm text-red-700 empty:hidden">
              {error}
            </p>
          </div>
          <label className="grid gap-1.5 text-sm font-medium">
            Item name
            <input
              name="name"
              required
              maxLength={60}
              pattern={".*\\S.*"}
              title="Enter an item name."
              placeholder="White linen shirt"
              className={fieldClass}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-sm font-medium">
              Category
              <select name="slot" defaultValue="top" className={fieldClass}>
                <option value="top">Top</option>
                <option value="pants">Pants</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Style
              <select
                name="style"
                defaultValue="Streetwear"
                className={fieldClass}
              >
                <option>Streetwear</option>
                <option>Formal</option>
              </select>
            </label>
          </div>
          <p className="text-xs leading-relaxed text-neutral-600">
            Your photo stays in this browser. Save a fit with this item to keep
            it for next time.
          </p>
          <button
            type="submit"
            disabled={!photo || loading}
            className="min-h-11 w-full rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:bg-neutral-200 disabled:text-neutral-500"
          >
            Add to rack
          </button>
        </form>
      </dialog>
    </>
  )
}
