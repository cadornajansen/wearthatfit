import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { beforeEach, test } from "node:test"
import sharp from "sharp"
import {
  makeHangingViews,
  packHangingViews,
} from "../lib/backend/garment-scan.ts"
import { processNextSidePreview } from "../lib/backend/process-job.ts"
import {
  maintainSidePreviews,
  processSidePreview,
  reserveNextSidePreview,
  sideViewsEnabled,
} from "../lib/backend/side-views.ts"

const job = {
  id: "f78321eb-178c-4470-84e8-f32ad80d01c4",
  owner_id: "ea9c6127-f2f3-4339-bfd3-e4595ec4576f",
  source_id: "9db9d0f6-c83e-4ec4-9e32-2e44a35ce589",
  kind: "side_preview",
}
const front = await readFile(
  new URL("../public/studio/closet/chest-logo-tee.webp", import.meta.url)
)
// Offset silhouettes test that each frame follows its hook, not its bounding box.
const pair = await sharp(
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="768" height="512">
  <path d="M200 20v60M580 40v50" stroke="grey" stroke-width="6"/>
  <path d="M200 70L38 105v340h294V105Z M580 80l-79 36v365h124V115Z"/>
</svg>`)
)
  .png()
  .toBuffer()
const edit = { data: [{ b64_json: pair.toString("base64") }] }
const comparison = (choice: string) => ({
  answers: [{ type: "choice", name: "quality", choice }],
})

beforeEach(() => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://wardrobe.test",
    SUPABASE_SECRET_KEY: "test-only",
    OPENAI_API_KEY: "test-only",
    WARDROBE_SIDE_VIEWS: "true",
    WARDROBE_SIDE_OWNER_ID: job.owner_id,
    AI_SIDE_PREVIEW_MAX_CENTS: "15",
    AI_DAILY_BUDGET_CENTS: "100",
    AI_SIDE_PREVIEW_DAILY_LIMIT: "5",
  })
})

test("nothing is sent when disabled or limits are missing", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected network request")
  })
  assert.equal(sideViewsEnabled(), true)
  for (const key of [
    "WARDROBE_SIDE_VIEWS",
    "WARDROBE_SIDE_OWNER_ID",
    "AI_SIDE_PREVIEW_MAX_CENTS",
    "AI_DAILY_BUDGET_CENTS",
    "AI_SIDE_PREVIEW_DAILY_LIMIT",
  ]) {
    const value = process.env[key]!
    delete process.env[key]
    assert.equal(await reserveNextSidePreview(), null)
    await assert.rejects(processSidePreview(job), /disabled/)
    process.env[key] = value
  }
  assert.equal(network.mock.callCount(), 0)
})

test("only the demo account can send a garment for generation", async (t) => {
  const network = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected network request")
  })
  assert.equal(sideViewsEnabled(job.owner_id), true)
  assert.equal(sideViewsEnabled(job.source_id), false)
  await assert.rejects(
    processSidePreview({ ...job, owner_id: job.source_id }),
    /disabled/
  )
  assert.equal(network.mock.callCount(), 0)
})

test("a hanging pair keeps both transparent frames aligned with the rail", async () => {
  const image = await packHangingViews(pair)
  const { data, info } = await sharp(image)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height], [1440, 720])
  for (const center of [360, 1080]) {
    const alpha = (x: number, y: number) => data[(y * info.width + x) * 4 + 3]
    assert.equal(alpha(center, 13), 0)
    assert.ok(alpha(center, 14) > 128)
    assert.ok(alpha(center, 716) > 128)
    assert.equal(alpha(center - 350, 380), 0)
    assert.equal(alpha(center + 350, 380), 0)
  }
})

test("an empty half or opaque background fails before verification", async (t) => {
  const missing = await sharp(pair)
    .extract({ left: 0, top: 0, width: 384, height: 512 })
    .extend({ right: 384, background: "#00000000" })
    .png()
    .toBuffer()
  const provider = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: [{ b64_json: missing.toString("base64") }] })
  )
  await assert.rejects(
    makeHangingViews(front, async () => {}),
    /isolate both/
  )
  assert.equal(provider.mock.callCount(), 1)
  const opaque = await sharp(pair).flatten().png().toBuffer()
  await assert.rejects(packHangingViews(opaque), /isolate both/)
})

test("withdrawing permission prevents a second provider request", async (t) => {
  const provider = t.mock.method(globalThis, "fetch", async () =>
    Response.json(edit)
  )
  let checks = 0
  await assert.rejects(
    makeHangingViews(front, async () => {
      if (++checks === 2) throw new Error("Turned off")
    }),
    /Turned off/
  )
  assert.equal(provider.mock.callCount(), 1)
})

test("a mismatched garment is rejected without a second attempt", async (t) => {
  const provider = t.mock.method(globalThis, "fetch", async (url: string) =>
    Response.json(url.endsWith("/images/edits") ? edit : comparison("Reject"))
  )
  await assert.rejects(
    makeHangingViews(front, async () => {}),
    /didn't match/
  )
  assert.equal(provider.mock.callCount(), 2)
})

test("one edit produces both private hanging views for a single verification", async (t) => {
  const path = job.owner_id + "/garment_side/" + job.id + ".webp"
  const calls: string[] = []
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string, init: RequestInit) => {
      const request = new Request(input, init)
      const route = new URL(request.url).pathname
      calls.push(route)
      if (route.endsWith("/reserve_next_side_preview")) {
        assert.deepEqual(await request.json(), {
          p_cost: 15,
          p_budget: 100,
          p_daily: 5,
        })
        return Response.json(job)
      }
      if (route.endsWith("/ai_jobs")) {
        if (request.method === "GET") return Response.json([])
        const change = await request.json()
        assert.deepEqual(change, { side_has_file: true })
        return Response.json({ id: job.id })
      }
      if (route.endsWith("/assets")) {
        if (request.method === "GET") {
          const query = new URL(request.url).searchParams
          assert.equal(query.get("id"), "eq." + job.source_id)
          assert.equal(query.get("owner_id"), "eq." + job.owner_id)
          return Response.json({ object_path: "front.webp" })
        }
        const asset = await request.json()
        assert.equal(asset.kind, "garment_side")
        assert.equal(asset.object_path, path)
        return Response.json({ id: "side-id" })
      }
      if (route.endsWith("/front.webp")) return new Response(front)
      if (route.endsWith("/can_process_side_preview"))
        return Response.json(true)
      if (route.endsWith("/images/edits")) {
        const body = await request.formData()
        assert.equal(body.get("background"), "transparent")
        assert.equal(body.get("size"), "1536x1024")
        assert.equal(body.get("n"), "1")
        assert.match(String(body.get("prompt")), /wooden hanger/i)
        assert.equal(body.getAll("image[]").length, 1)
        assert.deepEqual(
          Buffer.from(await (body.get("image[]") as File).arrayBuffer()),
          front
        )
        return Response.json(edit)
      }
      if (route.endsWith("/decisions")) {
        const body = await request.json()
        assert.equal(body.input[0].content.length, 3)
        assert.match(body.questions[0].instructions, /matching wooden hangers/)
        return Response.json(comparison("Accept"))
      }
      if (route.endsWith("/studio/" + path)) {
        const info = await sharp(
          Buffer.from(await request.arrayBuffer())
        ).metadata()
        assert.equal(info.format, "webp")
        assert.deepEqual(
          [info.width, info.height, info.hasAlpha],
          [1440, 720, true]
        )
        return Response.json({ Key: path })
      }
      if (route.endsWith("/finish_side_preview")) {
        assert.deepEqual(await request.json(), {
          p_job: job.id,
          p_asset: "side-id",
        })
        return Response.json(true)
      }
      throw new Error("Unexpected request: " + route)
    }
  )
  assert.equal(await processNextSidePreview(), true)
  assert.ok(!calls.some((url) => url.endsWith("/claim_studio_job")))
  assert.equal(calls.filter((url) => url.endsWith("/images/edits")).length, 1)
  assert.equal(calls.filter((url) => url.endsWith("/decisions")).length, 1)
  assert.equal(
    calls.filter((url) => url.endsWith("/can_process_side_preview")).length,
    2
  )
  assert.equal(calls.at(-1), "/rest/v1/rpc/finish_side_preview")
})

test("cleanup only removes the file from a failed attempt", async (t) => {
  const afterCleanupInterval = Date.now() + 61_000
  t.mock.method(Date, "now", () => afterCleanupInterval)
  const path = job.owner_id + "/garment_side/" + job.id + ".webp"
  const calls: string[] = []
  t.mock.method(
    globalThis,
    "fetch",
    async (input: string, init: RequestInit) => {
      const request = new Request(input, init)
      const { pathname, searchParams } = new URL(request.url)
      if (request.method === "GET") {
        assert.equal(searchParams.get("kind"), "eq.side_preview")
        assert.equal(searchParams.get("status"), "eq.failed")
        assert.equal(searchParams.get("side_has_file"), "eq.true")
        return Response.json([job])
      }
      if (pathname.endsWith("/assets")) {
        assert.equal(searchParams.get("owner_id"), "eq." + job.owner_id)
        assert.equal(searchParams.get("object_path"), "eq." + path)
        calls.push("asset")
      } else if (pathname.endsWith("/object/studio")) {
        assert.deepEqual(await request.json(), { prefixes: [path] })
        calls.push("storage")
      } else if (pathname.endsWith("/ai_jobs")) {
        assert.equal(searchParams.get("id"), "eq." + job.id)
        assert.deepEqual(await request.json(), { side_has_file: false })
        calls.push("cleared")
      }
      return Response.json([])
    }
  )
  await maintainSidePreviews()
  assert.deepEqual(calls, ["asset", "storage", "cleared"])
})
