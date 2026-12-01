export type ImagePriority = "high" | "auto" | "low"
export type ImageSnapshot = string | null // null while loading, "error", or a decoded blob URL

type Entry = {
  source: string
  readers: Map<() => void, ImagePriority>
  controller: AbortController | null
  snapshot: ImageSnapshot
  image: HTMLImageElement | null
  bytes: number
  lastUsed: number
}

const priorityOrder = { high: 0, auto: 1, low: 2 } as const

function priorityOf(entry: Entry): ImagePriority {
  let highest: ImagePriority = "low"
  for (const priority of entry.readers.values()) {
    if (priorityOrder[priority] < priorityOrder[highest]) highest = priority
  }
  return highest
}

// One pool per mounted account. Only inactive images count towards the retention budget.
export class StudioImageCache {
  private entries = new Map<string, Entry>()
  private clock = 0
  private active = 0
  private scheduled = false
  private readonly budget: number

  constructor(budget = 32 * 1024 * 1024) {
    this.budget = budget
  }

  read(source: string): ImageSnapshot {
    return this.entries.get(source)?.snapshot ?? null
  }

  subscribe(
    source: string,
    priority: ImagePriority,
    notify: () => void
  ): () => void {
    let entry = this.entries.get(source)
    if (!entry) {
      entry = {
        source,
        readers: new Map(),
        controller: null,
        snapshot: null,
        image: null,
        bytes: 0,
        lastUsed: 0,
      }
      this.entries.set(source, entry)
    }
    entry.readers.set(notify, priority)
    this.schedule()
    return () => {
      entry.readers.delete(notify)
      if (!entry.readers.size) {
        entry.lastUsed = ++this.clock
        this.schedule()
      }
    }
  }

  retryErrors(): void {
    for (const entry of this.entries.values()) {
      if (entry.snapshot === "error") {
        entry.snapshot = null
        for (const notify of entry.readers.keys()) notify()
      }
    }
    this.schedule()
  }

  clear(): void {
    for (const entry of this.entries.values()) this.remove(entry)
  }

  private remove(entry: Entry): void {
    this.entries.delete(entry.source)
    entry.controller?.abort()
    if (entry.image && entry.snapshot) URL.revokeObjectURL(entry.snapshot)
    entry.image = null
  }

  private schedule(): void {
    if (this.scheduled) return
    this.scheduled = true
    // Batch all subscriptions from a React commit before choosing what to fetch first.
    queueMicrotask(() => {
      this.scheduled = false
      const queued: Entry[] = []
      const unused: Entry[] = []
      let unusedBytes = 0
      for (const entry of this.entries.values()) {
        if (entry.readers.size) {
          if (!entry.controller && entry.snapshot === null) queued.push(entry)
        } else if (entry.image) {
          unused.push(entry)
          unusedBytes += entry.bytes
        } else {
          this.remove(entry)
        }
      }
      if (unusedBytes > this.budget) {
        for (const entry of unused.sort((a, b) => a.lastUsed - b.lastUsed)) {
          this.remove(entry)
          unusedBytes -= entry.bytes
          if (unusedBytes <= this.budget) break
        }
      }
      queued.sort(
        (a, b) => priorityOrder[priorityOf(a)] - priorityOrder[priorityOf(b)]
      )
      for (const entry of queued.slice(0, Math.max(0, 4 - this.active)))
        void this.load(entry)
    })
  }

  private async load(entry: Entry): Promise<void> {
    const controller = new AbortController()
    entry.controller = controller
    this.active++
    let url: string | undefined
    try {
      const response = await fetch(entry.source, {
        signal: controller.signal,
        priority: priorityOf(entry),
      })
      if (!response.ok) throw new Error("Image unavailable")
      url = URL.createObjectURL(await response.blob())
      const image = new Image()
      image.src = url
      await image.decode()
      if (controller.signal.aborted) return
      entry.bytes = image.naturalWidth * image.naturalHeight * 4
      entry.image = image
      entry.snapshot = url
      url = undefined // Ownership transfers to the entry until eviction.
    } catch {
      if (!controller.signal.aborted) entry.snapshot = "error"
    } finally {
      if (url) URL.revokeObjectURL(url)
      entry.controller = null
      this.active--
      if (!controller.signal.aborted) {
        for (const notify of entry.readers.keys()) notify()
      }
      this.schedule()
    }
  }
}
