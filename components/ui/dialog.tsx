"use client"
import { Dialog as Primitive } from "@base-ui/react/dialog"
import type { ReactElement } from "react"

export const Dialog = Primitive.Root
export const DialogTrigger = Primitive.Trigger
export const DialogClose = Primitive.Close
export const DialogTitle = Primitive.Title
export const DialogDescription = Primitive.Description

export function DialogContent({
  children,
  compact = false,
}: Pick<Primitive.Popup.Props, "children"> & {
  compact?: boolean
}): ReactElement {
  return (
    <Primitive.Portal>
      <Primitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
      <Primitive.Popup
        className={`fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-3xl bg-[#fafaf7] text-neutral-900 shadow-2xl transition-[opacity,scale] duration-150 ease-out outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none ${compact ? "w-[min(29rem,calc(100%-1.5rem))] [scrollbar-width:none] p-4 sm:p-5 [@media(max-height:450px)]:py-2" : "w-[min(440px,calc(100%-2rem))] p-5 sm:p-6"}`}
      >
        {children}
      </Primitive.Popup>
    </Primitive.Portal>
  )
}
