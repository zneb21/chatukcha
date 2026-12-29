import { expect, test } from 'vitest'
import { newer } from './version'

test('only a later version counts as an update', () => {
  expect(newer('1.0.1', '1.0.0')).toBe(true)
  expect(newer('1.10.0', '1.9.3')).toBe(true)
  expect(newer('2.0.0', '1.9.9')).toBe(true)
  expect(newer('1.0.0', '1.0.0')).toBe(false)
  expect(newer('1.0.0', '1.0.1')).toBe(false)
  expect(newer('soon', '1.0.0')).toBe(false)
})
