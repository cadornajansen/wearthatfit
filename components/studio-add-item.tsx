"use client"

import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactElement,
} from "react"
import { createPortal } from "react-dom"
import {
  Check,
  CircleAlert,
  ImagePlus,
  LoaderCircle,
  Plus,
  X,
} from "lucide-react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { GarmentReview, scanButton } from "@/components/garment-review"
import { GarmentScanProgress } from "@/components/garment-scan-progress"
import { StudioActionButton } from "@/components/ui/studio-action-button"
import {
  message,
  readResponse,
  studioAction,
  uploadImage,
} from "@/lib/studio-client"
import { playStudioSound } from "@/lib/studio-sound"
import type { StudioJob } from "@/lib/backend/types"
import type { Garment } from "@/lib/studio-wardrobe"

type Props = {
  onAdd: (garment: Garment) => void
  userId: string
  uploadTermsAccepted: boolean
  resumeJob?: StudioJob
  importPiece?: Garment
  initiallyOpen?: boolean
  idleLabel?: string
}
export function StudioAddItem({
  onAdd,
  userId,
  uploadTermsAccepted,
  resumeJob,
  importPiece,
  initiallyOpen = false,
  idleLabel = "Add item",
}: Props): ReactElement {
  const router = useRouter()
  const [acceptedHere, setAcceptedHere] = useState<string | null>(null)
  const needsAgreement = !uploadTermsAccepted && acceptedHere !== userId
  const [open, setOpen] = useState(initiallyOpen)
  const [photo, setPhoto] = useState(
    importPiece?.art.kind === "photo" ? importPiece.art.src : ""
  )
  const [file, setFile] = useState<File>()
  const [job, setJob] = useState<StudioJob | null>(resumeJob ?? null)
  const [jobId, setJobId] = useState(resumeJob?.id ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [retry, setRetry] = useState(0)
  const [readyToastId, setReadyToastId] = useState("")
  const triggerRef = useRef<HTMLButtonElement>(null)
  const requestKey = useRef("")
  const retryingJob = useRef("")
  const source = useRef("")
  const storageKey =
    "wearthat.scan." + userId + "." + (importPiece?.id ?? "studio")
  const notifyIfReady = useEffectEvent((result: StudioJob): void => {
    if (
      !open &&
      result.status === "ready" &&
      result.id === jobId &&
      job?.status !== "ready"
    )
      setReadyToastId(result.id)
  })
  useEffect(
    () => () => {
      if (photo.startsWith("blob:")) URL.revokeObjectURL(photo)
    },
    [photo]
  )
  useEffect(() => {
    const id = jobId || sessionStorage.getItem(storageKey)
    if (!id || needsAgreement) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function poll(): Promise<void> {
      try {
        const response = await fetch("/api/jobs/" + id, {
          cache: "no-store",
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (response.status === 404) {
          setJob(null)
          setJobId("")
          setError("")
          sessionStorage.removeItem(storageKey)
          return
        }
        const result = await readResponse<StudioJob>(response)
        if (controller.signal.aborted) return
        setJob(result)
        setError("")
        if (result.reviewed_at) {
          setJob(null)
          setJobId("")
          sessionStorage.removeItem(storageKey)
          return
        }
        if (!jobId) setJobId(result.id)
        notifyIfReady(result)
        if (result.status === "queued" || result.status === "running")
          timer = setTimeout(() => void poll(), 2000)
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(message(e))
          timer = setTimeout(() => void poll(), 10000)
        }
      }
    }
    void poll()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [jobId, retry, storageKey, needsAgreement])
  async function acceptTerms(): Promise<void> {
    setBusy(true)
    setError("")
    try {
      await studioAction("acceptUploadTerms", { agree: true })
      setAcceptedHere(userId)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
    } finally {
      setBusy(false)
    }
  }
  function changeOpen(next: boolean): void {
    setOpen(next)
    if (next) {
      setReadyToastId("")
      playStudioSound("add")
      if (
        jobId &&
        (error || job?.status === "ready" || job?.status === "failed")
      )
        setRetry((n) => n + 1)
    }
  }
  function reset(): void {
    sessionStorage.removeItem(storageKey)
    setJobId("")
    setJob(null)
    setError("")
    source.current = ""
    requestKey.current = ""
    setPhoto(importPiece?.art.kind === "photo" ? importPiece.art.src : "")
    setFile(undefined)
  }
  async function scan(): Promise<void> {
    if (needsAgreement || busy || (!photo && !source.current)) return
    setBusy(true)
    setError("")
    try {
      requestKey.current ||= crypto.randomUUID()
      for (;;) {
        const admission = await readResponse<{
          waiting?: boolean
          jobId?: string
        }>(
          await fetch("/api/scans/reserve", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ requestKey: requestKey.current }),
          })
        )
        if (admission.jobId) {
          setJobId(admission.jobId)
          return
        }
        if (!admission.waiting) break
        setError("Waiting for another photo to finish processing…")
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      setError("")
      source.current ||= await uploadImage(
        file ?? (await (await fetch(photo)).blob()),
        "source",
        requestKey.current
      )
      const { id } = await readResponse<{ id: string }>(
        await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "extract",
            inputId: source.current,
            requestKey: requestKey.current,
          }),
        })
      )
      sessionStorage.setItem(storageKey, id)
      setJob(null)
      setJobId(id)
    } catch (e) {
      await fetch("/api/scans/reserve", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: requestKey.current }),
      }).catch(() => undefined)
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  const waiting = Boolean(
    jobId && (!job || job.status === "queued" || job.status === "running")
  )
  const review = job?.status === "ready"
  const scanning = !needsAgreement && (waiting || (busy && !review))
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <ScanTrigger
        {...{
          needsAgreement,
          scanning,
          busy,
          error,
          job,
          review,
          waiting,
          importPiece,
          idleLabel,
          open,
        }}
        triggerRef={triggerRef}
      />
      {!open &&
        !needsAgreement &&
        review &&
        readyToastId === job.id &&
        createPortal(
          <ScanReadyToast
            onReview={() => triggerRef.current?.click()}
            onDismiss={() => {
              setReadyToastId("")
              triggerRef.current?.focus()
            }}
          />,
          document.body
        )}
      <ScanDialog
        {...{
          needsAgreement,
          scanning,
          busy,
          error,
          job,
          review,
          waiting,
          importPiece,
          photo,
        }}
        onAgree={acceptTerms}
        onScan={scan}
        onReset={reset}
        onCheck={() => setRetry((n) => n + 1)}
        onFile={(selected) => {
          reset()
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(
              selected.type
            ) ||
            selected.size > 10 * 1024 * 1024
          ) {
            setError("Choose a JPG, PNG or WebP up to 10 MB.")
            return
          }
          setFile(selected)
          setPhoto(URL.createObjectURL(selected))
        }}
        onFinish={(pieces) => {
          reset()
          setOpen(false)
          pieces.forEach(onAdd)
          playStudioSound("submit")
        }}
        onRetry={() => {
          const id = job?.source_id
          if (id) {
            if (retryingJob.current !== job.id) {
              requestKey.current = crypto.randomUUID()
              retryingJob.current = job.id
            }
            source.current = id
            void scan()
          }
        }}
      />
    </Dialog>
  )
}

type ScanState = {
  needsAgreement: boolean
  scanning: boolean
  busy: boolean
  error: string
  job: StudioJob | null
  review: boolean
  waiting: boolean
  importPiece?: Garment
}

export function ScanTrigger({
  needsAgreement,
  scanning,
  busy,
  error,
  job,
  review,
  waiting,
  importPiece,
  idleLabel = "Add item",
  open = false,
  triggerRef,
}: ScanState & {
  idleLabel?: string
  open?: boolean
  triggerRef?: React.RefObject<HTMLButtonElement | null>
}): ReactElement {
  let triggerLabel = importPiece ? "Review " + importPiece.name : idleLabel
  let TriggerIcon = Plus
  if (!needsAgreement) {
    if (scanning && !error) {
      TriggerIcon = LoaderCircle
      if (busy) triggerLabel = "Sending…"
      else if (job?.status === "queued") triggerLabel = "Queued"
      else if (job?.scan_stage === "categorizing")
        triggerLabel = "Categorizing…"
      else if (job?.scan_stage === "preparing") triggerLabel = "Preparing…"
      else triggerLabel = "Scanning…"
    } else if (review) {
      triggerLabel = "Review items"
      TriggerIcon = Check
    } else if (job?.status === "failed" || (waiting && error)) {
      triggerLabel = "Check scan"
      TriggerIcon = CircleAlert
    }
  }
  return (
    <DialogTrigger
      ref={triggerRef}
      render={<StudioActionButton className="shrink-0 px-3.5 sm:px-4" />}
    >
      <TriggerIcon
        aria-hidden="true"
        size={16}
        className={
          scanning && !error
            ? "shrink-0 text-[#aac4ff] motion-safe:animate-spin"
            : "shrink-0"
        }
      />
      <span
        className={review ? "whitespace-nowrap" : undefined}
        aria-live={open ? "off" : "polite"}
      >
        {triggerLabel}
      </span>
    </DialogTrigger>
  )
}

export function ScanReadyToast({
  onReview,
  onDismiss,
}: {
  onReview: () => void
  onDismiss: () => void
}): ReactElement {
  return (
    <aside
      aria-label="Scan notification"
      className="fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-2xl bg-neutral-900 py-1.5 pr-1.5 pl-3.5 text-white shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 sm:right-6 sm:bottom-6 sm:left-auto sm:mx-0"
    >
      <Check aria-hidden="true" size={16} className="shrink-0 text-[#abc3ff]" />
      <span className="text-sm font-medium">Scan complete</span>
      <button
        type="button"
        onClick={onReview}
        className="ml-1 min-h-10 rounded-xl bg-white px-3 text-xs font-semibold text-neutral-900 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
      >
        Review outfit
      </button>
      <button
        type="button"
        aria-label="Dismiss scan notification"
        onClick={onDismiss}
        className="grid size-10 shrink-0 place-items-center rounded-xl text-neutral-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-blue-300"
      >
        <X aria-hidden="true" size={15} />
      </button>
    </aside>
  )
}

export function ScanDialog({
  needsAgreement,
  scanning,
  busy,
  error,
  job,
  review,
  waiting,
  importPiece,
  photo,
  onAgree,
  onScan,
  onReset,
  onFile,
  onCheck,
  onFinish,
  onRetry,
}: ScanState & {
  photo: string
  onAgree: () => void
  onScan: () => void
  onReset: () => void
  onFile: (file: File) => void
  onCheck: () => void
  onFinish: (pieces: Garment[]) => void
  onRetry: () => void
}): ReactElement {
  return (
    <DialogContent compact={(review || scanning) && !needsAgreement}>
      <div
        className={
          (review || scanning) && !needsAgreement
            ? "flex items-center justify-between gap-2"
            : "mb-4 flex items-center justify-between gap-2"
        }
      >
        <DialogTitle className="text-xl font-semibold tracking-tight">
          {needsAgreement
            ? "Before your first upload"
            : review
              ? "Review pieces"
              : scanning
                ? "Outfit scan"
                : "Add item"}
        </DialogTitle>
        <DialogClose
          aria-label="Close add item"
          className="grid size-11 place-items-center rounded-full hover:bg-black/5"
        >
          <X size={18} />
        </DialogClose>
      </div>
      <DialogDescription
        className={
          (scanning || review) && !needsAgreement
            ? "sr-only"
            : "mb-4 text-sm leading-relaxed text-neutral-600"
        }
      >
        {needsAgreement
          ? "Please review our Terms and Privacy Policy, including how we process your wardrobe photos. Choose Agree and continue to accept them."
          : review
            ? "Choose the pieces to keep in your wardrobe."
            : scanning
              ? waiting
                ? "You can close this window and return to your scan."
                : "Sending your photo to the studio."
              : "Upload a photo of one outfit or a single piece, then choose what to add to your wardrobe."}
      </DialogDescription>
      {needsAgreement ? (
        <button
          type="button"
          className={scanButton + " w-full"}
          disabled={busy}
          onClick={() => onAgree()}
        >
          {busy ? "Saving…" : "Agree and continue"}
        </button>
      ) : review && job ? (
        <GarmentReview key={job.id} job={job} onFinish={onFinish} />
      ) : scanning ? (
        <GarmentScanProgress
          job={job}
          photo={photo || (job?.source_id ? "/api/media/" + job.source_id : "")}
          submitting={busy}
          paused={Boolean(error)}
        />
      ) : job?.status === "failed" ? (
        <div className="grid gap-3">
          <p role="status" className="text-sm">
            {job.error}
          </p>
          <button className={scanButton} onClick={onRetry} disabled={busy}>
            Retry scan
          </button>
          <button
            className="min-h-11 text-sm"
            disabled={busy}
            onClick={onReset}
          >
            Choose another photo
          </button>
        </div>
      ) : (
        <div className="grid gap-4">
          <label className="relative flex min-h-28 items-center gap-4 rounded-xl border border-dashed border-neutral-400 bg-white p-4 focus-within:outline-2 focus-within:outline-blue-600">
            {photo ? (
              <Image
                src={photo}
                alt="Selected photo"
                width={64}
                height={72}
                unoptimized
                className="h-[4.5rem] w-16 rounded object-contain"
              />
            ) : (
              <ImagePlus className="size-6 text-neutral-500" />
            )}
            <span>
              <span className="block text-sm font-semibold">
                {importPiece
                  ? importPiece.name
                  : photo
                    ? "Change photo"
                    : "Choose a photo"}
              </span>
              <span className="text-xs text-neutral-600">
                JPG, PNG or WebP · Up to 10 MB
              </span>
            </span>
            {!importPiece && (
              <input
                type="file"
                aria-label="Garment photo"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
                onChange={(e) => {
                  const selected = e.target.files?.[0]
                  e.target.value = ""
                  if (!selected) return
                  onFile(selected)
                }}
              />
            )}
          </label>
          <button
            className={scanButton}
            disabled={busy || !photo}
            onClick={() => onScan()}
          >
            {busy ? "Submitting…" : "Scan photo"}
          </button>
        </div>
      )}
      {(review || waiting) && !importPiece && !busy && (
        <StudioActionButton
          className="mt-3 w-full"
          onClick={onReset}
        >
          Scan another photo
        </StudioActionButton>
      )}
      {error && (
        <div role="alert" className="mt-3 text-sm text-red-700">
          {error}
          {waiting && !needsAgreement && (
            <button onClick={onCheck} className="ml-2 underline">
              Check again
            </button>
          )}
        </div>
      )}
      <p className="mt-3 text-center text-xs text-neutral-600">
        <a
          href="/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-neutral-900"
        >
          Terms
        </a>
        {" & "}
        <a
          href="/privacy#wardrobe-photos"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-neutral-900"
        >
          Privacy
        </a>
        {" apply."}
      </p>
    </DialogContent>
  )
}
