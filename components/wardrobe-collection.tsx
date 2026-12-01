"use client"
import { useStudioServices } from "@/components/studio-services"
import { DialogSurface } from "@/components/ui/dialog"
import { Dialog } from "@base-ui/react/dialog"
import { Heart, Pencil, X, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  useId,
  useRef,
  useState,
  useTransition,
  type ReactElement,
} from "react"
import { GarmentArt } from "@/components/studio-rack"
import { OutfitTools } from "@/components/outfit-tools"
import { WardrobeIcon, type WardrobeIconName } from "@/components/wardrobe-icon"
import { studioAction, message } from "@/lib/studio-client"
import type { Garment } from "@/lib/studio-wardrobe"
import type { SavedOutfit, StudioData, StudioJob } from "@/lib/backend/types"

type Item = Garment | SavedOutfit
function itemName(item: Item): string {
  return "top" in item ? item.title : item.name
}
function fields(item: Item) {
  return { id: item.id, kind: "top" in item ? "outfit" : "garment" }
}
function Artwork({ item }: { item: Item }): ReactElement {
  return "top" in item ? (
    <>
      <GarmentArt
        garment={item.top}
        className="relative z-10 -mb-[6%] w-[52%]"
      />
      <GarmentArt garment={item.pants} className="w-[54%]" />
    </>
  ) : (
    <GarmentArt garment={item} className="w-4/5" />
  )
}

const iconButton =
  "grid size-9 place-items-center rounded-full bg-white/95 text-neutral-700 shadow-[0_1px_5px_#0002] hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2"
const reveal =
  "[@media(hover:hover)_and_(pointer:fine)]:pointer-events-none [@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 motion-safe:transition-opacity"

function WardrobeCard({
  item,
  onEdit,
  onUnfavorite,
}: {
  item: Item
  onEdit: (item: Item, trigger: HTMLButtonElement) => void
  onUnfavorite: (id: string) => void
}): ReactElement {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState("")
  const name = itemName(item)
  function toggle(): void {
    start(async () => {
      setError("")
      try {
        await studioAction("favorite", {
          ...fields(item),
          favorite: !item.favorite,
        })
        if (item.favorite) onUnfavorite(item.id)
        start(() => router.refresh())
      } catch (cause) {
        setError(message(cause))
      }
    })
  }
  return (
    <li className="group relative min-w-0">
      <button
        type="button"
        data-wardrobe-card={item.id}
        className="block w-full rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-4"
        aria-haspopup="dialog"
        onClick={(e) => onEdit(item, e.currentTarget)}
      >
        <span className="isolate block aspect-[4/5] overflow-hidden rounded-2xl bg-white">
          <span className="flex size-full flex-col items-center justify-center motion-safe:transition-transform motion-safe:duration-[180ms] motion-safe:ease-out motion-safe:group-hover:scale-[1.04]">
            <Artwork item={item} />
          </span>
        </span>
        <span className="mt-2 block text-sm leading-snug font-medium break-words">
          {name}
        </span>
      </button>
      <div className="absolute top-2 right-2 flex gap-1">
        <button
          type="button"
          disabled={pending}
          aria-label={"Favorite " + name}
          aria-pressed={Boolean(item.favorite)}
          onClick={toggle}
          className={iconButton + " " + (item.favorite ? "" : reveal)}
        >
          <Heart size={16} fill={item.favorite ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          aria-label={"Edit " + name}
          aria-haspopup="dialog"
          onClick={(e) => onEdit(item, e.currentTarget)}
          className={iconButton + " " + reveal}
        >
          <Pencil size={15} />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </li>
  )
}

export function ItemEditor({
  item,
  jobs,
  initialView,
  onSaved,
}: {
  item: Item
  jobs: StudioJob[]
  initialView?: "share" | "delete"
  onSaved: (removed: boolean) => void
}): ReactElement {
  const { studioAction } = useStudioServices()
  const [name, setName] = useState(itemName(item))
  const shareId = useId()
  const [confirm, setConfirm] = useState(initialView === "delete")
  const [sharing, setSharing] = useState(initialView === "share")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function submit(remove: boolean): Promise<void> {
    setBusy(true)
    setError("")
    try {
      await studioAction(remove ? "archive" : "rename", {
        ...fields(item),
        name: name.trim(),
      })
      onSaved(remove)
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }
  const actionButton =
    "inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
  return (
    <div className="grid h-[min(29rem,88dvh)] grid-rows-[minmax(0,7fr)_minmax(max-content,3fr)]">
      <Dialog.Title className="sr-only">
        {itemName(item)} wardrobe editor
      </Dialog.Title>
      <div className="relative isolate min-h-0 bg-[#f0f0ed]">
        {"top" in item && (
          <section
            hidden={!sharing}
            aria-label="Share outfit"
            id={shareId}
            className="h-full overflow-y-auto px-5 pt-5 pb-4"
          >
            <h3 className="mb-4 pr-10 text-sm font-semibold">Share outfit</h3>
            <OutfitTools fit={item} jobs={jobs} />
          </section>
        )}
        {!sharing && (
          <div className="flex size-full items-center justify-center overflow-hidden">
            <div className="flex aspect-[4/5] h-[95%] max-w-[88%] flex-col items-center justify-center">
              <Artwork item={item} />
            </div>
          </div>
        )}
        <Dialog.Close
          aria-label="Close editor"
          className={"absolute top-2.5 right-2.5 z-20 " + iconButton}
        >
          <X size={15} />
        </Dialog.Close>
      </div>
      <form
        className="grid content-center gap-2.5 px-4 py-3 text-[11px] leading-tight sm:px-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy && !confirm && name.trim()) void submit(false)
        }}
      >
        <label className="grid gap-1 font-medium">
          Name
          <input
            required
            maxLength={"top" in item ? 125 : 60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="h-8 w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-normal"
          />
        </label>
        {confirm && (
          <p role="status" className="text-neutral-700">
            {"top" in item
              ? "Delete this saved outfit? Its published looks will stay visible."
              : "Remove this piece? Saved outfits will keep their preview."}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            className={
              actionButton + " mr-auto bg-red-700 text-white hover:bg-red-800"
            }
            onClick={() => (confirm ? void submit(true) : setConfirm(true))}
          >
            <Trash2 size={13} /> {confirm ? "Confirm delete" : "Delete"}
          </button>
          {confirm ? (
            <button
              type="button"
              disabled={busy}
              className={actionButton}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
          ) : (
            <>
              {"top" in item && (
                <button
                  type="button"
                  aria-controls={shareId}
                  aria-expanded={sharing}
                  disabled={busy}
                  className={
                    actionButton + " bg-neutral-900 text-white hover:bg-black"
                  }
                  onClick={() => setSharing(!sharing)}
                >
                  {sharing ? "Back" : "Share"}
                </button>
              )}
              <button
                type="submit"
                disabled={busy || !name.trim()}
                className={
                  actionButton + " bg-neutral-900 text-white hover:bg-black"
                }
              >
                Save changes
              </button>
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

export function WardrobeCollection({
  data,
  favoritesOnly,
}: {
  data: StudioData
  favoritesOnly: boolean
}): ReactElement {
  const router = useRouter()
  const [selected, setSelected] = useState<Item | null>(null)
  const [open, setOpen] = useState(false)
  const returnTo = useRef<HTMLElement | null>(null)
  const grid = useRef<HTMLDivElement>(null)
  function nearby(id: string): HTMLElement | null {
    const cards = Array.from(
      grid.current?.querySelectorAll<HTMLButtonElement>(
        "[data-wardrobe-card]"
      ) ?? []
    )
    const i = cards.findIndex((card) => card.dataset.wardrobeCard === id)
    return (
      cards[i + 1] ??
      cards[i - 1] ??
      document.getElementById(
        "wardrobe-tab-" + (favoritesOnly ? "favorites" : "all")
      )
    )
  }
  function edit(item: Item, trigger: HTMLButtonElement): void {
    returnTo.current = trigger
    setSelected(item)
    setOpen(true)
  }
  function saved(removed: boolean): void {
    if (removed && selected) returnTo.current = nearby(selected.id)
    setOpen(false)
    router.refresh()
  }
  const groups: {
    label: string
    icon: WardrobeIconName
    items: Item[]
    empty: string
  }[] = [
    {
      label: "Saved outfits",
      icon: "studio",
      items: data.saved,
      empty: "Save a fit in Studio to see it here.",
    },
    {
      label: "Tops",
      icon: "top",
      items: data.wardrobe.filter((g) => g.slot === "top"),
      empty: "Your tops will appear here.",
    },
    {
      label: "Pants",
      icon: "pants",
      items: data.wardrobe.filter((g) => g.slot === "pants"),
      empty: "Your pants will appear here.",
    },
  ]
  return (
    <div ref={grid} className="grid gap-8">
      {favoritesOnly &&
        !groups.some((group) => group.items.some((item) => item.favorite)) && (
          <p className="py-5 text-sm text-neutral-600">
            Tap the heart on an outfit or piece to keep it here.
          </p>
        )}
      {groups.map((group) => {
        const items = favoritesOnly
          ? group.items.filter((item) => item.favorite)
          : group.items
        if (favoritesOnly && !items.length) return null
        return (
          <section aria-label={group.label} key={group.label}>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold tracking-tight">
              <WardrobeIcon name={group.icon} />
              {group.label}
            </h2>
            {items.length ? (
              <ul className="grid grid-cols-2 items-start gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
                {items.map((item) => (
                  <WardrobeCard
                    key={item.id}
                    item={item}
                    onEdit={edit}
                    onUnfavorite={(id) => {
                      if (favoritesOnly) nearby(id)?.focus()
                    }}
                  />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-neutral-600">{group.empty}</p>
            )}
          </section>
        )
      })}
      <Dialog.Root
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setSelected(null)
        }}
      >
        <WardrobeEditorSurface finalFocus={() => returnTo.current}>
          {selected && (
            <ItemEditor
              key={selected.id}
              item={selected}
              jobs={data.jobs}
              onSaved={saved}
            />
          )}
        </WardrobeEditorSurface>
      </Dialog.Root>
    </div>
  )
}

export function WardrobeEditorSurface({
  children,
  finalFocus,
}: {
  children: React.ReactNode
  finalFocus?: Dialog.Popup.Props["finalFocus"]
}): ReactElement {
  return (
    <DialogSurface
      backdrop="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] data-ending-style:opacity-0 data-starting-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-200"
      finalFocus={finalFocus}
      className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[min(25rem,92vw)] -translate-1/2 overflow-y-auto rounded-3xl bg-[#fafaf8] text-neutral-900 shadow-2xl outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-safe:transition-[scale,opacity] motion-safe:duration-200"
    >
      {children}
    </DialogSurface>
  )
}
