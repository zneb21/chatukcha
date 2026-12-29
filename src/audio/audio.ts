import type Phaser from 'phaser'
import { file, hasFile } from '../game/files'

let game: Phaser.Game | null = null
interface Part { source: AudioBufferSourceNode; gain: GainNode }
let music: (Part & { key: string; heat: Part | null }) | null = null
/** The tune that should be heard. It may still be on its way. */
let wanted: string | null = null
let fetching: string | null = null
/** Only the current tune is kept unpacked. A minute of music takes twenty megabytes. */
let unpacked: { key: string; tune: AudioBuffer; layer: AudioBuffer | null } | null = null
let warmth = 0

export const volume = { music: 0.5, effects: 0.8, voices: 0.7 }

/** Music files carry this much overlap at both ends, so they can loop without a gap. */
const OVERLAP = 0.1
const FADE = 0.8
/** How long a sleeping sound may take to wake, in milliseconds. */
const PATIENCE = 1500

const manager = () => game?.sound as Phaser.Sound.WebAudioSoundManager | undefined
const audioContext = () => manager()?.context

export function startAudio(from: Phaser.Game) {
  game = from
  // Losing focus for a moment is no reason for silence. An iPad often never says that the focus came back.
  game.sound.pauseOnBlur = false
  let clock = -1
  let frozen = false
  /** When it was first asked to wake up, or 0. */
  let asked = 0
  const wake = () => {
    const context = audioContext()
    if (!context || document.hidden) return
    if (context.state === 'running' && !frozen) {
      asked = 0
      return void begin()
    }
    // Calls, alarms and the lock screen can leave a tablet's sound beyond waking. Then it gets a new start.
    asked ||= performance.now()
    if (frozen || performance.now() - asked > PATIENCE) return replace()
    void context.resume().then(
      () => {
        asked = 0
        void begin()
      },
      () => {},
    )
  }
  const replace = () => {
    const old = audioContext()
    const fresh = new AudioContext({ latencyHint: 'interactive' })
    manager()!.setAudioContext(fresh)
    void old?.close().catch(() => {})
    void fresh.resume().catch(() => {})
    clock = -1
    frozen = false
    asked = 0
    music = null
    void begin()
  }
  // Safari only lets the end of a touch start sound, not its beginning.
  for (const kind of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(kind, wake, { capture: true, passive: true })
  addEventListener('online', wake)
  document.addEventListener('visibilitychange', () => {
    const context = audioContext()
    if (document.hidden) void context?.suspend().catch(() => {})
    else wake()
  })
  // Sometimes it claims to be running while its clock stands still.
  setInterval(() => {
    const context = audioContext()
    if (!context || document.hidden) return
    frozen = context.state === 'running' && context.currentTime === clock
    clock = context.currentTime
  }, 1000)
}

/** Plays an effect at a slightly different pitch each time, so repeats do not sound mechanical. */
export function play(key: string, options: { pitch?: number | undefined; volume?: number } = {}) {
  if (!game || volume.effects === 0 || !game.cache.audio.exists(key)) return
  const rate = options.pitch ?? 0.95 + Math.random() * 0.1
  game.sound.play(key, { volume: volume.effects * (options.volume ?? 1), rate })
}

/** One syllable of a customer's voice. */
export function speak(step: number) {
  const { effects } = volume
  volume.effects = volume.voices
  playNote('voice', step, 0.6)
  volume.effects = effects
}

/** Starts a sound that lasts, such as pouring. It eases in and out, so holding and letting go never clicks. */
export function hum(key: string, level = 1): { rate(value: number): void; stop(): void } {
  const context = audioContext()
  const buffer = game?.cache.audio.get(key) as AudioBuffer | undefined
  if (!context || !buffer || volume.effects === 0) return { rate: () => {}, stop: () => {} }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.loopStart = OVERLAP
  source.loopEnd = buffer.duration - OVERLAP
  const gain = context.createGain()
  gain.gain.setValueAtTime(0, context.currentTime)
  gain.gain.setTargetAtTime(volume.effects * level, context.currentTime, 0.04)
  source.connect(gain).connect(context.destination)
  source.start(0, OVERLAP)
  return {
    rate: (value: number) => source.playbackRate.setTargetAtTime(value, context.currentTime, 0.03),
    stop: () => {
      gain.gain.setTargetAtTime(0, context.currentTime, 0.04)
      source.stop(context.currentTime + 0.25)
    },
  }
}

/** The music's five-note scale, as distances from its home note. */
const SCALE = [0, 3, 5, 7, 10]

/** Plays an effect as a note of the music's scale, so quick work sounds like a solo and never clashes. */
export function playNote(key: string, step: number, level = 1) {
  const octave = Math.floor(step / SCALE.length)
  const note = SCALE[step - octave * SCALE.length]! + octave * 12
  play(key, { pitch: 2 ** (note / 12), volume: level })
}

/** Fades from the current tune to another one. Asking for the tune that is already playing changes nothing. */
export function playMusic(key: string | null) {
  wanted = key
  void begin()
}

function end() {
  const context = audioContext()
  if (!music || !context) return
  for (const part of [music, music.heat]) {
    if (!part) continue
    part.gain.gain.setTargetAtTime(0, context.currentTime, FADE / 4)
    part.source.stop(context.currentTime + FADE)
  }
  music = null
}

/** Fetches the wanted tune if needed and starts it. After a lost connection the next touch tries again. */
async function begin() {
  const key = wanted
  if (music?.key === key || fetching === key) return
  if (!key) return end()
  if (unpacked?.key !== key) {
    fetching = key
    const unpack = async (name: string) => {
      const reply = await fetch(file(`audio/${name}.m4a`))
      if (!reply.ok) throw new Error(`${name} did not arrive`)
      return audioContext()!.decodeAudioData(await reply.arrayBuffer())
    }
    try {
      const layer = key.replace('music-', 'heat-')
      const [tune, heat] = await Promise.all([unpack(key), hasFile(`audio/${layer}.m4a`) ? unpack(layer) : null])
      if (wanted === key) unpacked = { key, tune, layer: heat }
    } catch {
      return
    } finally {
      if (fetching === key) fetching = null
    }
    if (wanted !== key) return
  }
  const context = audioContext()
  if (!context || !unpacked || music?.key === key) return
  end()
  // The tune and its streak layer are the same length and start together, so they stay in step.
  const start = context.currentTime + 0.05
  const { tune, layer } = unpacked
  const part = (sound: AudioBuffer, level: number) => {
    const source = context.createBufferSource()
    source.buffer = sound
    source.loop = true
    source.loopStart = OVERLAP
    source.loopEnd = tune.duration - OVERLAP
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, context.currentTime)
    gain.gain.setTargetAtTime(level, start, FADE / 4)
    source.connect(gain).connect(context.destination)
    source.start(start, OVERLAP)
    return { source, gain }
  }
  music = { key, ...part(tune, volume.music), heat: layer ? part(layer, volume.music * warmth) : null }
}

/** What is playing now, for the automatic tests. */
export const nowPlaying = () => ({ key: music?.key ?? null, state: audioContext()?.state, clock: audioContext()?.currentTime ?? 0 })

/** How much of the streak layer is heard, from 0 to 1. */
export function heatMusic(value: number) {
  warmth = Math.min(1, Math.max(0, value))
  setMusicVolume(volume.music)
}

export function setMusicVolume(value: number) {
  volume.music = value
  const context = audioContext()
  if (!music || !context) return
  music.gain.gain.setTargetAtTime(value, context.currentTime, 0.05)
  music.heat?.gain.gain.setTargetAtTime(value * warmth, context.currentTime, 0.5)
}
