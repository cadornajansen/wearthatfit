"use client"

import { useEffect, useSyncExternalStore } from "react"

const preferenceKey = "wearthat-contest-analytics"
const preferenceEvent = "wearthat-contest-analytics-change"
const scriptId = "ship-or-die-contest-traffic"
const trackerUrl = "https://www.ship-or-die.com/hackathon/verify.js"
const contestSite = "7c8683fc95c9c4f6749ded53e66bd0000353623f"

type Preference = "allow" | "decline"
type Status = Preference | "unavailable" | "privacy-signal" | null
let temporaryPreference: Preference | null = null

function getStatus(): Status {
  const { hostname } = window.location
  if (hostname !== "wearthat.fit" && hostname !== "www.wearthat.fit") {
    return "unavailable"
  }
  if (
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl
  ) {
    return "privacy-signal"
  }
  try {
    const saved = window.localStorage.getItem(preferenceKey)
    return saved === "allow" || saved === "decline" ? saved : null
  } catch {
    return temporaryPreference
  }
}

function subscribe(notify: () => void) {
  window.addEventListener(preferenceEvent, notify)
  window.addEventListener("storage", notify)
  return () => {
    window.removeEventListener(preferenceEvent, notify)
    window.removeEventListener("storage", notify)
  }
}

function usePreference() {
  return useSyncExternalStore(subscribe, getStatus, () => "unavailable")
}

function setPreference(preference: Preference) {
  temporaryPreference = preference
  try {
    window.localStorage.setItem(preferenceKey, preference)
  } catch {
    // Keep the choice for this document if storage is unavailable.
  }
  window.dispatchEvent(new Event(preferenceEvent))
}

export function ContestTraffic() {
  const preference = usePreference()

  useEffect(() => {
    const existing = document.getElementById(scriptId)
    if (preference !== "allow") {
      if (existing) {
        existing.remove()
        // The organizer's script registers document and history listeners.
        // Reload to stop them after consent is withdrawn.
        window.location.reload()
      }
      return
    }
    if (existing) return

    const script = document.createElement("script")
    script.id = scriptId
    script.src = trackerUrl
    script.defer = true
    script.dataset.site = contestSite
    document.head.appendChild(script)
  }, [preference])

  if (preference !== null) return null

  return (
    <aside
      aria-label="Optional contest analytics"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl border border-neutral-300 bg-white p-4 text-sm text-neutral-900 shadow-lg"
    >
      <p>
        WearThatFit uses optional Ship or Die analytics to verify hackathon
        traffic.{" "}
        <a className="underline" href="/privacy#contest-analytics">
          Privacy details
        </a>
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="rounded-md border border-neutral-400 px-3 py-2"
          onClick={() => setPreference("decline")}
        >
          No thanks
        </button>
        <button
          type="button"
          className="rounded-md bg-neutral-900 px-3 py-2 text-white"
          onClick={() => setPreference("allow")}
        >
          Allow analytics
        </button>
      </div>
    </aside>
  )
}

export function ContestTrafficSettings() {
  const preference = usePreference()

  if (preference === "unavailable") return null
  if (preference === "privacy-signal") {
    return (
      <p>
        Contest analytics are off because your browser sends Global Privacy
        Control.
      </p>
    )
  }

  return (
    <p>
      <button
        type="button"
        className="underline"
        onClick={() =>
          setPreference(preference === "allow" ? "decline" : "allow")
        }
      >
        {preference === "allow"
          ? "Turn off contest analytics"
          : "Allow contest analytics"}
      </button>
    </p>
  )
}
