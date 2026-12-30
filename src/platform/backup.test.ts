import { expect, test } from 'vitest'
import { newSave } from '../core/progress'
import { asShop, readShop } from './backup'

const save = newSave('Boss', 'Corner', 'cozy')
const file = (change: object) => JSON.stringify({ kind: 'cha-tuk-chak-save', save, today: null, ...change })

test('a saved shop comes back the same', () => {
  expect(readShop(file({}))).toEqual({ save, today: null })
})

test('anything that is not a shop is refused', () => {
  for (const text of ['', 'hello', '{}', 'null', file({ kind: 'something else' }), file({ save: { ...save, recipes: [] } }), file({ save: { ...save, version: 9 } }), file({ save: undefined })]) expect(readShop(text)).toBeNull()
})

test('a damaged shop is not opened', () => {
  for (const value of [undefined, null, {}, { save: { ...save, stats: undefined } }]) expect(asShop(value)).toBeNull()
  expect(asShop({ save, today: null })).toEqual({ save, today: null })
})

test('refuses corrupt nested data before accepting a restore', () => {
  for (const damage of [{ beats: undefined }, { stats: null }, { placed: null }, { board: ['cha-yen', 'lost'] }, { upgrades: { jars: 7 } }, { creation: { name: 'A' } }]) {
    expect(readShop(file({ save: { ...save, ...damage } }))).toBeNull()
  }
  expect(readShop(file({ today: { day: 1, next: 0, visits: [{}] } }))).toBeNull()
})
