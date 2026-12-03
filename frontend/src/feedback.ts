// Sound + vibration for check-in results, so door staff know the outcome without looking at the screen.

export type Verdict = 'ok' | 'warn' | 'bad'

let audio: AudioContext | null = null

const TONES: Record<Verdict, { notes: number[]; wave: OscillatorType }> = {
  ok: { notes: [880, 1320], wave: 'sine' }, // rising two-tone "ding"
  warn: { notes: [660, 660], wave: 'triangle' }, // two flat beeps
  bad: { notes: [220, 175, 175], wave: 'square' }, // low buzz
}

const VIBRATION: Record<Verdict, number | number[]> = {
  ok: 120,
  warn: [80, 60, 80],
  bad: [200, 80, 200, 80, 200],
}

export function playVerdict(verdict: Verdict, withSound: boolean) {
  navigator.vibrate?.(VIBRATION[verdict])
  if (!withSound) return
  try {
    audio ??= new AudioContext()
    const ctx = audio
    const { notes, wave } = TONES[verdict]
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.14
      osc.type = wave
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.18, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.13)
    })
  } catch {
    // no Web Audio (old browser): vibration and the on-screen result still work
  }
}
