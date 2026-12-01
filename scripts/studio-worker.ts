import { setTimeout as sleep } from "node:timers/promises"
import { processNextJob } from "../lib/backend/process-job.ts"

if (!process.env.OPENAI_API_KEY)
  throw new Error("Configure OPENAI_API_KEY for the worker")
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
      if (!(await processNextJob())) await sleep(2000)
    } catch (error) {
      console.error(
        "Worker queue error",
        error instanceof Error ? error.message : "database unavailable"
      )
      await sleep(5000)
    }
  }
}
await Promise.all(Array.from({ length: 3 }, () => runLane()))
