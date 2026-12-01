"use client"

import { Dialog } from "@base-ui/react/dialog"
import { usePathname, useRouter } from "next/navigation"
import { useState, type ReactElement } from "react"
import { ProfileForm } from "@/components/creator-profile-editor"
import type { ProfileFields } from "@/lib/backend/types"

export function ProfileSetupDialog({
  profile,
  currentHandle,
}: {
  profile: ProfileFields
  currentHandle: string
}): ReactElement {
  const [open, setOpen] = useState(true)
  const router = useRouter()
  const pathname = usePathname()
  function saved(handle: string): void {
    setOpen(false)
    if (pathname === "/u/" + currentHandle && handle !== currentHandle)
      router.replace("/u/" + handle)
    router.refresh()
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[min(24rem,92vw)] -translate-1/2 overflow-y-auto rounded-3xl bg-[#fafaf8] p-6 text-neutral-900 shadow-2xl outline-none data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[scale,opacity] motion-safe:duration-200">
          <Dialog.Title className="text-2xl font-semibold tracking-tight">
            Set up your profile
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-neutral-600">
            Choose the name and handle that appear on your looks.
          </Dialog.Description>
          <ProfileForm
            profile={profile}
            onSaved={saved}
            onCancel={() => setOpen(false)}
            cancelLabel="Later"
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
