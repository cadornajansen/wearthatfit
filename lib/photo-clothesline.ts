export type RackOutfit = { top: string; pants: string }
export type RackLabelVisibility = { top: boolean; pants: boolean }

export type ClotheslineScene = {
  setRunning(running: boolean): void
  remix(): RackOutfit
  dispose(): void
}

type Garment = {
  x: number
  pinX: number
  pinY: number
  scale: number
  tilt: number
}

// Keep the original garment scale and reserve room below the sagging wire for swinging hems.
const stageHeight = 776 * 1.1

// Measurements are in pixels on the 1586 × 776 reference stage. Each pin
// position marks where the photographed pegs meet the wire inside its cell.
const rows = [
  {
    file: "tops",
    cellHeight: 400,
    period: 1610,
    speed: -29,
    wireY: 32,
    sag: 53,
    garments: [
      { x: 151, pinX: 200, pinY: 32, scale: 0.92, tilt: 0 },
      { x: 474, pinX: 200, pinY: 32, scale: 0.88, tilt: 0 },
      { x: 788, pinX: 200, pinY: 32, scale: 0.9, tilt: 0 },
      { x: 1110, pinX: 200, pinY: 33, scale: 0.88, tilt: 0 },
      { x: 1436, pinX: 200, pinY: 32, scale: 0.95, tilt: 0 },
    ],
  },
  {
    file: "pants",
    cellHeight: 480,
    period: 1490,
    speed: 24,
    wireY: 381,
    sag: 46,
    garments: [
      { x: 258, pinX: 200, pinY: 47, scale: 1 / 1.09, tilt: 0.095 },
      { x: 623, pinX: 200, pinY: 47, scale: 1 / 1.09, tilt: 0.014 },
      { x: 977.5, pinX: 200, pinY: 47, scale: 1 / 1.09, tilt: -0.016 },
      { x: 1354.5, pinX: 200, pinY: 47, scale: 1 / 1.09, tilt: -0.08 },
    ],
  },
] satisfies {
  file: string
  cellHeight: number
  period: number
  speed: number
  wireY: number
  sag: number
  garments: Garment[]
}[]

async function loadSheet(name: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = `/sampayan/${name}.webp`
  await image.decode()
  return image
}

type Point = { x: number; y: number }

// Map one source triangle onto the three displaced corners of the fabric.
// Slight overlap covers antialiased edges without exposing the next atlas cell.
function paintTriangle(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  sourceX: number,
  height: number,
  x: number,
  y: number,
  dx: number,
  dy: number,
  a: Point,
  b: Point,
  c: Point,
  overlap: number
): void {
  const xx = (b.x - a.x) / dx,
    xy = (b.y - a.y) / dx
  const yx = (c.x - a.x) / dy,
    yy = (c.y - a.y) / dy
  const sx = Math.sign(dx) * overlap,
    sy = Math.sign(dy) * overlap
  const left = Math.max(0, Math.min(x, x + dx) - overlap)
  const top = Math.max(0, Math.min(y, y + dy) - overlap)
  const w = Math.min(400, Math.max(x, x + dx) + overlap) - left
  const h = Math.min(height, Math.max(y, y + dy) + overlap) - top
  ctx.save()
  ctx.transform(xx, xy, yx, yy, a.x - xx * x - yx * y, a.y - xy * x - yy * y)
  ctx.beginPath()
  ctx.moveTo(x - sx, y - sy)
  ctx.lineTo(x + dx + 3 * sx, y - sy)
  ctx.lineTo(x - sx, y + dy + 3 * sy)
  ctx.closePath()
  ctx.clip()
  ctx.drawImage(image, sourceX + left, top, w, h, left, top, w, h)
  ctx.restore()
}

function drawCloth(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  index: number,
  cellHeight: number,
  pinY: number,
  offset: number,
  overlap: number,
  time: number,
  denim: boolean
): void {
  const fixed = pinY + 22
  const sourceX = index * 400
  ctx.drawImage(
    image,
    sourceX,
    0,
    400,
    fixed + overlap,
    0,
    0,
    400,
    fixed + overlap
  )
  const columns = 4,
    bands = 6
  const dx = 400 / columns,
    dy = (cellHeight - fixed) / bands
  const phase = time * (denim ? 1.4 : 2.25) + index * 1.78
  const amplitude = denim ? 6 : 14
  let upper: Point[] = []
  for (let row = 0; row <= bands; row++) {
    const v = row / bands
    const free = v * v * (3 - 2 * v)
    const lower: Point[] = []
    for (let col = 0; col <= columns; col++) {
      const u = col / columns
      const ripple = phase - v * 3.9 + u * 4.6
      lower.push({
        x: col * dx + free * (offset + amplitude * Math.sin(ripple)),
        y:
          fixed +
          row * dy +
          free * amplitude * 0.57 * Math.cos(ripple + u * 1.7),
      })
    }
    if (row > 0) {
      for (let col = 0; col < columns; col++) {
        const x = col * dx,
          y = fixed + (row - 1) * dy
        paintTriangle(
          ctx,
          image,
          sourceX,
          cellHeight,
          x,
          y,
          dx,
          dy,
          upper[col],
          upper[col + 1],
          lower[col],
          overlap
        )
        paintTriangle(
          ctx,
          image,
          sourceX,
          cellHeight,
          x + dx,
          y + dy,
          -dx,
          -dy,
          lower[col + 1],
          lower[col],
          upper[col + 1],
          overlap
        )
      }
    }
    upper = lower
  }
}

function drawWire(
  ctx: CanvasRenderingContext2D,
  width: number,
  heightAt: (x: number) => number
): void {
  ctx.save()
  ctx.beginPath()
  for (let x = 0; x < width; x += 12) {
    if (x === 0) ctx.moveTo(x, heightAt(x))
    else ctx.lineTo(x, heightAt(x))
  }
  ctx.lineTo(width, heightAt(width))
  ctx.strokeStyle = "#77746e"
  ctx.lineWidth = 2.8
  ctx.stroke()
  ctx.translate(0, -0.6)
  ctx.strokeStyle = "#bab8ae"
  ctx.lineWidth = 1
  ctx.setLineDash([3.5, 1.8])
  ctx.stroke()
  ctx.restore()
}

export async function createPhotoClothesline(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
  onLabelVisibility: (visibility: RackLabelVisibility) => void,
): Promise<ClotheslineScene> {
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas unavailable")
  const sheets = await Promise.all(rows.map((row) => loadSheet(row.file)))
  signal.throwIfAborted()
  const springs = rows.map((row) =>
    row.garments.map(() => ({ offset: 0, velocity: 0 }))
  )
  let width = 1586
  let pixelScale = 1
  let time = 0
  let previous: number | null = null
  let frame = 0
  let running = false
  const offsets = rows.map(() => 0)
  const looks = [
    { items: [1, 2], top: "Cobalt long sleeve", pants: "Pleated trousers" },
    { items: [2, 1], top: "Knit polo", pants: "Carpenter jeans" },
    { items: [3, 3], top: "Striped tee", pants: "Olive cargos" },
    { items: [4, 0], top: "Sage jersey", pants: "Washed jeans" },
    { items: [0, 1], top: "Graphic tee", pants: "Carpenter jeans" },
  ]
  let nextLook = 0
  let labelledItems = looks[1].items
  let previousVisibility: RackLabelVisibility = { top: false, pants: false }
  let match: { elapsed: number; start: number[]; distances: number[] } | null =
    null

  function advanceRows(dt: number): void {
    if (!match) {
      rows.forEach((row, i) => {
        offsets[i] += row.speed * dt
      })
      return
    }
    match.elapsed += dt
    const t = Math.min(match.elapsed / 1.25, 1)
    const ease = t * t * (3 - 2 * t)
    for (let i = 0; i < offsets.length; i++) {
      offsets[i] = match.start[i] + match.distances[i] * ease
    }
    if (match.elapsed >= 2.9) match = null
  }

  function draw(dt: number): void {
    if (!ctx) return
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0)
    ctx.clearRect(0, 0, width, stageHeight)
    const visibility = { top: false, pants: false }
    for (const [r, row] of rows.entries()) {
      const sag = row.sag * Math.min(width / 1586, 1)
      const period = row.period
      const travel = (width - 1586) / 2 + offsets[r]
      const centers = row.garments.map((garment) => garment.x + travel)
      const heightAt = (x: number): number => {
        const u = x / width
        const bow = 4 * u * (1 - u)
        // Local tension dips travel with each hanging load. Use the same
        // curve for drawing the cable and locating both clips.
        let load = 0
        for (const center of centers) {
          const distance =
            x - center - Math.round((x - center) / period) * period
          load += 1 / (1 + (distance / 83) ** 2)
        }
        return (
          row.wireY +
          bow *
            (sag +
              load * (r === 0 ? 3.5 : 5) +
              Math.sin(time * 1.1 + u * 7) * 0.9)
        )
      }
      drawWire(ctx, width, heightAt)
      for (const [i, garment] of row.garments.entries()) {
        const spring = springs[r][i]
        // A damped spring integrates wind force and inertia. Denim has
        // less wind response, so it settles sooner than the cotton tops.
        const wind =
          (r === 0 ? 14 : 5.5) *
          (Math.sin(time * 1.65 + i * 1.9) + 0.45 * Math.sin(time * 2.4 + i))
        const subdivisions = Math.ceil(dt * 120)
        for (let sub = 0; sub < subdivisions; sub++) {
          const step = dt / subdivisions
          spring.velocity +=
            (16 * (wind - spring.offset) - 5 * spring.velocity) * step
          spring.offset += spring.velocity * step
        }
        const center = centers[i]
        const padding = 250
        const first = Math.ceil((-padding - center) / row.period)
        const last = Math.floor((width + padding - center) / row.period)
        for (let repeat = first; repeat <= last; repeat++) {
          const x = center + repeat * row.period
          // Both bubble tips point at the middle of their respective wires.
          if (i === labelledItems[r] && Math.abs(x - width / 2) < 130 * garment.scale) {
            visibility[r === 0 ? "top" : "pants"] = true
          }
          const halfPins = 69 * garment.scale
          const leftPin = heightAt(x - halfPins)
          const rightPin = heightAt(x + halfPins)
          const y = (leftPin + rightPin) / 2
          const angle = Math.atan2(rightPin - leftPin, 2 * halfPins)
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(angle - garment.tilt)
          ctx.scale(garment.scale, garment.scale)
          ctx.translate(-garment.pinX, -garment.pinY)
          drawCloth(
            ctx,
            sheets[r],
            i,
            row.cellHeight,
            garment.pinY,
            spring.offset,
            1.4 / (pixelScale * garment.scale),
            time,
            r === 1
          )
          ctx.restore()
        }
      }
    }
    if (visibility.top !== previousVisibility.top || visibility.pants !== previousVisibility.pants) {
      previousVisibility = visibility
      onLabelVisibility(visibility)
    }
  }

  function resize(): void {
    const rect = canvas.getBoundingClientRect()
    const density = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.round(rect.width * density))
    canvas.height = Math.max(1, Math.round(rect.height * density))
    pixelScale = canvas.height / stageHeight
    width = canvas.width / pixelScale
    draw(0)
  }

  function tick(now: number): void {
    if (!running) return
    const dt = previous === null ? 0 : Math.min((now - previous) / 1000, 0.08)
    previous = now
    time += dt
    advanceRows(dt)
    draw(dt)
    frame = requestAnimationFrame(tick)
  }

  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  return {
    remix(): RackOutfit {
      const look = looks[nextLook]
      labelledItems = look.items
      nextLook = (nextLook + 1) % looks.length
      const distances = rows.map((row, i) => {
        const delta = 1586 / 2 - row.garments[look.items[i]].x - offsets[i]
        const direction = Math.sign(row.speed)
        // Choose the next copy of this garment along the usual loop direction.
        return (
          direction *
          ((((direction * delta) % row.period) + row.period) % row.period)
        )
      })
      match = { start: [...offsets], distances, elapsed: 0 }
      if (!running) {
        advanceRows(2.9)
      }
      draw(0)
      return look
    },
    setRunning(next: boolean): void {
      if (running === next) return
      running = next
      previous = null
      if (running) frame = requestAnimationFrame(tick)
      else cancelAnimationFrame(frame)
    },
    dispose(): void {
      running = false
      cancelAnimationFrame(frame)
      observer.disconnect()
    },
  }
}
