import assert from 'node:assert/strict'
import test from 'node:test'

import { createBarWatch, findBars } from '../src/renderer/music/black-bars.js'

/** @param {(x: number, y: number) => number} brightness */
function picture (brightness, width = 32, height = 18) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) { pixels.fill(brightness(i % width, Math.floor(i / width)), i * 4, i * 4 + 3) }
  const found = findBars(pixels, width, height)
  return found && [found.x * width, found.y * height, found.hasEdge.x, found.hasEdge.y]
}
const last = (watch, ...pictures) => pictures.map(watch).at(-1)
const bar = (y, hasEdge = true) => ({ x: 0, y, hasEdge: { x: true, y: hasEdge } })
const times = (n, bars) => Array.from({ length: n }, () => bars)

test('bars are measured on both axes, the smaller one of two counts', () => {
  assert.deepEqual(picture(() => 90), [0, 0, true, true])
  assert.deepEqual(picture((x, y) => y < 2 || y > 15 ? 12 : 90), [0, 2, true, true])
  assert.deepEqual(picture((x) => x < 4 || x > 27 ? 0 : 90), [4, 0, true, true])
  // The soft line at the edge, and a picture that only begins dark
  assert.deepEqual(picture((x, y) => y < 2 || y > 15 ? 0 : y === 2 || y === 15 ? 40 : 200), [0, 3, true, true])
  assert.deepEqual(picture((x, y) => y < 2 || y > 15 ? 0 : y === 2 || y === 15 ? 40 : 90), [0, 2, true, true])
  // One letter in the lower bar
  assert.deepEqual(picture((x, y) => (y < 2 || y > 15) && !(x === 5 && y === 17) ? 0 : 90).slice(0, 2), [0, 0])
  assert.equal(picture(() => 5), null)
})

test('a title on black has no straight edge', () => {
  assert.deepEqual(picture((x, y) => x > 12 && x < 19 && y > 3 && y < 14 ? 200 : 0), [13, 4, true, false])
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.2, false))), { x: 0, y: 0 })
})

test('bars are cut after some pictures, black ones do not count', () => {
  const watch = createBarWatch()
  assert.deepEqual(last(watch, null, bar(0.13), bar(0.13), null, bar(0.13)), { x: 0, y: 0 })
  assert.deepEqual(watch(bar(0.25)), { x: 0, y: 0.13 })
  assert.deepEqual(watch(null), { x: 0, y: 0.13 })
})

test('dark scenes are not bars', () => {
  assert.deepEqual(last(createBarWatch(), ...[0.2, 0.1, 0.16, 0.23].map(y => bar(y))), { x: 0, y: 0 })
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.4))), { x: 0, y: 0 })
})

test('what appears in a bar is shown at once, and after the second time for good', () => {
  const [cut, full] = [{ x: 0, y: 0.13 }, { x: 0, y: 0 }]
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(4, bar(0.13))), cut)
  assert.deepEqual(watch(bar(0)), full)
  assert.deepEqual(last(watch, ...times(19, bar(0.13))), full)
  assert.deepEqual(watch(bar(0.13)), cut)
  assert.deepEqual(last(watch, bar(0), ...times(50, bar(0.13))), full)
})
