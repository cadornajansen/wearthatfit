"use client"
import { DialogSurface } from "@/components/ui/dialog"

import { Dialog } from "@base-ui/react/dialog"
import { ArrowUpRight, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { useRef, useState, type ReactElement, type ReactNode } from "react"

export function StudioEntryLink({
  href = "/studio",
  className,
  children,
}: {
  href?: string
  className?: string
  children: ReactNode
}): ReactElement {
  const trigger = useRef<HTMLAnchorElement>(null)
  const googleLink = useRef<HTMLAnchorElement>(null)
  const [open, setOpen] = useState(false)
  const [checking, setChecking] = useState(false)

  async function enterStudio(): Promise<void> {
    if (checking) return
    setChecking(true)
    try {
      const response = await fetch("/api/auth/session", { cache: "no-store" })
      if (response.ok && (await response.json()).signedIn === false) {
        setOpen(true)
        return
      }
    } catch {
      // Studio checks the session itself if the lightweight check is unavailable.
    } finally {
      setChecking(false)
    }
    if (trigger.current) window.location.assign(href)
  }

  return (
    <>
      <Link
        ref={trigger}
        href={href}
        prefetch={false}
        aria-haspopup="dialog"
        aria-busy={checking}
        className={className}
        onNavigate={(event) => {
          event.preventDefault()
          void enterStudio()
        }}
      >
        {children}
      </Link>
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <SignInSurface
          href={href}
          googleLink={googleLink}
          finalFocus={trigger}
        />
      </Dialog.Root>
    </>
  )
}

export function SignInSurface({
  href = "/studio",
  googleLink,
  finalFocus,
}: {
  href?: string
  googleLink?: React.RefObject<HTMLAnchorElement | null>
  finalFocus?: Dialog.Popup.Props["finalFocus"]
}): ReactElement {
  return (
    <DialogSurface
      backdrop="fixed inset-0 z-100 bg-[#121d32]/35 backdrop-blur-sm transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
      initialFocus={googleLink}
      finalFocus={finalFocus}
      className="fixed top-1/2 left-1/2 z-101 flex aspect-square max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] -translate-1/2 flex-col overflow-y-auto rounded-[1.75rem] border border-white/80 bg-[#faf9f5] p-6 text-[#171917] shadow-2xl shadow-slate-950/25 transition-[scale,opacity] duration-200 ease-out outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none sm:p-7"
    >
      <Dialog.Close
        aria-label="Close sign-in dialog"
        className="absolute top-2 right-2 z-10 grid size-11 cursor-pointer place-items-center rounded-full text-neutral-700 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-blue-700"
      >
        <X size={18} aria-hidden="true" />
      </Dialog.Close>
      <div
        aria-hidden="true"
        className="flex min-h-24 flex-1 items-center justify-center pb-2"
      >
        {[
          ["sunday-knit", "rotate-[-12deg] translate-y-2"],
          ["court-blue", "relative z-1 -translate-y-1"],
          ["field-notes", "rotate-[12deg] translate-y-2"],
        ].map(([photo, position]) => (
          <Image
            key={photo}
            src={"/moods/" + photo + ".webp"}
            alt=""
            width={92}
            height={112}
            sizes="80px"
            className={`-mx-2 h-[clamp(5rem,13dvh,6.8rem)] w-auto rounded-lg border-[3px] border-white object-cover shadow-md ${position}`}
          />
        ))}
      </div>
      <Dialog.Title className="mt-4 text-[2rem] leading-none font-semibold tracking-[-0.06em]">
        Sign in to Studio
      </Dialog.Title>
      <Dialog.Description className="mt-2 max-w-64 text-sm leading-relaxed text-neutral-600">
        Mix pieces from your wardrobe and save your favorite outfits.
      </Dialog.Description>
      <a
        ref={googleLink}
        href={"/auth/google?next=" + encodeURIComponent(href)}
        className="mt-5 flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#1c201e] px-4 text-sm font-medium text-white hover:bg-[#333935] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        Continue with Google <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </DialogSurface>
  )
}
