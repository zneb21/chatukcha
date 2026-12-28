import type Phaser from 'phaser'

let game: Phaser.Game | null = null
let music: { key: string; source: AudioBufferSourceNode; gain: GainNode; heat: { source: AudioBufferSourceNode; gain: GainNode } | null } | null = null
let warmth = 0

export const volume = { music: 0.5, effects: 0.8, voices: 0.7 }

/** Music files carry this much overlap at both ends, so they can loop without a gap. */
const OVERLAP = 0.1
const FADE = 0.8

const audioContext = () => (game?.sound as Phaser.Sound.WebAudioSoundManager | undefined)?.context

export function startAudio(from: Phaser.Game) {
  game = from
  // Tablets pause sound for calls, locking and app switching. The next touch, or coming back, wakes it again.
  const wake = () => {
    const context = audioContext()
    if (context && context.state !== 'running') void context.resume().catch(() => {})
  }
  window.addEventListener('pointerdown', wake, { capture: true })
  document.addEventListener('visibilitychange', () => {
    const context = audioContext()
    if (document.hidden) void context?.suspend().catch(() => {})
    else wake()
  })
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
  const context = audioContext()
  if (!game || !context || music?.key === key) return
  if (music) {
    for (const part of [music, music.heat]) {
      if (!part) continue
      part.gain.gain.setTargetAtTime(0, context.currentTime, FADE / 4)
      part.source.stop(context.currentTime + FADE)
    }
    music = null
  }
  const buffer = key && (game.cache.audio.get(key) as AudioBuffer | undefined)
  if (!key || !buffer) return
  // The tune and its streak layer are the same length and start together, so they stay in step.
  const start = context.currentTime + 0.05
  const part = (sound: AudioBuffer, level: number) => {
    const source = context.createBufferSource()
    source.buffer = sound
    source.loop = true
    source.loopStart = OVERLAP
    source.loopEnd = buffer.duration - OVERLAP
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, context.currentTime)
    gain.gain.setTargetAtTime(level, start, FADE / 4)
    source.connect(gain).connect(context.destination)
    source.start(start, OVERLAP)
    return { source, gain }
  }
  const layer = game.cache.audio.get(key.replace('music-', 'heat-')) as AudioBuffer | undefined
  music = { key, ...part(buffer, volume.music), heat: layer ? part(layer, volume.music * warmth) : null }
}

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
