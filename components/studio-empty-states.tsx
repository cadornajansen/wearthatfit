import type { ReactElement, ReactNode } from "react"

export function EmptyStudio({
  children,
}: {
  children: ReactNode
}): ReactElement {
  return (
    <section className="grid h-full place-content-center justify-items-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">Build your first pair</h1>
      <p>Add a top and a pair of pants to start remixing.</p>
      {children}
    </section>
  )
}

export function WardrobeStartPanel({
  empty,
  children,
}: {
  empty: boolean
  children: ReactNode
}): ReactElement {
  return (
    <div className={empty ? "grid max-w-sm gap-3" : "w-fit"}>
      {empty && (
        <h2 className="text-xl font-semibold tracking-tight">
          Your wardrobe is empty
        </h2>
      )}
      {children}
    </div>
  )
}
