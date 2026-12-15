"use client"
import { WardrobeStartPanel } from "@/components/studio-empty-states"
import { WardrobeCollection } from "@/components/wardrobe-collection"
import {
  useWardrobeStart,
  WardrobeStartChoices,
} from "@/components/wardrobe-start-choices"
import { StudioAddItem } from "./studio-add-item"
import { useRouter } from "next/navigation"
import { useEffect, useState, type ReactElement } from "react"
import { message, studioAction } from "@/lib/studio-client"
import { readSavedFits, type Fit, type Garment } from "@/lib/studio-wardrobe"
import type { StudioData } from "@/lib/backend/types"

type UploadProps = { data: StudioData; startWithUpload: boolean }

export function WardrobeUploader({
  data,
  startWithUpload,
}: UploadProps): ReactElement {
  const router = useRouter()
  useEffect(() => {
    if (!startWithUpload) return
    const url = new URL(window.location.href)
    url.searchParams.delete("start")
    router.replace(url.pathname + url.search + url.hash, { scroll: false })
  }, [router, startWithUpload])

  return (
    <StudioAddItem
      initiallyOpen={startWithUpload}
      idleLabel={data.wardrobe.length ? "Add item" : "Upload my first photo"}
      userId={data.userId}
      uploadTermsAccepted={data.uploadTermsAccepted}
      resumeJob={data.jobs.find(
        (job) =>
          job.kind === "extract" && !job.reviewed_at && job.status !== "failed"
      )}
      onAdd={() => router.refresh()}
    />
  )
}

export function StudioLibrary({
  data,
  favoritesOnly,
  startWithUpload,
  rails,
}: UploadProps & {
  favoritesOnly: boolean
  rails: boolean
}): ReactElement {
  const starter = useWardrobeStart()
  const empty = data.wardrobe.length === 0
  const router = useRouter(),
    [imported, setImported] = useState<Record<string, Garment>>({}),
    [legacy, setLegacy] = useState<Fit[]>([]),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("")
  useEffect(() => {
    function readDevice() {
      try {
        setImported(
          JSON.parse(
            localStorage.getItem("wearthat.import.pieces." + data.userId) ??
              "{}"
          )
        )
        if (!localStorage.getItem("wearthat.import." + data.userId))
          setLegacy(readSavedFits())
      } catch {
        /* Device storage may be unavailable. */
      }
    }
    readDevice()
  }, [data.userId])
  const photos = [
    ...new Map(
      legacy
        .flatMap((f) => [f.top, f.pants])
        .filter((p) => p.art.kind === "photo" && !imported[p.id])
        .map((p) => [p.id, p])
    ).values(),
  ]
  async function importFits() {
    setBusy(true)
    try {
      const known = new Map<string, Garment>(Object.entries(imported))
      for (const f of legacy) {
        for (const g of [f.top, f.pants])
          if (!known.has(g.id))
            known.set(
              g.id,
              await studioAction<Garment>("catalog", { key: g.id })
            )
        await studioAction("save", {
          top: known.get(f.top.id)!.id,
          pants: known.get(f.pants.id)!.id,
        })
      }
      setLegacy([])
      localStorage.setItem("wearthat.import." + data.userId, "done")
      setNotice("Fits imported.")
      router.refresh()
    } catch (e) {
      setNotice(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="grid min-w-0 grid-cols-1 gap-8">
      {!favoritesOnly && (empty || data.wardrobeOnboardingPending) && (
        <WardrobeStartPanel empty={empty}>
          <WardrobeStartChoices
            starter={starter}
            showSamples={empty && data.canImportStarterSamples}
            uploadButton={
              !data.wardrobeOnboardingPending ? (
                <WardrobeUploader
                  data={data}
                  startWithUpload={startWithUpload}
                />
              ) : undefined
            }
          />
        </WardrobeStartPanel>
      )}
      {(favoritesOnly || !empty || data.saved.length > 0) && (
        <WardrobeCollection
          data={data}
          favoritesOnly={favoritesOnly}
          rails={rails}
        />
      )}
      {!favoritesOnly &&
        photos.map((piece) => (
          <StudioAddItem
            key={piece.id}
            userId={data.userId}
            uploadTermsAccepted={data.uploadTermsAccepted}
            importPiece={piece}
            onAdd={(saved) => {
              if (saved.slot !== piece.slot) return
              const next = { ...imported, [piece.id]: saved }
              setImported(next)
              localStorage.setItem(
                "wearthat.import.pieces." + data.userId,
                JSON.stringify(next)
              )
              router.refresh()
            }}
          />
        ))}
      {!favoritesOnly && legacy.length > 0 && photos.length === 0 && (
        <button
          disabled={busy}
          onClick={importFits}
          className="w-fit rounded-full border px-4 py-2"
        >
          Import {legacy.length} saved fits from this device
        </button>
      )}
      <p role="status">{notice}</p>
    </div>
  )
}
