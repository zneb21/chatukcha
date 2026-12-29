import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { CAST } from '../content/cast'
import { CROWD } from '../core/day'

const { frames } = JSON.parse(readFileSync('src/assets/people.json', 'utf8')) as { frames: Record<string, unknown> }

it('has a picture at the counter for everyone who can walk in', () => {
  // The shop leaves out anyone without one, so a missing picture would quietly empty the day.
  for (const look of [...CROWD, ...CAST.map((c) => c.id)]) for (const part of ['body', 'head', 'arm-lean', 'arm-rest', 'arm-hold', 'arm-sip', 'walk-2', 'happy', 'sad', 'wow']) expect(frames, look).toHaveProperty(`${look}-${part}`)
})
