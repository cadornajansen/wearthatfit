"use client"
import { Dialog as Primitive } from "@base-ui/react/dialog"
import { createContext, useContext, type ReactElement } from "react"
import { cn } from "@/lib/utils"

export const Dialog = Primitive.Root
export const DialogTrigger = Primitive.Trigger
export const DialogClose = Primitive.Close
export const DialogTitle = Primitive.Title
export const DialogDescription = Primitive.Description

export function DialogContent({
  children,
  compact = false,
  appearance,
}: Pick<Primitive.Popup.Props, "children"> & {
  compact?: boolean
  appearance?: "invitation"
}): ReactElement {
  return (
    <DialogSurface
      backdrop="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
      className={`fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overscroll-contain rounded-3xl bg-[#fafaf7] text-neutral-900 shadow-2xl transition-[opacity,scale] duration-150 ease-out outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none ${appearance === "invitation" ? "w-[min(25rem,calc(100%-1.5rem))] p-2" : compact ? "w-[min(29rem,calc(100%-1.5rem))] [scrollbar-width:none] p-4 sm:p-5 [@media(max-height:450px)]:py-2" : "w-[min(440px,calc(100%-2rem))] p-5 sm:p-6"}`}
    >
      {children}
    </DialogSurface>
  )
}

export const InlineDialogContext = createContext(false)
export function DialogSurface({
  backdrop,
  className,
  children,
  ...props
}: Pick<Primitive.Popup.Props, "children" | "initialFocus" | "finalFocus"> & {
  backdrop: string
  className: string
}): ReactElement {
  const inline = useContext(InlineDialogContext)
  if (inline)
    return (
      <div
        className={cn(
          className,
          "relative! inset-auto! z-auto! mx-auto max-h-none! max-w-full! translate-none! shadow-none!"
        )}
      >
        {children}
      </div>
    )
  return (
    <Primitive.Portal>
      <Primitive.Backdrop className={backdrop} />
      <Primitive.Popup className={className} {...props}>
        {children}
      </Primitive.Popup>
    </Primitive.Portal>
  )
}
