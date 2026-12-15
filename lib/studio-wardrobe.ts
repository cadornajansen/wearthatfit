export type Slot = "top" | "pants"
export type Style = "All" | "Streetwear" | "Formal"

export type Garment = {
  favorite?: boolean
  archived?: boolean
  hangerSrc?: string
  id: string
  name: string
  slot: Slot
  style: Exclude<Style, "All">
  art:
    | { kind: "sheet"; index: number }
    | { kind: "image"; src: string }
    | { kind: "photo"; src: string }
}

export type Fit = { top: Garment; pants: Garment }

function sheetPiece(
  id: string,
  name: string,
  slot: Slot,
  index: number,
  style: Garment["style"] = "Streetwear"
): Garment {
  return { id, name, slot, style, art: { kind: "sheet", index } }
}

function formalPiece(id: string, name: string, slot: Slot): Garment {
  return {
    id,
    name,
    slot,
    style: "Formal",
    art: { kind: "image", src: `/studio/${id}.webp` },
  }
}

const sheetWardrobe: Garment[] = [
  sheetPiece("graphic-tee", "Graphic tee", "top", 0),
  sheetPiece("cobalt-long-sleeve", "Cobalt long sleeve", "top", 1),
  sheetPiece("knit-polo", "Knit polo", "top", 2),
  sheetPiece("striped-tee", "Striped tee", "top", 3),
  sheetPiece("sage-jersey", "Sage jersey", "top", 4),
  sheetPiece("washed-jeans", "Washed jeans", "pants", 0),
  sheetPiece("carpenter-jeans", "Carpenter jeans", "pants", 1),
  sheetPiece("pleated-trousers", "Pleated trousers", "pants", 2, "Formal"),
  sheetPiece("olive-cargos", "Olive cargos", "pants", 3),
  formalPiece("white-poplin", "White poplin shirt", "top"),
  formalPiece("blue-stripe-shirt", "Blue striped shirt", "top"),
  formalPiece("charcoal-trousers", "Charcoal trousers", "pants"),
  formalPiece("taupe-trousers", "Taupe trousers", "pants"),
]

const storageKey = "wearthat.studio.fits.v1"

const closetPieces = [
  ["ivory-button-shirt", "Ivory button-up", "top", "Formal"],
  ["cream-wide-trousers", "Cream wide-leg trousers", "pants", "Formal"],
  ["chest-logo-tee", "Chest logo tee", "top", "Streetwear"],
  ["sage-pocket-cargos", "Sage pocket cargos", "pants", "Streetwear"],
  ["leather-clasp-jacket", "Leather clasp jacket", "top", "Streetwear"],
  ["washed-charcoal-jeans", "Washed charcoal jeans", "pants", "Streetwear"],
  ["king-jersey", "Layered KING jersey", "top", "Streetwear"],
  ["black-wide-trousers", "Black wide-leg trousers", "pants", "Formal"],
  ["racing-long-sleeve", "Charcoal graphic long sleeve", "top", "Streetwear"],
  ["black-pleat-pants", "Black pleated pants", "pants", "Streetwear"],
  ["diagonal-fleece", "Diagonal zip fleece", "top", "Streetwear"],
  ["side-stripe-pants", "Side-stripe track pants", "pants", "Streetwear"],
] as const

const pairedLegacyPieces = new Set([
  "cobalt-long-sleeve",
  "knit-polo",
  "striped-tee",
  "carpenter-jeans",
  "pleated-trousers",
  "taupe-trousers",
])

function hangerSource(id: string): string {
  return `/studio/closet/sides/${id}.webp`
}

export const legacyWardrobe: Garment[] = [
  ...sheetWardrobe.map((piece) =>
    pairedLegacyPieces.has(piece.id)
      ? { ...piece, hangerSrc: hangerSource(piece.id) }
      : piece
  ),
  ...closetPieces.map(([id, name, slot, style]) => ({
    id,
    name,
    slot,
    style,
    hangerSrc: hangerSource(id),
    art: { kind: "image" as const, src: `/studio/closet/${id}.webp` },
  })),
]

const starterPieces = [
  ["grey-lined-hoodie", "Grey lined zip hoodie", "top"],
  ["red-lined-hoodie", "Red lined zip hoodie", "top"],
  ["olive-clasp-shirt", "Olive clasp shirt", "top"],
  ["washed-panel-jeans", "Washed panel jeans", "pants"],
  ["zip-pocket-cargos", "Black zip-pocket cargos", "pants"],
  ["print-denim-shorts", "Stone printed denim shorts", "pants"],
] as const

export const studioWardrobe: Garment[] = starterPieces.map(
  ([id, name, slot]) => ({
    id,
    name,
    slot,
    style: "Streetwear",
    hangerSrc: hangerSource(id),
    art: { kind: "image", src: `/studio/closet/${id}.webp` },
  })
)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isLocalPhoto(value: unknown): value is Garment {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    (value.slot === "top" || value.slot === "pants") &&
    (value.style === "Streetwear" || value.style === "Formal") &&
    isRecord(value.art) &&
    value.art.kind === "photo" &&
    typeof value.art.src === "string" &&
    /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(
      value.art.src
    )
  )
}

export function readSavedFits(): Fit[] {
  const raw = window.localStorage.getItem(storageKey)
  if (!raw) return []

  let stored: unknown
  try {
    stored = JSON.parse(raw)
  } catch {
    return []
  }
  if (!isRecord(stored) || !Array.isArray(stored.fits)) return []

  const byId = new Map(
    [...legacyWardrobe, ...studioWardrobe].map((piece) => [piece.id, piece])
  )
  if (Array.isArray(stored.photos)) {
    for (const photo of stored.photos) {
      if (isLocalPhoto(photo) && !byId.has(photo.id)) byId.set(photo.id, photo)
    }
  }

  const fits: Fit[] = []
  for (const pair of stored.fits) {
    if (!Array.isArray(pair) || pair.length !== 2) continue
    const top = byId.get(pair[0])
    const pants = byId.get(pair[1])
    if (top?.slot === "top" && pants?.slot === "pants")
      fits.push({ top, pants })
  }
  return fits
}

function otherSavedFits(fit: Fit): Fit[] {
  return readSavedFits().filter(
    (saved) => saved.top.id !== fit.top.id || saved.pants.id !== fit.pants.id
  )
}

export function saveFit(fit: Fit): Fit[] {
  return persistFits([fit, ...otherSavedFits(fit)])
}

export function deleteFit(fit: Fit): Fit[] {
  return persistFits(otherSavedFits(fit))
}

function persistFits(fits: Fit[]): Fit[] {
  // Fits reference garment IDs so combining one photo with several pieces stores it once.
  const photos = new Map<string, Garment>()
  for (const { top, pants } of fits) {
    if (top.art.kind === "photo") photos.set(top.id, top)
    if (pants.art.kind === "photo") photos.set(pants.id, pants)
  }
  const stored = {
    fits: fits.map(({ top, pants }) => [top.id, pants.id]),
    photos: Array.from(photos.values()),
  }
  window.localStorage.setItem(storageKey, JSON.stringify(stored))
  return fits
}
