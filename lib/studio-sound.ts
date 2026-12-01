type Note = readonly [
  frequency: number,
  endFrequency: number,
  duration: number,
  delay?: number,
]
type Cue = { wave: OscillatorType; notes: readonly Note[] }

const cues = {
  remix: {
    wave: "triangle",
    notes: [
      [145, 82, 0.09],
      [250, 390, 0.09, 0.045],
    ],
  },
  add: { wave: "sine", notes: [[470, 690, 0.11]] },
  close: { wave: "sine", notes: [[390, 220, 0.08]] },
  photo: { wave: "triangle", notes: [[550, 290, 0.05]] },
  submit: { wave: "triangle", notes: [[420, 640, 0.1]] },
  filter: { wave: "triangle", notes: [[330, 410, 0.06]] },
  choose: { wave: "sine", notes: [[510, 540, 0.08]] },
  previous: { wave: "triangle", notes: [[370, 240, 0.055]] },
  next: { wave: "triangle", notes: [[240, 370, 0.055]] },
  fabric: { wave: "sine", notes: [[220, 145, 0.065]] },
  save: {
    wave: "sine",
    notes: [
      [523, 528, 0.10],
      [659, 662, 0.13, 0.055],
      [784, 788, 0.20, 0.12],
    ],
  },
  remove: { wave: "triangle", notes: [[310, 125, 0.085]] },
  restore: { wave: "sine", notes: [[490, 590, 0.12]] },
  open: { wave: "triangle", notes: [[180, 300, 0.075]] },
  fold: { wave: "triangle", notes: [[220, 110, 0.09]] },
  lock: { wave: "triangle", notes: [[300, 120, 0.045]] },
  unlock: { wave: "triangle", notes: [[180, 355, 0.055]] },
  match: {
    wave: "sine",
    notes: [
      [659, 659, 0.23],
      [988, 988, 0.35, 0.068],
      [1319, 1319, 0.38, 0.12],
    ],
  },
} as const satisfies Record<string, Cue>

let context: AudioContext | undefined

// Unlock audio during the click even when the confirmation arrives much later.
export function prepareStudioAudio(): AudioContext | undefined {
  if (typeof AudioContext === "undefined" || document.hidden) return
  try {
    context ??= new AudioContext()
    const audio = context
    if (audio.state === "suspended") {
      if (!navigator.userActivation?.hasBeenActive) return
      void audio.resume().catch(() => {})
    }
    return audio
  } catch {
    return undefined
  }
}

export function playStudioSound(cue: keyof typeof cues): void {
  const audio = prepareStudioAudio()
  if (!audio) return
  try {
    const { wave, notes }: Cue = cues[cue]
    for (const [hz, endHz, length, delay = 0] of notes) {
      const oscillator = audio.createOscillator()
      const volume = audio.createGain()
      const start = audio.currentTime + delay
      oscillator.type = wave
      oscillator.frequency.setValueAtTime(hz, start)
      oscillator.frequency.exponentialRampToValueAtTime(endHz, start + length)
      volume.gain.setValueAtTime(0.0001, start)
      volume.gain.exponentialRampToValueAtTime(0.048, start + 0.008)
      volume.gain.exponentialRampToValueAtTime(0.0001, start + length)
      oscillator.connect(volume).connect(audio.destination)
      oscillator.onended = () => {
        oscillator.disconnect()
        volume.disconnect()
      }
      oscillator.start(start)
      oscillator.stop(start + length)
    }
  } catch {
    // The wardrobe remains usable when browser audio is unavailable.
  }
}
