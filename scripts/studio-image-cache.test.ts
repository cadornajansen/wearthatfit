import assert from "node:assert/strict"
import { resolveObjectURL } from "node:buffer"
import { test, type TestContext } from "node:test"
import { setImmediate as flush } from "node:timers/promises"
import { StudioImageCache } from "../lib/studio-image-cache.ts"

function browser(t: TestContext, budget?: number) {
  const cache = new StudioImageCache(budget)
  const requests: {
    url: string
    signal: AbortSignal
    respond: (status?: number) => void
  }[] = []
  const decoded: string[] = []
  class ImageFixture {
    src = ""
    naturalWidth = 2
    naturalHeight = 2
    async decode() {
      decoded.push(this.src)
    }
  }
  Object.defineProperty(globalThis, "Image", {
    configurable: true,
    value: ImageFixture,
  })
  t.mock.method(
    globalThis,
    "fetch",
    (url: string, options: RequestInit) =>
      new Promise<Response>((resolve) =>
        requests.push({
          url,
          signal: options.signal!,
          respond: (status = 200) =>
            resolve(new Response("pixels", { status })),
        })
      )
  )
  t.after(() => {
    cache.clear()
    Reflect.deleteProperty(globalThis, "Image")
  })
  return { cache, requests, decoded }
}

test("shared reads coalesce, active limit is four, and visible garments have priority", async (t) => {
  const { cache, requests } = browser(t)
  for (const thumb of ["a", "b", "c", "d"])
    cache.subscribe(thumb, "low", () => {})
  const unmount = cache.subscribe("d", "high", () => {})
  cache.subscribe("neighbor", "auto", () => {})
  cache.subscribe("selected", "high", () => {})
  await flush()
  assert.deepEqual(
    requests.map((r) => r.url),
    ["d", "selected", "neighbor", "a"]
  )
  unmount()
  assert.equal(requests[0].signal.aborted, false)
  requests[0].respond()
  await flush()
  assert.deepEqual(
    requests.map((r) => r.url),
    ["d", "selected", "neighbor", "a", "b"]
  )
})

test("inactive decoded-byte budget evicts least recently used and protects visible images", async (t) => {
  const { cache, requests } = browser(t, 16) // A decoded 2 × 2 RGBA image occupies 16 bytes.
  const releaseA = cache.subscribe("a", "high", () => {})
  const releaseB = cache.subscribe("b", "high", () => {})
  cache.subscribe("visible", "high", () => {})
  await flush()
  requests.forEach((r) => r.respond())
  await flush()
  const first = cache.read("a")!
  const second = cache.read("b")!
  assert.ok(resolveObjectURL(first))
  releaseA()
  releaseB()
  await flush()
  assert.equal(cache.read("a"), null)
  assert.equal(resolveObjectURL(first), undefined)
  assert.ok(resolveObjectURL(cache.read("visible")!))
  cache.subscribe("b", "auto", () => {})
  assert.equal(cache.read("b"), second)
  await flush()
  assert.equal(requests.length, 3)
})

test("clear during a request prevents stale completion from overwriting its replacement", async (t) => {
  const { cache, requests, decoded } = browser(t)
  const staleNotify = t.mock.fn()
  cache.subscribe("/same", "high", staleNotify)
  await flush()
  cache.clear()
  assert.equal(requests[0].signal.aborted, true)
  cache.subscribe("/same", "high", () => {})
  await flush()
  requests[1].respond()
  await flush()
  const fresh = cache.read("/same")
  assert.ok(fresh && resolveObjectURL(fresh))
  requests[0].respond() // Simulate a response already delivered when cancellation occurred.
  await flush()
  assert.equal(cache.read("/same"), fresh)
  assert.equal(staleNotify.mock.callCount(), 0)
  assert.ok(
    decoded
      .filter((url) => url !== fresh)
      .every((url) => !resolveObjectURL(url))
  )
  cache.clear()
  assert.equal(resolveObjectURL(fresh), undefined)
})

test("failed images retry on reconnect and on a fresh mount", async (t) => {
  const { cache, requests } = browser(t)
  const release = cache.subscribe("coat", "auto", () => {})
  await flush()
  requests[0].respond(503)
  await flush()
  assert.equal(cache.read("coat"), "error")
  cache.retryErrors()
  await flush()
  requests[1].respond(503)
  await flush()
  release()
  await flush()
  cache.subscribe("coat", "high", () => {})
  await flush()
  requests[2].respond()
  await flush()
  assert.ok(resolveObjectURL(cache.read("coat")!))
})
