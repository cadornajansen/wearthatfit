import { StudioEntryLink } from "@/components/studio-entry-link"
import Image from "next/image"
import { ArrowUpRight } from "lucide-react"
import type { ReactElement } from "react"
export type StudioLook = readonly [string, string]
export function StylePicker({
  look,
  previewPhoto,
  label = "Open studio",
}: {
  look?: StudioLook
  previewPhoto?: string
  label?: string
}): ReactElement {
  return (
    <StudioEntryLink
      href={
        look
          ? "/studio?sample=" + encodeURIComponent(look.join("|"))
          : "/studio"
      }
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6d6da] bg-linear-to-b from-white to-[#f1f1f3] px-3 text-sm font-medium text-neutral-900 shadow-[inset_0_1px_1px_white,0_1px_2px_#18182520] hover:to-[#e9e9ec] focus-visible:outline-2 focus-visible:outline-offset-4 active:shadow-[inset_0_1px_2px_#18182525] sm:px-5"
    >
      {previewPhoto && (
        <Image
          src={previewPhoto}
          width={32}
          height={32}
          alt=""
          className="-ml-1 size-8 rounded-full object-cover object-[center_16%]"
        />
      )}
      {label} <ArrowUpRight size={17} aria-hidden="true" />
    </StudioEntryLink>
  )
}
