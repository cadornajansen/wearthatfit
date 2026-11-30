"use client"

import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react"
import { ArrowUpRight, RefreshCw, X } from "lucide-react"
import Image from "next/image"

const wardrobe = [
  {
    type: "top",
    items: [
      "Graphic tee",
      "Cobalt long sleeve",
      "Knit polo",
      "Striped tee",
      "Sage jersey",
    ],
    sheet: "aspect-square bg-[url('/sampayan/tops.webp')] bg-size-[500%_100%]",
  },
  {
    type: "pants",
    items: [
      "Washed jeans",
      "Carpenter jeans",
      "Pleated trousers",
      "Olive cargos",
    ],
    sheet: "aspect-[5/6] bg-[url('/sampayan/pants.webp')] bg-size-[400%_100%]",
  },
] as const

export type StudioLook = readonly [
  (typeof wardrobe)[0]["items"][number],
  (typeof wardrobe)[1]["items"][number],
]
const StudioContext = createContext<((look?: StudioLook) => void) | null>(null)

export function StylePicker({
  look,
  previewPhoto,
  label = "Open studio",
}: {
  look?: StudioLook
  previewPhoto?: string
  label?: string
}): ReactElement {
  const openStudio = useContext(StudioContext)
  if (!openStudio) throw new Error("StylePicker requires StudioProvider")
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => openStudio(look)}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#d6d6da] bg-linear-to-b from-white to-[#f1f1f3] px-3 text-sm font-medium text-neutral-900 shadow-[inset_0_1px_1px_white,0_1px_2px_#18182520] hover:to-[#e9e9ec] focus-visible:outline-2 focus-visible:outline-offset-4 active:shadow-[inset_0_1px_2px_#18182525] sm:px-5"
    >
      {previewPhoto && (
        <Image src={previewPhoto} width={32} height={32} alt="" className="-ml-1 size-8 rounded-full object-cover object-[center_16%]" />
      )}
      {label} <ArrowUpRight size={17} aria-hidden="true" />
    </button>
  )
}

export function StudioProvider({
  children,
}: {
  children: ReactNode
}): ReactElement {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selection, setSelection] = useState([0, 0])

  return (
    <StudioContext.Provider
      value={(look) => {
        if (look)
          setSelection([
            wardrobe[0].items.indexOf(look[0]),
            wardrobe[1].items.indexOf(look[1]),
          ])
        dialog.current?.showModal()
      }}
    >
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="picker-title"
        className="fixed inset-0 m-auto max-h-[90svh] w-[min(92vw,32rem)] overflow-auto rounded-xl border border-neutral-300 bg-[#fffefb] p-6 text-left text-neutral-900 shadow-lg backdrop:bg-black/35"
      >
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id="picker-title" className="text-2xl font-bold tracking-tight">
            Style studio
          </h2>
          <button
            type="button"
            autoFocus
            aria-label="Close outfit picker"
            onClick={() => dialog.current?.close()}
            className="grid size-11 place-items-center rounded-full hover:bg-neutral-100 focus-visible:outline-2"
          >
            <X size={19} />
          </button>
        </div>
        <div className="grid grid-cols-2 items-end gap-3">
          {wardrobe.map((group, slot) => {
            const index = selection[slot]
            return (
              <div key={group.type}>
                <div
                  aria-hidden="true"
                  className={`w-full bg-no-repeat ${group.sheet}`}
                  style={{
                    backgroundPositionX: `${(index * 100) / (group.items.length - 1)}%`,
                  }}
                />
                <p aria-live="polite" className="my-2 text-sm font-semibold">
                  {group.items[index]}
                </p>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded border border-neutral-300 px-3 text-sm hover:bg-white focus-visible:outline-2"
                  onClick={() =>
                    setSelection((current) =>
                      current.map((value, i) =>
                        i === slot ? (value + 1) % group.items.length : value
                      )
                    )
                  }
                >
                  <RefreshCw size={14} aria-hidden="true" /> Swap {group.type}
                </button>
              </div>
            )
          })}
        </div>
      </dialog>
    </StudioContext.Provider>
  )
}
