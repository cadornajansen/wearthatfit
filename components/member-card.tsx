"use client"

import { useEffect, useRef, useState, type ReactElement } from "react"
import { Download, Share2 } from "lucide-react"
import {
  MemberCardArtwork,
  memberCardHeights,
  type ShareFormat,
} from "@/components/member-card-artwork"
import { memberLevelNames, type MemberCardIdentity } from "@/lib/member-card"
import { cn } from "@/lib/utils"

export function MemberCardPreview({
  member,
  className,
}: {
  member: MemberCardIdentity
  className?: string
}): ReactElement {
  return (
    <MemberCardArtwork
      member={member}
      format="compact"
      className={cn("block h-auto w-full rounded-2xl", className)}
    />
  )
}

async function createCardPng(
  artwork: SVGSVGElement,
  height: number
): Promise<Blob> {
  const source = new Blob([new XMLSerializer().serializeToString(artwork)], {
    type: "image/svg+xml;charset=utf-8",
  })
  const url = URL.createObjectURL(source)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement("canvas")
    canvas.width = 1080
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Image export unavailable")
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("PNG export failed")),
        "image/png"
      )
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

type CardDownload = { url: string; file: File | null; filename: string }

function shareableFile(blob: Blob, filename: string): File | null {
  if (typeof File !== "function" || typeof navigator.share !== "function")
    return null
  try {
    const file = new File([blob], filename, { type: "image/png" })
    return navigator.canShare?.({ files: [file] }) ? file : null
  } catch {
    return null
  }
}

function ShareImage({
  member,
  format,
}: {
  member: MemberCardIdentity
  format: ShareFormat
}): ReactElement {
  const artwork = useRef<SVGSVGElement>(null)
  const [download, setDownload] = useState<CardDownload | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [shareError, setShareError] = useState(false)
  const { level } = member
  useEffect(() => {
    if (!artwork.current) return
    let active = true
    let downloadUrl: string | undefined
    const filename = `wearthatfit-${level}-${format}.png`
    // Prepare the file before a tap so the mobile share sheet retains user activation.
    void createCardPng(artwork.current, memberCardHeights[format])
      .then((blob) => {
        if (!active) return
        downloadUrl = URL.createObjectURL(blob)
        setDownload({
          url: downloadUrl,
          file: shareableFile(blob, filename),
          filename,
        })
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      if (downloadUrl) URL.revokeObjectURL(downloadUrl)
    }
  }, [format, level, attempt])

  async function share(file: File): Promise<void> {
    setShareError(false)
    try {
      await navigator.share({ files: [file] })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setShareError(true)
    }
  }

  const shareFile = download?.file
  const primaryButton =
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#245be0] px-4 text-sm font-semibold text-white hover:bg-[#1b4ac0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
  return (
    <>
      <div className="grid h-[min(37dvh,18rem)] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-2xl bg-[#e9eaf0] p-3">
        <MemberCardArtwork
          ref={artwork}
          member={member}
          format={format}
          className="block size-auto max-h-full max-w-full rounded-lg shadow-md"
        />
      </div>
      <div className="flex items-center gap-2">
        {shareFile && (
          <button
            type="button"
            className={primaryButton}
            onClick={() => void share(shareFile)}
          >
            <Share2 size={16} aria-hidden="true" />
            Share image
          </button>
        )}
        {download ? (
          <a
            href={download.url}
            download={download.filename}
            className={
              download.file
                ? "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-black/15 px-4 text-sm font-semibold text-neutral-900 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                : primaryButton
            }
          >
            <Download size={16} aria-hidden="true" />
            Save PNG
          </a>
        ) : failed ? (
          <button
            type="button"
            className={primaryButton}
            onClick={() => {
              setFailed(false)
              setAttempt(attempt + 1)
            }}
          >
            Retry image export
          </button>
        ) : (
          <p role="status" className="py-2 text-sm text-neutral-600">
            Preparing PNG…
          </p>
        )}
      </div>
      {shareError && (
        <p role="status" className="text-sm text-neutral-600">
          The share sheet couldn’t open. Use Save PNG to keep your card.
        </p>
      )}
    </>
  )
}

export function MemberCardShare({
  member,
}: {
  member: MemberCardIdentity
}): ReactElement {
  const [format, setFormat] = useState<ShareFormat>("square")
  return (
    <section
      aria-label={`Share your ${memberLevelNames[member.level]} card`}
      className="grid gap-3"
    >
      <div
        role="group"
        aria-label="Image format"
        className="grid grid-cols-2 gap-1 rounded-full bg-[#e9eaf0] p-1 text-sm font-semibold"
      >
        {(["square", "story"] as const).map((option) => (
          <button
            type="button"
            key={option}
            aria-pressed={option === format}
            onClick={() => setFormat(option)}
            className="min-h-10 rounded-full px-3 text-neutral-600 focus-visible:outline-2 focus-visible:outline-blue-600 aria-pressed:bg-white aria-pressed:text-neutral-950 aria-pressed:shadow-sm motion-safe:transition-colors"
          >
            {option === "square" ? "Square" : "Story"}
          </button>
        ))}
      </div>
      <ShareImage
        key={JSON.stringify([
          format,
          member.level,
          member.displayName,
          member.handle,
        ])}
        member={member}
        format={format}
      />
    </section>
  )
}
