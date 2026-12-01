import Link from "next/link"
import Image from "next/image"
import { LockKeyhole } from "lucide-react"
import type { ReactElement } from "react"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { requireViewer } from "@/lib/backend/auth"
import { studioPlan } from "@/lib/backend/plans"
import { checked, database, uuid } from "@/lib/backend/store"
import { workspaceProfile } from "@/lib/backend/studio"
import { WorkspaceHeader } from "@/components/workspace-header"

export const metadata = { title: "Outfit planner", robots: { index: false } }

const path = "/planner"
const dayMs = 86400000
function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10)
}
function validDay(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    dateKey(new Date(value)) === value
  )
}
async function planDay(form: FormData): Promise<void> {
  "use server"
  const user = await requireViewer(path)
  const day = form.get("day"),
    outfit = form.get("outfit")
  if (!validDay(day) || !uuid(outfit)) redirect(path + "?notice=invalid")
  const { error } = await database().rpc("set_outfit_day", {
    p_owner: user.id,
    p_day: day,
    p_outfit: outfit,
    p_worn: form.get("action") === "worn",
  })
  revalidatePath(path)
  redirect(path + "?week=" + day + (error ? "&notice=changed" : ""))
}

function PlannerPreview(): ReactElement {
  const sample = [
    ["Mon", "Sunday knit", "sunday-knit"],
    ["Tue", "Court blue", "court-blue"],
    ["Wed", "Field notes", "field-notes"],
    ["Thu", "Sunday knit", "sunday-knit"],
  ]
  return (
    <section className="relative isolate my-7 grid min-h-80 place-items-center overflow-hidden rounded-3xl border border-black/10 bg-white p-5">
      <div
        aria-hidden="true"
        inert
        className="pointer-events-none absolute inset-3 -z-10 grid grid-cols-4 gap-2 opacity-45 blur-[3px] select-none"
      >
        {sample.map(([day, title, photo]) => (
          <div
            key={day}
            className="space-y-2 rounded-xl bg-neutral-100 p-2 text-center"
          >
            <div className="font-semibold">{day}</div>
            <div className="relative h-40 overflow-hidden rounded-lg sm:h-52">
              <Image
                src={"/moods/" + photo + ".webp"}
                alt=""
                fill
                sizes="(max-width: 768px) 25vw, 180px"
                className="object-cover"
              />
            </div>
            <div className="text-sm">{title}</div>
          </div>
        ))}
      </div>
      <div className="max-w-xs rounded-2xl bg-white/95 p-6 text-center shadow-lg">
        <LockKeyhole
          size={20}
          aria-hidden="true"
          className="mx-auto mb-3 text-[#3356a3]"
        />
        <h2 className="text-2xl leading-tight font-semibold tracking-tight">
          Plan your week with Pro
        </h2>
        <p className="mt-2 text-sm text-neutral-600">
          Schedule your saved outfits and keep a record of what you wore.
        </p>
        <Link
          href="/pricing?tier=pro"
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-[#335fd2] px-5 text-sm font-semibold text-white hover:bg-[#294fae] focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Upgrade to Pro
        </Link>
      </div>
    </section>
  )
}

export default async function Planner({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; notice?: string }>
}): Promise<ReactElement> {
  const query = await searchParams
  const week = validDay(query.week) ? query.week : undefined
  const user = await requireViewer(week ? path + "?week=" + week : path)
  const db = database()
  const [profile, plan] = await Promise.all([
    workspaceProfile(user),
    studioPlan(user.id),
  ])
  // Open the last saved week for someone returning after a downgrade.
  const lastSavedDay: string | undefined = plan.pro
    ? undefined
    : checked(
        await db
          .from("outfit_days")
          .select("day")
          .eq("owner_id", user.id)
          .order("day", { ascending: false })
          .limit(1)
      )[0]?.day
  const showWeek = plan.pro || Boolean(lastSavedDay)
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date())
  const reference = new Date(week ?? lastSavedDay ?? today)
  const monday = reference.getTime() - ((reference.getUTCDay() + 6) % 7) * dayMs
  const offset = (n: number) => dateKey(new Date(monday + n * dayMs))
  const [options, entries] = await Promise.all([
    plan.pro
      ? db
          .from("outfits")
          .select("id,title")
          .eq("owner_id", user.id)
          .eq("archived", false)
          .order("title")
      : { data: [], error: null },
    showWeek
      ? db
          .from("outfit_days")
          .select("day,outfit_id,worn,outfits!inner(title)")
          .eq("owner_id", user.id)
          .gte("day", offset(0))
          .lte("day", offset(6))
      : { data: [], error: null },
  ])
  const outfits = checked(options)
  const days = checked(entries) as unknown as {
    day: string
    outfit_id: string
    worn: boolean
    outfits: { title: string }
  }[]
  return (
    <div className="min-h-dvh bg-[#f6f6f4] text-neutral-900">
      <WorkspaceHeader profile={profile} activePath="/planner" />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-4xl font-semibold tracking-tight">
          Outfit planner
        </h1>
        {plan.pro ? (
          <p className="mt-2 text-sm text-neutral-600">
            Plan a saved look for each day and mark what you wore.
          </p>
        ) : (
          <PlannerPreview />
        )}
        {!plan.pro && lastSavedDay && (
          <h2 className="mt-9 text-2xl font-semibold tracking-tight">
            Your planner history
          </h2>
        )}
        {showWeek && (
          <nav
            aria-label="Planner week"
            className="my-7 flex items-center justify-between"
          >
            <Link
              href={path + "?week=" + offset(-7)}
              aria-label="Previous week"
              className="p-2"
            >
              ←
            </Link>
            <strong>Week of {offset(0)}</strong>
            <Link
              href={path + "?week=" + offset(7)}
              aria-label="Next week"
              className="p-2"
            >
              →
            </Link>
          </nav>
        )}
        {query.notice && (
          <p role="alert" className="mb-3">
            Your change could not be saved. Check the outfit and your plan, then
            try again.
          </p>
        )}
        {plan.pro && !outfits.length && (
          <Link href="/studio" className="underline">
            Save your first outfit in Studio
          </Link>
        )}
        {showWeek && !plan.pro && days.length === 0 && (
          <p className="text-sm text-neutral-600">
            You have no saved outfits in this week.
          </p>
        )}
        {showWeek &&
          Array.from({ length: 7 }, (_, i) => {
            const date = offset(i),
              entry = days.find((d) => d.day === date)
            if (!plan.pro && !entry) return null
            const label = new Intl.DateTimeFormat("en-PH", {
              weekday: "long",
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            }).format(new Date(date))
            return (
              <section key={date} className="border-t border-neutral-300 py-4">
                <h2 className="font-semibold">{label}</h2>
                <p className="mb-2 text-sm text-neutral-600">
                  {entry
                    ? entry.outfits.title + (entry.worn ? " · Worn" : "")
                    : "No outfit planned"}
                </p>
                {plan.pro && outfits.length > 0 && (
                  <form action={planDay} className="flex flex-wrap gap-2">
                    <input type="hidden" name="day" value={date} />
                    <select
                      key={entry?.outfit_id ?? date}
                      name="outfit"
                      aria-label={"Outfit for " + label}
                      defaultValue={
                        outfits.some((o) => o.id === entry?.outfit_id)
                          ? entry?.outfit_id
                          : ""
                      }
                      required
                      className="min-h-10 max-w-full rounded-lg border bg-white px-2 text-sm"
                    >
                      <option value="" disabled>
                        Choose a saved outfit
                      </option>
                      {outfits.map((o) => (
                        <option value={o.id} key={o.id}>
                          {o.title}
                        </option>
                      ))}
                    </select>
                    <button className="rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white">
                      {entry ? "Swap outfit" : "Plan outfit"}
                    </button>
                  </form>
                )}
                {plan.pro && entry && !entry.worn && date <= today && (
                  <form action={planDay} className="mt-2">
                    <input type="hidden" name="day" value={date} />
                    <input
                      type="hidden"
                      name="outfit"
                      value={entry.outfit_id}
                    />
                    <button
                      name="action"
                      value="worn"
                      className="min-h-10 text-sm underline"
                    >
                      Wore this
                    </button>
                  </form>
                )}
              </section>
            )
          })}
      </main>
    </div>
  )
}
