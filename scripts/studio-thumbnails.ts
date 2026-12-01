import { mkdir } from "node:fs/promises"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"
import { legacyWardrobe, studioWardrobe } from "../lib/studio-wardrobe.ts"

// Run with `node scripts/studio-thumbnails.ts` when updating catalog artwork.
const studio = fileURLToPath(new URL("../public/studio/", import.meta.url))
const singles = new Set(
  [...legacyWardrobe, ...studioWardrobe].flatMap(({ art }) =>
    art.kind === "image" ? [art.src.slice("/studio/".length)] : []
  )
)
const sheets = new Map([
  ["tops.webp", 5],
  ["pants.webp", 4],
])

for (const file of [...singles, ...sheets.keys()]) {
  const destination = join(studio, "thumbs", file)
  await mkdir(dirname(destination), { recursive: true })
  const frames = sheets.get(file)
  const image = sharp(join(studio, file))
  if (frames) image.resize({ width: 96 * frames })
  else
    image.resize({
      width: 96,
      height: 96,
      fit: "inside",
      withoutEnlargement: true,
    })
  await image.webp({ quality: 78 }).toFile(destination)
}
