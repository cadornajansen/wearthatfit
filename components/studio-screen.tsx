"use client"

import { StudioAddItem } from "@/components/studio-add-item"
import { useRouter } from "next/navigation"
import { WorkspaceHeader } from "@/components/workspace-header"
import { useEffect, useRef, useState, type ReactElement } from "react"
import { StudioWorkspace } from "@/components/studio-workspace"
import { playStudioSound } from "@/lib/studio-sound"

import type { StudioData } from "@/lib/backend/types"
export function StudioScreen({ data }: { data: StudioData }): ReactElement {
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
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f6f6f4] text-[#262825]">
      <WorkspaceHeader
        activePath="/studio"
        profile={data}
        headerHidden={headerHidden}
        onHide={hideHeader}
        hideButton={hideButton}
      />
      <main
        aria-label="Outfit studio"
        className="mx-auto min-h-0 w-full max-w-[94rem] flex-1 px-3 py-3 sm:px-8 sm:py-4 lg:px-14 lg:py-5 [@media(max-height:500px)]:py-1.5"
      >
        {data.initialFit ? (
          <StudioWorkspace
            data={{ ...data, initialFit: data.initialFit }}
            onShowHeader={headerHidden ? showHeader : undefined}
          />
        ) : (
          <section className="grid h-full place-content-center justify-items-center gap-4 text-center">
            <h1 className="text-2xl font-semibold">Build your first pair</h1>
            <p>Add a top and a pair of pants to start remixing.</p>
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
          </section>
        )}
      </main>
    </div>
  )
}
