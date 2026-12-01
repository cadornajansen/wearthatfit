"use client"
import { WardrobeCollection } from "@/components/wardrobe-collection"
import { StudioAddItem } from "./studio-add-item"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { message, studioAction } from "@/lib/studio-client"
import { readSavedFits, type Fit, type Garment } from "@/lib/studio-wardrobe"
import type { StudioData } from "@/lib/backend/types"

export function StudioLibrary({
  data,
  favoritesOnly,
}: {
  data: StudioData
  favoritesOnly: boolean
}) {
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
    <div className="grid gap-8">
      <WardrobeCollection data={data} favoritesOnly={favoritesOnly} />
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
