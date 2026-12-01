import type { SupabaseClient } from "@supabase/supabase-js"
import { checked } from "./store.ts"

export const thumbnailVersion = "thumb-96-v1"

type Bucket = ReturnType<SupabaseClient["storage"]["from"]>
const preparing = new Map<string, Promise<Blob>>()

async function readOrCreate(bucket: Bucket, objectPath: string): Promise<Blob> {
  const path = objectPath + "." + thumbnailVersion + ".webp"
  const cached = await bucket.download(path)
  if (cached.data) return cached.data
  const error = cached.error
  if (
    error &&
    error.status !== 404 &&
    error.statusCode !== "404" &&
    !("code" in error && error.code === "NoSuchKey") &&
    !(error.status === 400 && /object not found/i.test(error.message))
  )
    throw error

  const source = checked(await bucket.download(objectPath))
  const { default: sharp } = await import("sharp")
  const bytes = await sharp(Buffer.from(await source.arrayBuffer()))
    .resize(96, 96, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78 })
    .toBuffer()
  const image = new Blob([new Uint8Array(bytes)], { type: "image/webp" })
  const stored = await bucket.upload(path, bytes, {
    contentType: image.type,
    upsert: false,
  })
  // Another instance may have created the same derivative. The generated
  // bytes are usable even if a transient storage error prevents this write.
  if (stored.error && !/already exists|duplicate/i.test(stored.error.message)) {
    console.warn("Could not persist garment thumbnail", stored.error.status)
  }
  return image
}

export async function garmentThumbnail(
  bucket: Bucket,
  objectPath: string
): Promise<Blob> {
  const pending = preparing.get(objectPath)
  if (pending) return pending
  const job = readOrCreate(bucket, objectPath)
  preparing.set(objectPath, job)
  try {
    return await job
  } finally {
    preparing.delete(objectPath)
  }
}
