"use client"

import {
  createContext,
  useEffect,
  useState,
  type ReactElement,
  type ReactNode,
} from "react"
import { StudioImageCache } from "@/lib/studio-image-cache"

export const StudioImageCacheContext = createContext<StudioImageCache | null>(
  null
)

export function StudioImageCacheProvider({
  children,
  userId,
}: {
  children: ReactNode
  userId: string
}): ReactElement {
  const [cache] = useState(() => new StudioImageCache())
  useEffect(() => {
    const clear = () => cache.clear()
    const retry = () => cache.retryErrors()
    const controller = new AbortController()
    let checking = false
    // Another tab can sign out or switch users while this Studio is in the background.
    async function checkAccount(): Promise<void> {
      if (checking || document.visibilityState !== "visible") return
      checking = true
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
          signal: controller.signal,
        })
        if (!response.ok) return
        const session = await response.json()
        if (
          !controller.signal.aborted &&
          (session.userId === null ||
            (typeof session.userId === "string" && session.userId !== userId))
        ) {
          clear()
          window.location.reload()
        }
      } catch {
        // An offline tab can recheck when the connection returns.
      } finally {
        checking = false
      }
    }
    // A restored document may belong to a session that signed out in the meantime.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener("pagehide", clear)
    window.addEventListener("pageshow", restore)
    window.addEventListener("online", retry)
    window.addEventListener("online", checkAccount)
    window.addEventListener("focus", checkAccount)
    document.addEventListener("visibilitychange", checkAccount)
    return () => {
      controller.abort()
      window.removeEventListener("pagehide", clear)
      window.removeEventListener("pageshow", restore)
      window.removeEventListener("online", retry)
      window.removeEventListener("online", checkAccount)
      window.removeEventListener("focus", checkAccount)
      document.removeEventListener("visibilitychange", checkAccount)
      clear()
    }
  }, [cache, userId])
  return (
    <StudioImageCacheContext.Provider value={cache}>
      {children}
    </StudioImageCacheContext.Provider>
  )
}
