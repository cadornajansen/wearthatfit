export async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new Error(data?.error ?? "Request failed. Please try again.")
  }
  return response.json() as Promise<T>
}
export async function studioAction<T>(
  action: string,
  fields: Record<string, unknown>
): Promise<T> {
  return readResponse(
    await fetch("/api/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...fields }),
    })
  )
}
export async function uploadImage(
  blob: Blob,
  kind: "source" | "avatar",
  requestKey?: string
): Promise<string> {
  // Keep accepted high-resolution phone photos under the hosted request body limit.
  if (blob.size > 4 * 1024 * 1024) {
    const image = await createImageBitmap(blob)
    try {
      const scale = Math.min(1, 1536 / Math.max(image.width, image.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext("2d")
      if (!context) throw new Error("Unable to resize this photo.")
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (value) =>
            value
              ? resolve(value)
              : reject(new Error("Unable to resize this photo.")),
          "image/webp",
          0.88
        )
      )
    } finally {
      image.close()
    }
  }
  const { id } = await readResponse<{ id: string }>(
    await fetch("/api/assets?kind=" + kind, {
      method: "POST",
      body: blob,
      headers: requestKey ? { "x-scan-key": requestKey } : undefined,
    })
  )
  return id
}
export function message(error: unknown): string {
  return error instanceof Error ? error.message : "Please try again."
}
