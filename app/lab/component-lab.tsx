"use client"

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react"
import { ArrowUpRight } from "lucide-react"
import {
  Dialog,
  DialogTrigger,
  InlineDialogContext,
} from "@/components/ui/dialog"
import { FounderInvitation } from "@/components/founder-welcome"
import { MemberWelcomeContent } from "@/components/member-welcome"
import { SignInSurface } from "@/components/studio-entry-link"
import { PlanSurface } from "@/components/studio-account-controls"
import { ProfileSetupSurface } from "@/components/profile-setup-dialog"
import {
  ItemEditor,
  WardrobeCollection,
  WardrobeEditorSurface,
} from "@/components/wardrobe-collection"
import { StudioServices } from "@/components/studio-services"
import {
  FitSaveButton,
  FitSaveGlow,
  SaveError,
} from "@/components/fit-save-feedback"
import { useSavedFits } from "@/hooks/use-saved-fits"
import { playStudioSound } from "@/lib/studio-sound"
import { GarmentImageState } from "@/components/garment-image"
import {
  ScanDialog,
  ScanTrigger,
  ScanReadyToast,
} from "@/components/studio-add-item"
import { QueueContents } from "@/components/wardrobe-queue"
import {
  EmptyStudio,
  WardrobeStartPanel,
} from "@/components/studio-empty-states"
import { WardrobeStartChoices } from "@/components/wardrobe-start-choices"
import { EmptySavedFits } from "@/components/studio-controls"
import {
  PlannerEntrySummary,
  PlannerFeedback,
} from "@/components/planner-entry-summary"
import { PostGrid } from "@/components/community-feed"
import {
  emptyStudio,
  expiry,
  membership,
  outfit,
  photo,
  profile,
  scanState,
  services,
  type ScanExample,
} from "./fixtures"

const stages: [ScanExample, string][] = [
  ["sending", "Sending photo"],
  ["queued", "Queued"],
  ["reading", "Scanning"],
  ["categorizing", "Categorizing"],
  ["preparing", "Preparing cutouts"],
]
const sectionIds = ["Loading", "Feedback", "Dialogs"] as const
const memberProfile = { handle: profile.handle, displayName: profile.display_name }

function Section({
  name,
  children,
}: {
  name: (typeof sectionIds)[number]
  children: ReactNode
}) {
  return (
    <section id={name.toLowerCase()} className="scroll-mt-6">
      <h2 className="mb-5 border-b border-black/15 pb-3 text-2xl font-semibold tracking-tight">
        {name}
      </h2>
      <div className="grid items-start gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {children}
      </div>
    </section>
  )
}

function Example({
  label,
  children,
  action,
  wide,
}: {
  label: string
  children: ReactNode
  action?: ReactNode
  wide?: boolean
}) {
  return (
    <article className={wide ? "min-w-0 md:col-span-2" : "min-w-0"}>
      <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{label}</h3>
        {action}
      </div>
      <div className="relative isolate min-w-0 rounded-2xl border border-black/10 bg-[#e9eae5] p-3 sm:p-4">
        {children}
      </div>
    </article>
  )
}

function DialogExample({
  label,
  render,
  wide,
  trigger,
}: {
  label: string
  render: (close: () => void) => ReactNode
  wide?: boolean
  trigger?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [visit, setVisit] = useState(0)
  const opener = useRef<HTMLButtonElement>(null)
  const done = () => setOpen(false)
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setVisit((n) => n + 1)
        setOpen(next)
      }}
    >
      <Example
        label={label}
        wide={wide}
        action={
          <DialogTrigger
            ref={opener}
            aria-label={"Open dialog: " + label}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-black/15 px-3 text-xs font-medium hover:bg-white focus-visible:outline-2"
          >
            Open dialog <ArrowUpRight size={13} aria-hidden />
          </DialogTrigger>
        }
      >
        {trigger && <div className="mb-3">{trigger}</div>}
        <div inert>
          <Dialog open={false}>
            <InlineDialogContext.Provider value>
              {render(() => {})}
            </InlineDialogContext.Provider>
          </Dialog>
        </div>
      </Example>
      {/* Keep the popup mounted so its own portal handles focus and exit motion. */}
      <Fragment key={visit}>{render(done)}</Fragment>
    </Dialog>
  )
}

function ScanPreview({
  initial,
  close,
}: {
  initial: ScanExample
  close: () => void
}) {
  const [stage, setStage] = useState(initial)
  const [photoUrl, setPhotoUrl] = useState("")
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl)
    },
    [photoUrl]
  )
  function reset() {
    setPhotoUrl("")
    setStage("upload")
  }
  return (
    <ScanDialog
      {...scanState(stage)}
      photo={stage === "upload" ? photoUrl : photoUrl || photo}
      onFile={(file) => setPhotoUrl(URL.createObjectURL(file))}
      onAgree={reset}
      onScan={() => setStage("review")}
      onReset={reset}
      onRetry={() => setStage("reading")}
      onCheck={() => setStage("preparing")}
      onFinish={close}
    />
  )
}

function ScanExampleCard({
  stage,
  label,
}: {
  stage: ScanExample
  label: string
}) {
  return (
    <DialogExample
      label={label}
      trigger={<ScanTrigger {...scanState(stage)} />}
      render={(close) => <ScanPreview initial={stage} close={close} />}
    />
  )
}

function ToastExample() {
  const [visible, setVisible] = useState(true)
  const [open, setOpen] = useState(false)
  return (
    <Example label="Scan complete notification">
      <div className="flex min-h-16 items-center [&_aside]:static [&_aside]:m-0 [&_aside]:max-w-full">
        {visible ? (
          <ScanReadyToast
            onReview={() => setOpen(true)}
            onDismiss={() => setVisible(false)}
          />
        ) : (
          <button
            onClick={() => setVisible(true)}
            className="rounded-full bg-white px-4 py-2 text-sm"
          >
            Replay notification
          </button>
        )}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <ScanPreview initial="review" close={() => setOpen(false)} />
      </Dialog>
    </Example>
  )
}

function FitSavePreview(): ReactElement {
  const [pulse, setPulse] = useState(0)
  const saves = useSavedFits([], ({ kind }) => {
    playStudioSound(kind === "save" ? "save" : "remove")
    if (kind === "save") setPulse((value) => value + 1)
  })
  return (
    <div className="relative overflow-hidden rounded-xl bg-[#232421] p-5">
      {pulse > 0 && <FitSaveGlow key={pulse} />}
      <FitSaveButton
        state={saves.stateFor(outfit, null)}
        onClick={() => saves.toggle(outfit, null)}
      />
      {saves.failures.map(({ change, reason }) => (
        <SaveError
          key={change.key}
          text={reason}
          retry={() => saves.retry(change)}
        />
      ))}
    </div>
  )
}

function FitSaveExample(): ReactElement {
  const failNext = useRef<HTMLInputElement>(null)
  return (
    <Example label="Save and unsave a fit">
      <StudioServices.Provider
        value={{
          ...services,
          async studioAction<T>(action: string): Promise<T> {
            await new Promise((resolve) => setTimeout(resolve, 700))
            if (failNext.current?.checked) {
              failNext.current.checked = false
              throw new Error("The fit could not be updated.")
            }
            return (action === "save" ? { id: outfit.id } : { ok: true }) as T
          },
        }}
      >
        <FitSavePreview />
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input ref={failNext} type="checkbox" /> Fail next request
        </label>
      </StudioServices.Provider>
    </Example>
  )
}

export function ComponentLab(): ReactElement {
  return (
    <StudioServices.Provider value={services}>
      <main
        className="min-h-dvh bg-[#f7f7f4] text-[#262823]"
        onClickCapture={(event) => {
          // Links remain visually authentic. Keep OAuth, Studio, and checkout navigation inside this preview.
          if (
            event.target instanceof Element &&
            event.target.closest("a")?.getAttribute("href")?.startsWith("/")
          )
            event.preventDefault()
        }}
      >
        <div className="mx-auto max-w-[100rem] px-4 pb-16 sm:px-8 lg:px-12">
          <header className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-8">
            <h1 className="text-4xl font-semibold tracking-[-.065em] sm:text-5xl">
              Component lab
            </h1>
            <nav
              aria-label="Lab sections"
              className="flex gap-1 rounded-full border border-black/10 bg-white p-1"
            >
              {sectionIds.map((name) => (
                <a
                  key={name}
                  href={"#" + name.toLowerCase()}
                  className="rounded-full px-3 py-2 text-xs font-semibold hover:bg-[#e5fa70]"
                >
                  {name}
                </a>
              ))}
            </nav>
          </header>
          <div className="space-y-12">
            <Section name="Loading">
              <Example label="Garment images">
                <div className="grid grid-cols-2 gap-2">
                  {(["top", "pants"] as const).map((slot) => (
                    <div
                      key={slot}
                      className="relative grid h-28 place-items-center rounded-xl bg-white"
                      aria-label={slot + " image loading"}
                    >
                      <GarmentImageState slot={slot} status="loading" />
                    </div>
                  ))}
                </div>
              </Example>
              <Example label="Wardrobe queue">
                <QueueContents
                  jobs={[scanState("queued").job, scanState("preparing").job]}
                  onFinish={() => {}}
                />
              </Example>
              {stages.map(([stage, label]) => (
                <ScanExampleCard key={stage} stage={stage} label={label} />
              ))}
              <Example label="Importing wardrobe samples">
                <WardrobeStartChoices
                  starter={{
                    error: "",
                    pending: "samples",
                    choose: async () => {},
                  }}
                />
              </Example>
              <DialogExample
                label="Loading plan"
                render={() => <PlanSurface membership={null} failed={false} />}
              />
            </Section>
            <Section name="Feedback">
              <FitSaveExample />
              <Example label="Image unavailable">
                <div className="grid h-24 place-items-center rounded-xl bg-white">
                  <GarmentImageState slot="top" status="error" />
                </div>
              </Example>
              <ToastExample />
              <ScanExampleCard stage="failed" label="Scan failed" />
              <ScanExampleCard stage="paused" label="Scan interrupted" />
              <DialogExample
                label="Plan unavailable"
                render={() => <PlanSurface membership={null} failed />}
              />
              <Example label="Queue clear">
                <QueueContents jobs={[]} onFinish={() => {}} />
              </Example>
              <Example label="Empty Studio">
                <div inert>
                  <EmptyStudio>
                    <Dialog>
                      <ScanTrigger {...scanState("upload")} />
                    </Dialog>
                  </EmptyStudio>
                </div>
              </Example>
              <Example label="First wardrobe visit">
                <div inert>
                  <WardrobeStartPanel empty>
                    <WardrobeStartChoices
                      starter={{
                        error: "",
                        pending: null,
                        choose: async () => {},
                      }}
                      uploadButton={
                        <Dialog>
                          <ScanTrigger
                            {...scanState("upload")}
                            idleLabel="Upload my first photo"
                          />
                        </Dialog>
                      }
                    />
                  </WardrobeStartPanel>
                </div>
              </Example>
              <Example label="Empty wardrobe sections">
                <WardrobeCollection data={emptyStudio} favoritesOnly={false} />
              </Example>
              <Example label="Empty favorites">
                <WardrobeCollection data={emptyStudio} favoritesOnly />
              </Example>
              <Example label="Empty saved fits">
                <div className="rounded-xl bg-[#191a18]">
                  <EmptySavedFits />
                </div>
              </Example>
              <Example label="Empty planner day">
                <PlannerEntrySummary />
              </Example>
              <Example label="Planner save error">
                <PlannerFeedback
                  notice
                  emptyLibrary={false}
                  emptyWeek={false}
                />
              </Example>
              <Example label="Planner without saved outfits">
                <PlannerFeedback
                  notice={false}
                  emptyLibrary
                  emptyWeek={false}
                />
              </Example>
              <Example label="Empty planner week">
                <PlannerFeedback
                  notice={false}
                  emptyLibrary={false}
                  emptyWeek
                />
              </Example>
              <Example label="Empty Discover feed">
                <PostGrid posts={[]} />
              </Example>
              <DialogExample
                label="Wardrobe setup error"
                render={(close) => (
                  <ProfileSetupSurface
                    fields={null}
                    starter={{
                      error: "Couldn’t import your sample pieces. Try again.",
                      pending: null,
                      choose: async () => close(),
                    }}
                    dismiss={close}
                    saved={close}
                  />
                )}
              />
            </Section>
            <Section name="Dialogs">
              <DialogExample
                label="Sign in to Studio"
                render={() => <SignInSurface />}
              />
              <DialogExample
                label="Set up profile"
                render={(close) => (
                  <ProfileSetupSurface
                    fields={profile}
                    starter={{
                      error: "",
                      pending: null,
                      choose: async () => close(),
                    }}
                    dismiss={close}
                    saved={close}
                  />
                )}
              />
              <DialogExample
                label="Start wardrobe"
                render={(close) => (
                  <ProfileSetupSurface
                    fields={null}
                    starter={{
                      error: "",
                      pending: null,
                      choose: async () => close(),
                    }}
                    dismiss={close}
                    saved={close}
                  />
                )}
              />
              <ScanExampleCard stage="agreement" label="Upload consent" />
              <ScanExampleCard stage="upload" label="Add item" />
              <ScanExampleCard stage="review" label="Review pieces" />
              {(["garment", "outfit", "share", "delete"] as const).map(
                (view) => (
                  <DialogExample
                    key={view}
                    label={
                      {
                        garment: "Edit garment",
                        outfit: "Edit outfit",
                        share: "Share outfit",
                        delete: "Confirm deletion",
                      }[view]
                    }
                    render={(close) => (
                      <WardrobeEditorSurface>
                        <ItemEditor
                          item={view === "garment" ? outfit.top : outfit}
                          initialView={
                            view === "share" || view === "delete"
                              ? view
                              : undefined
                          }
                          jobs={[]}
                          onSaved={close}
                        />
                      </WardrobeEditorSurface>
                    )}
                  />
                )
              )}
              <DialogExample
                label="Founder Pass welcome"
                render={(close) => (
                  <FounderInvitation
                    displayName={profile.display_name}
                    expiry={expiry}
                    onContinue={close}
                  />
                )}
              />
              <DialogExample
                label="Founder Pass membership"
                render={() => (
                  <PlanSurface
                    membership={membership("pro", true)}
                    failed={false}
                    profile={memberProfile}
                  />
                )}
              />
              {(["pro", "influencer"] as const).map((level) => (
                <DialogExample
                  key={level}
                  label={level === "pro" ? "Pro purchase welcome" : "Influencer purchase welcome"}
                  render={() => <MemberWelcomeContent member={{ ...memberProfile, level }} />}
                />
              ))}
              {(["free", "pro", "influencer"] as const).map((tier) => (
                <DialogExample
                  key={tier}
                  wide
                  label={
                    tier === "free"
                      ? "Upgrade"
                      : tier === "pro"
                        ? "Pro membership"
                        : "Influencer membership"
                  }
                  render={() => (
                    <PlanSurface
                      membership={membership(tier)}
                      failed={false}
                      profile={memberProfile}
                    />
                  )}
                />
              ))}
            </Section>
          </div>
        </div>
      </main>
    </StudioServices.Provider>
  )
}
