"use client"
import { FitSaveGlow } from "@/components/fit-save-feedback"
import { EmptyStudio } from "@/components/studio-empty-states"

import { StudioAddItem } from "@/components/studio-add-item"
import { useRouter } from "next/navigation"
import { WorkspaceHeader } from "@/components/workspace-header"
import { useEffect, useRef, useState, type ReactElement } from "react"
import { StudioWorkspace } from "@/components/studio-workspace"
import { StudioImageCacheProvider } from "@/components/studio-image-cache"
import { playStudioSound } from "@/lib/studio-sound"

import type { StudioData } from "@/lib/backend/types"
export function StudioScreen({ data }: { data: StudioData }): ReactElement {
  const [savePulse, setSavePulse] = useState(0)
  const router = useRouter()
  const [headerHidden, setHeaderHidden] = useState(false)
  const hideButton = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (!headerHidden && restoreFocus.current) {
      hideButton.current?.focus()
      restoreFocus.current = false
    }
    if (!headerHidden) return
    function handleEscape(event: KeyboardEvent): void {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector('dialog[open], [role="dialog"][data-open]')
      ) {
        setHeaderHidden(false)
      }
    }
    window.addEventListener("keydown", handleEscape)
    return () => window.removeEventListener("keydown", handleEscape)
  }, [headerHidden])

  function hideHeader(): void {
    playStudioSound("open")
    restoreFocus.current = true
    setHeaderHidden(true)
  }

  function showHeader(): void {
    playStudioSound("fold")
    setHeaderHidden(false)
  }
  return (
    <StudioImageCacheProvider key={data.userId} userId={data.userId}>
      <div className="flex h-dvh flex-col overflow-hidden bg-[#f6f6f4] text-[#262825]">
        <WorkspaceHeader
          activePath="/studio"
          profile={data}
          headerHidden={headerHidden}
          onHide={hideHeader}
          hideButton={hideButton}
        />
        <main aria-label="Outfit studio" className="relative min-h-0 flex-1">
          {savePulse > 0 && <FitSaveGlow key={savePulse} />}
          <div className="mx-auto h-full min-h-0 w-full max-w-[94rem] px-3 py-3 sm:px-8 sm:py-4 lg:px-14 lg:py-5 [@media(max-height:500px)]:py-1.5">
            {data.initialFit ? (
              <StudioWorkspace
                data={{ ...data, initialFit: data.initialFit }}
                onSaveSuccess={() => setSavePulse((n) => n + 1)}
                onShowHeader={headerHidden ? showHeader : undefined}
              />
            ) : (
              <EmptyStudio>
                <StudioAddItem
                  userId={data.userId}
                  uploadTermsAccepted={data.uploadTermsAccepted}
                  resumeJob={data.jobs.find(
                    (j) =>
                      j.kind === "extract" &&
                      !j.reviewed_at &&
                      j.status !== "failed"
                  )}
                  onAdd={() => router.refresh()}
                />
                {headerHidden && (
                  <button onClick={showHeader}>Show studio header</button>
                )}
              </EmptyStudio>
            )}
          </div>
        </main>
      </div>
    </StudioImageCacheProvider>
  )
}
