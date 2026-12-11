import type { WeatherId } from '../state/types'

/**
 * Calm background music, made live with the Web Audio API (no audio files, nothing
 * downloaded). A slow loop of soft electric-piano-like chords through a warm filter,
 * plus quiet rain or wind noise to match the window. Everything fades in and out.
 */
const CHORDS = [
  [53, 57, 60, 64], // Fmaj7
  [52, 55, 59, 62], // Em7
  [50, 53, 57, 60], // Dm7
  [48, 52, 55, 59], // Cmaj7
]
const CHORD_SECONDS = 6
const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: { src: AudioBufferSourceNode; gain: GainNode } | null = null
let timer: number | null = null
let step = 0

function noiseBuffer(c: AudioContext) {
  const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1
    last = (last + 0.02 * w) / 1.02 // brown-ish: softer than white noise
    d[i] = last * 3.5
  }
  return buf
}

function playChord(c: AudioContext, out: AudioNode, notes: number[], at: number) {
  notes.forEach((n, i) => {
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = i === 0 ? 'triangle' : 'sine'
    osc.frequency.value = midi(n)
    osc.detune.value = (Math.random() - 0.5) * 8 // a little tape wobble
    const peak = i === 0 ? 0.09 : 0.06
    const t = at + i * 0.09 // gentle strum
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + 0.4)
    g.gain.exponentialRampToValueAtTime(0.0008, t + CHORD_SECONDS + 1.5)
    osc.connect(g).connect(out)
    osc.start(t)
    osc.stop(t + CHORD_SECONDS + 1.6)
  })
}

function setNoise(c: AudioContext, out: AudioNode, weather: WeatherId) {
  if (noise) {
    const old = noise
    old.gain.gain.setTargetAtTime(0, c.currentTime, 0.6)
    setTimeout(() => old.src.stop(), 3000)
    noise = null
  }
  if (weather !== 'rain' && weather !== 'snow') return
  const src = c.createBufferSource()
  src.buffer = noiseBuffer(c)
  src.loop = true
  const filter = c.createBiquadFilter()
  filter.type = weather === 'rain' ? 'bandpass' : 'lowpass'
  filter.frequency.value = weather === 'rain' ? 1400 : 380
  filter.Q.value = weather === 'rain' ? 0.6 : 0.4
  const gain = c.createGain()
  gain.gain.value = 0
  gain.gain.setTargetAtTime(weather === 'rain' ? 0.16 : 0.1, c.currentTime, 1.2)
  src.connect(filter).connect(gain).connect(out)
  src.start()
  noise = { src, gain }
}

export function startAmbient(weather: WeatherId) {
  try {
    ctx ??= new AudioContext()
  } catch {
    return // no Web Audio: stay silent
  }
  const c = ctx
  void c.resume()
  if (!master) {
    master = c.createGain()
    const warm = c.createBiquadFilter()
    warm.type = 'lowpass'
    warm.frequency.value = 1800
    master.connect(warm).connect(c.destination)
  }
  master.gain.cancelScheduledValues(c.currentTime)
  master.gain.setTargetAtTime(0.55, c.currentTime, 1.5)
  setNoise(c, master, weather)
  if (timer == null) {
    const loop = () => {
      playChord(c, master!, CHORDS[step % CHORDS.length], c.currentTime + 0.05)
      step++
    }
    loop()
    timer = window.setInterval(loop, CHORD_SECONDS * 1000)
  }
}

export function stopAmbient() {
  if (!ctx || !master) return
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.8)
  if (timer != null) {
    clearInterval(timer)
    timer = null
  }
  setNoise(ctx, master, 'clouds')
}
