"use client"
import { useStudioServices } from "@/components/studio-services"
import { useState, type FormEvent, type ReactElement } from "react"
import { useRouter } from "next/navigation"
import { message } from "@/lib/studio-client"
import type { ProfileFields } from "@/lib/backend/types"
export function CreatorProfileEditor({
  profile,
  initiallyOpen,
}: {
  profile: ProfileFields
  initiallyOpen: boolean
}): ReactElement {
  const router = useRouter()
  const [editing, setEditing] = useState(initiallyOpen)
  function cancel(): void {
    setEditing(false)
    if (initiallyOpen) router.replace("/u/" + profile.handle, { scroll: false })
  }
  return editing ? (
    <div className="mt-6 border-t border-black/10 pt-2">
      <ProfileForm
        profile={profile}
        onCancel={cancel}
        onSaved={(handle) => {
          setEditing(false)
          router.replace("/u/" + handle)
          router.refresh()
        }}
      />
    </div>
  ) : (
    <button
      className="mt-5 rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white"
      onClick={() => setEditing(true)}
    >
      Edit profile
    </button>
  )
}

export function ProfileForm({
  profile,
  onSaved,
  onCancel,
  cancelLabel = "Cancel",
}: {
  profile: ProfileFields
  onSaved: (handle: string) => void
  onCancel: () => void
  cancelLabel?: string
}): ReactElement {
  const { studioAction, uploadImage } = useStudioServices()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState("")
  async function update(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setNotice("")
    setBusy(true)
    const f = new FormData(e.currentTarget)
    try {
      const file = f.get("avatar")
      const avatar =
        file instanceof File && file.size
          ? await uploadImage(file, "avatar")
          : undefined
      await studioAction("profile", {
        handle: f.get("handle"),
        name: f.get("name"),
        bio: f.get("bio"),
        avatar,
      })
      onSaved(String(f.get("handle")).trim().toLowerCase())
    } catch (e) {
      setNotice(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <form
        onSubmit={update}
        className="mt-5 grid max-w-xl gap-4 [&_input]:min-w-0 [&_input]:rounded-xl [&_input]:border [&_input]:border-black/15 [&_input]:bg-white [&_input]:px-3 [&_input]:py-2.5 [&_label]:grid [&_label]:gap-1.5 [&_label]:text-sm [&_label]:font-medium"
      >
        <label>
          Handle
          <input
            title="3–32 lowercase letters, numbers, or underscores"
            name="handle"
            required
            pattern="[a-z0-9_]{3,32}"
            defaultValue={profile.handle}
          />
        </label>
        <label>
          Display name
          <input
            required
            name="name"
            maxLength={60}
            defaultValue={profile.display_name}
          />
        </label>
        <label>
          Bio
          <input name="bio" maxLength={240} defaultValue={profile.bio} />
        </label>
        <label>
          Profile photo (optional)
          <input
            type="file"
            name="avatar"
            accept="image/png,image/jpeg,image/webp"
          />
        </label>
        <div className="flex gap-3">
          <button
            disabled={busy}
            className="rounded-full bg-neutral-900 px-5 py-2 text-sm font-medium text-white"
          >
            Save profile
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full px-3 py-2 text-sm"
          >
            {cancelLabel}
          </button>
        </div>
      </form>
      <p role="status" className="mt-2 text-sm">
        {notice}
      </p>
    </>
  )
}
