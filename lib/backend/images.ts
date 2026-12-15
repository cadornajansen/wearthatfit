import sharp from "sharp"
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { checked, database } from "./store.ts"
import { legacyWardrobe, studioWardrobe } from "../studio-wardrobe.ts"

export class InvalidImageError extends Error {}

type AssetKind =
  | "source"
  | "garment"
  | "candidate"
  | "generated"
  | "cover"
  | "thumbnail"
  | "avatar"
export async function storeImage(
  owner: string,
  kind: AssetKind,
  input: Buffer
): Promise<string> {
  const size =
    kind === "thumbnail"
      ? 320
      : kind === "garment" || kind === "candidate"
        ? 800
        : kind === "avatar"
          ? 192
          : 1536
  const image = sharp(input, { limitInputPixels: 32_000_000 })
  const meta = await image.metadata().catch(() => {
    throw new InvalidImageError("Choose a readable image under 32 megapixels.")
  })
  if (
    !["png", "jpeg", "webp"].includes(meta.format ?? "") ||
    (meta.pages ?? 1) > 1
  )
    throw new InvalidImageError("Choose a still JPG, PNG or WebP image.")
  const buffer = await image
    .rotate()
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => {
      throw new InvalidImageError(
        "We couldn’t decode that photo. Try another image."
      )
    })
  const digest = createHash("sha256").update(buffer).digest("hex")
  return saveAsset(owner, kind, digest, buffer)
}

// Each attempt gets its own path so an interrupted upload can be removed
// without touching another garment with visually identical fabric.
export function storeSideImage(
  owner: string,
  jobId: string,
  cutout: Buffer
): Promise<string> {
  return saveAsset(owner, "garment_side", jobId, cutout)
}

async function saveAsset(
  owner: string,
  kind: AssetKind | "garment_side",
  key: string,
  buffer: Buffer
): Promise<string> {
  const path = `${owner}/${kind}/${key}.webp`
  const db = database()
  const uploaded = await db.storage
    .from("studio")
    .upload(path, buffer, { contentType: "image/webp", upsert: false })
  if (
    uploaded.error &&
    !["409", "400"].includes(String(uploaded.error.statusCode))
  )
    throw uploaded.error
  if (uploaded.error && !/exist|duplicate/i.test(uploaded.error.message))
    throw uploaded.error
  return checked(
    await db
      .from("assets")
      .upsert(
        { owner_id: owner, kind, object_path: path, byte_size: buffer.length },
        { onConflict: "object_path" }
      )
      .select("id")
      .single()
  ).id
}
export async function assetBytes(owner: string, id: string): Promise<Buffer> {
  const db = database()
  const asset = checked(
    await db
      .from("assets")
      .select("object_path")
      .eq("owner_id", owner)
      .eq("id", id)
      .single()
  )
  const blob = checked(
    await db.storage.from("studio").download(asset.object_path)
  )
  return Buffer.from(await blob.arrayBuffer())
}
export async function outfitImages(
  owner: string,
  id: string
): Promise<Buffer[]> {
  const rows = checked(
    await database()
      .from("outfit_items")
      .select("slot,garments(asset_id,catalog_key)")
      .eq("owner_id", owner)
      .eq("outfit_id", id)
      .order("slot", { ascending: false })
  )
  if (rows.length !== 2) throw new Error("Saved outfit is unavailable")
  return Promise.all(
    rows.map(async (row) => {
      const { asset_id, catalog_key } = row.garments as unknown as {
        asset_id: string | null
        catalog_key: string | null
      }
      if (asset_id) return assetBytes(owner, asset_id)
      const piece = [...studioWardrobe, ...legacyWardrobe].find(
        (g) => g.id === catalog_key
      )
      if (!piece || piece.art.kind === "photo")
        throw new Error("Missing catalog art")
      if (piece.art.kind === "image")
        return readFile(join(process.cwd(), "public", piece.art.src))
      const count = piece.slot === "top" ? 5 : 4
      const source = sharp(
        join(
          process.cwd(),
          "public/studio",
          piece.slot === "top" ? "tops.webp" : "pants.webp"
        )
      )
      const { width, height } = await source.metadata()
      const w = Math.floor(width / count)
      return source
        .extract({ left: w * piece.art.index, top: 0, width: w, height })
        .webp()
        .toBuffer()
    })
  )
}
export async function composeCover(
  owner: string,
  outfit: string
): Promise<Buffer> {
  const images = await outfitImages(owner, outfit)
  const pieces = await Promise.all(
    images.map((b) =>
      sharp(b)
        .resize(460, 650, { fit: "contain", background: "#f4f4f2" })
        .webp()
        .toBuffer()
    )
  )
  return sharp({
    create: { width: 1000, height: 720, channels: 3, background: "#f4f4f2" },
  })
    .composite(
      pieces.map((input, i) => ({ input, left: 25 + i * 490, top: 35 }))
    )
    .webp({ quality: 85 })
    .toBuffer()
}
