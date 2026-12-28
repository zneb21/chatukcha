import { expect, test } from 'vitest'
import { newSave } from '../core/progress'
import { readShop } from './backup'

const save = newSave('Boss', 'Corner', 'cozy')
const file = (change: object) => JSON.stringify({ kind: 'cha-tuk-chak-save', save, today: null, ...change })

test('a saved shop comes back the same', () => {
  expect(readShop(file({}))).toEqual({ save, today: null })
})

test('anything that is not a shop is refused', () => {
  for (const text of ['', 'hello', '{}', 'null', file({ kind: 'something else' }), file({ save: { ...save, recipes: [] } }), file({ save: { ...save, version: 9 } }), file({ save: undefined })]) expect(readShop(text)).toBeNull()
})
