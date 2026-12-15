import { setTimeout as sleep } from "node:timers/promises"
import {
  processNextJob,
  processNextSidePreview,
} from "../lib/backend/process-job.ts"
import { sideViewsEnabled } from "../lib/backend/side-views.ts"

if (!process.env.OPENAI_API_KEY)
  throw new Error("Configure OPENAI_API_KEY for the worker")
const hangersOnly = process.argv.includes("--hangers")
if (hangersOnly && !sideViewsEnabled())
  throw new Error("Enable side views and set the daily and per-piece limits.")
const processNext = hangersOnly ? processNextSidePreview : processNextJob
let stopping = false
process.on("SIGTERM", () => {
  stopping = true
})
process.on("SIGINT", () => {
  stopping = true
})

async function runLane(): Promise<void> {
  while (!stopping) {
    try {
      if (!(await processNext())) await sleep(hangersOnly ? 8000 : 2000)
    } catch (error) {
      console.error(
        "Worker queue error",
        error instanceof Error ? error.message : "database unavailable"
      )
      await sleep(5000)
    }
  }
}
await Promise.all(Array.from({ length: hangersOnly ? 1 : 3 }, () => runLane()))
