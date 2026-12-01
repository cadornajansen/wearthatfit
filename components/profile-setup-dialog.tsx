"use client"

import { usePathname, useRouter } from "next/navigation"
import { useState, type ReactElement } from "react"
import { ProfileForm } from "@/components/creator-profile-editor"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  useWardrobeStart,
  WardrobeStartChoices,
} from "@/components/wardrobe-start-choices"
import type { WorkspaceProfile } from "@/lib/backend/types"

export function ProfileSetupDialog({
  profile,
}: {
  profile: WorkspaceProfile
}): ReactElement | null {
  const [open, setOpen] = useState(true)
  const [profileSaved, setProfileSaved] = useState(false)
  const router = useRouter()
  const pathname = usePathname()
  const starter = useWardrobeStart((choice) => {
    setOpen(false)
    if (choice === "skip") router.refresh()
  })
  const fields = profileSaved ? null : profile.setup

  function saved(handle: string): void {
    if (pathname === "/u/" + profile.handle && handle !== profile.handle) {
      window.location.replace("/u/" + handle)
      return
    }
    setProfileSaved(true)
    router.refresh()
  }

  function dismiss(): void {
    if (fields) setOpen(false)
    else void starter.choose("skip")
  }

  if (!fields && !profile.wardrobeOnboardingPending) return null
  return (
    <Dialog
      key={fields ? "profile" : "wardrobe"}
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) dismiss()
      }}
    >
      <ProfileSetupSurface
        fields={fields}
        starter={starter}
        saved={saved}
        dismiss={dismiss}
      />
    </Dialog>
  )
}

export function ProfileSetupSurface({
  fields,
  starter,
  saved,
  dismiss,
}: {
  fields: WorkspaceProfile["setup"]
  starter: ReturnType<typeof useWardrobeStart>
  saved: (handle: string) => void
  dismiss: () => void
}): ReactElement {
  return (
    <DialogContent>
      {fields ? (
        <>
          <DialogTitle className="text-2xl font-semibold tracking-tight">
            Set up your profile
          </DialogTitle>
          <DialogDescription className="mt-1 text-sm text-neutral-600">
            Choose the name and handle that appear on your looks.
          </DialogDescription>
          <ProfileForm
            profile={fields}
            onSaved={saved}
            onCancel={dismiss}
            cancelLabel="Later"
          />
        </>
      ) : (
        <>
          <DialogTitle className="text-2xl leading-tight font-semibold tracking-tight">
            How would you like to start your wardrobe?
          </DialogTitle>
          <DialogDescription className="mt-2 mb-5 text-sm text-neutral-600">
            Review pieces from your own photo or try a sample outfit in Studio.
          </DialogDescription>
          <WardrobeStartChoices starter={starter} />
          <button
            type="button"
            onClick={dismiss}
            disabled={starter.pending !== null}
            className="mt-3 min-h-11 w-full rounded-full text-sm font-medium text-neutral-700 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
          >
            Skip for now
          </button>
        </>
      )}
    </DialogContent>
  )
}
