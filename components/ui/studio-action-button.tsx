import type { ComponentPropsWithRef, ReactElement } from "react"
import { cn } from "@/lib/utils"

export function StudioActionButton({
  className,
  ...props
}: ComponentPropsWithRef<"button">): ReactElement {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#20211e] bg-[linear-gradient(120deg,#ffffff08,transparent_50%),linear-gradient(#41423f,#292a27_49%,#242522_51%,#191a18)] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_#747570,inset_0_-1px_0_#121310,0_2px_3px_#0002] enabled:hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#245be0] enabled:active:translate-y-px enabled:active:shadow-[inset_0_2px_4px_#0009] disabled:opacity-55 motion-safe:transition-[filter,box-shadow,translate] motion-safe:duration-[160ms] motion-safe:ease-in-out",
        className
      )}
    />
  )
}
