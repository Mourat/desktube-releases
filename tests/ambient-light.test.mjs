import assert from 'node:assert/strict'
import { test } from 'node:test'

import { stretchEdges } from '../src/renderer/components/AmbientLight/edges.js'

test('all that is outside the picture comes from its edges', () => {
  const [first, middle, last] = stretchEdges(100, 200, 100, 500)
  assert.deepEqual(first, { from: 0, size: 6, to: 0, length: 206 })
  assert.deepEqual(middle, { from: 6, size: 88, to: 206, length: 88 })
  assert.deepEqual(last, { from: 94, size: 6, to: 294, length: 206 })
})

test('a picture that is larger than the light stays in it', () => {
  const parts = stretchEdges(100, -50, 600, 500)
  assert.ok(parts.every(({ to, length }) => to >= 0 && length >= 0 && to + length <= 500))
})
