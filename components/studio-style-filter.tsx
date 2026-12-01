"use client"

import { playStudioSound } from "@/lib/studio-sound"
import { ListFilter } from "lucide-react"
import type { ReactElement } from "react"

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { Style } from "@/lib/studio-wardrobe"

const styles: { value: Style; label: string }[] = [
  { value: "All", label: "All styles" },
  { value: "Streetwear", label: "Streetwear" },
  { value: "Formal", label: "Formal" },
]

export function StudioStyleFilter({
  style,
  onChange,
  available,
}: {
  style: Style
  available: Style[]
  onChange: (style: Style) => void
}): ReactElement {
  return (
    <Select<Style>
      items={styles}
      onOpenChange={(open) => {
        if (open) playStudioSound("filter")
      }}
      value={style}
      onValueChange={(value) => {
        if (value !== null) {
          playStudioSound("choose")
          onChange(value)
        }
      }}
    >
      <SelectTrigger
        aria-label="Filter by style"
        className="min-h-11 gap-2 rounded-xl px-3 max-[399px]:gap-1 max-[399px]:px-2 max-[399px]:text-xs"
      >
        <ListFilter aria-hidden="true" className="max-[399px]:hidden" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        align="end"
        alignItemWithTrigger={false}
        className="motion-reduce:animate-none"
      >
        <SelectGroup>
          {styles.map(({ value, label }) => (
            <SelectItem
              key={value}
              value={value}
              disabled={!available.includes(value)}
              className="min-h-11"
            >
              {label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
