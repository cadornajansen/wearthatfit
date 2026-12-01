import { InvalidImageError, storeImage } from "@/lib/backend/images"
import { authenticated, InputError } from "@/lib/backend/http"
import { hasUploadAgreement } from "@/lib/backend/auth"
import { database, uuid } from "@/lib/backend/store"
export async function POST(request: Request): Promise<Response> {
  return authenticated(request, async (user) => {
    const kind = new URL(request.url).searchParams.get("kind")
    if (kind !== "source" && kind !== "avatar")
      throw new InputError("Unknown image type")
    const limitMb = kind === "source" ? 10 : 8
    if (kind === "source" && !hasUploadAgreement(user))
      throw new InputError(
        "Open Add item and agree to the upload terms first.",
        403
      )
    const key = request.headers.get("x-scan-key")
    if (kind === "source") {
      if (!uuid(key))
        throw new InputError("Reserve a scan before uploading.", 409)
      const { data: lease, error } = await database()
        .from("scan_uploads")
        .select("source_id")
        .eq("owner_id", user.id)
        .eq("request_key", key)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle()
      if (error) throw error
      if (!lease)
        throw new InputError("Your upload slot expired. Retry the scan.", 409)
      if (lease.source_id) return Response.json({ id: lease.source_id })
    }
    const reader = request.body?.getReader()
    if (!reader) throw new InputError("Choose a photo")
    const chunks: Uint8Array[] = []
    let length = 0
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.length
      if (length > limitMb * 1024 * 1024) {
        await reader.cancel()
        throw new InputError("Image must be under " + limitMb + " MB", 413)
      }
      chunks.push(value)
    }
    try {
      const id = await storeImage(user.id, kind, Buffer.concat(chunks))
      if (kind === "source") {
        const { error } = await database()
          .from("scan_uploads")
          .update({ source_id: id })
          .eq("owner_id", user.id)
          .eq("request_key", key)
        if (error) throw error
      }
      return Response.json({ id })
    } catch (error) {
      if (error instanceof InvalidImageError)
        throw new InputError(error.message)
      throw error
    }
  })
}
