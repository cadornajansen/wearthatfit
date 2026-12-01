import assert from "node:assert/strict"
import { test } from "node:test"
import { readFile } from "node:fs/promises"
import sharp from "sharp"
import { centeredCutout, extractGarments } from "../lib/backend/garment-scan.ts"

const tee = await readFile(
  new URL("../public/studio/closet/chest-logo-tee.webp", import.meta.url)
)
const opaque = await sharp(tee)
  .flatten({ background: "white" })
  .png()
  .toBuffer()

test("alpha is measured from pixels and visible fabric is centered", async () => {
  assert.equal(await centeredCutout(opaque), null)
  const framed = await sharp(opaque)
    .ensureAlpha()
    .extend({
      top: 32,
      bottom: 32,
      left: 32,
      right: 32,
      background: "#00000000",
    })
    .png()
    .toBuffer()
  assert.equal(await centeredCutout(framed), null)
  const blank = await sharp({
    create: { width: 64, height: 64, channels: 4, background: "#00000000" },
  })
    .png()
    .toBuffer()
  assert.equal(await centeredCutout(blank), null)
  const cut = await centeredCutout(tee)
  assert.ok(cut)
  const bounds = await sharp(cut)
    .trim({ background: "#00000000", threshold: 20 })
    .toBuffer({ resolveWithObject: true })
  const { width } = await sharp(cut).metadata()
  const left = Math.abs(bounds.info.trimOffsetLeft ?? 0),
    right = width - left - bounds.info.width
  assert.ok(Math.abs(left - right) < 5)
})

for (const scenario of [
  "cutout",
  "opaque",
  "layered",
  "group",
  "unrelated",
  "wrong output",
] as const) {
  test(scenario, async (t) => {
    let edits = 0
    t.mock.method(
      globalThis,
      "fetch",
      async (url: string, options: RequestInit) => {
        if (url.endsWith("/images/edits")) {
          edits++
          assert.equal(
            (options.body as FormData).get("background"),
            "transparent"
          )
          return Response.json({ data: [{ b64_json: tee.toString("base64") }] })
        }
        assert.ok(url.endsWith("/decisions"))
        const { questions } = JSON.parse(String(options.body)) as {
          questions: { name: string }[]
        }
        const choices: Record<string, string> = {
          scene:
            scenario === "group"
              ? "multiple"
              : scenario === "unrelated"
                ? "unclear"
                : scenario === "cutout"
                  ? "isolated"
                  : "outfit",
          top: scenario === "layered" ? "Jacket" : "T-shirt",
          pants: scenario === "layered" ? "Shorts" : "None",
          top_style: "Formal",
          pants_style: "Streetwear",
          quality: scenario === "wrong output" ? "Reject" : "Accept",
        }
        return Response.json({
          answers: questions.map(({ name }) => ({
            type: "choice",
            name,
            choice: choices[name],
          })),
        })
      }
    )
    const work = extractGarments(scenario === "cutout" ? tee : opaque)
    if (
      scenario === "group" ||
      scenario === "unrelated" ||
      scenario === "wrong output"
    ) {
      await assert.rejects(work, /Crop the photo|No clear top|couldn’t isolate/)
      assert.equal(edits, scenario === "wrong output" ? 1 : 0)
      return
    }
    const result = await work
    assert.deepEqual(
      result.map((p) => p.name),
      scenario === "layered" ? ["Jacket", "Shorts"] : ["T-shirt"]
    )
    assert.equal(edits, scenario === "cutout" ? 0 : result.length)
  })
}
