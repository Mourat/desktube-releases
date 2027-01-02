import assert from 'node:assert/strict'
import test from 'node:test'

import { createBarWatch, findBars, NO_BARS } from '../src/renderer/music/black-bars.js'

const [WIDTH, HEIGHT] = [320, 180]
/** In lines @param {(x: number, y: number) => number} brightness */
function find (brightness, isSideways) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  for (let i = 0; i < WIDTH * HEIGHT; i++) { data.fill(brightness(i % WIDTH, Math.floor(i / WIDTH)), i * 4, i * 4 + 3) }
  const found = findBars({ data, width: WIDTH, height: HEIGHT }, isSideways)
  const lines = isSideways ? WIDTH : HEIGHT
  return found && [Math.floor(found.start * lines), Math.floor(found.end * lines), found.hasEdge]
}
const bar = (size, hasEdge = true) => ({ start: size, end: size, hasEdge })
const none = bar(0, false)
const times = (n, pair) => Array.from({ length: n }, () => pair)
/** Above and below only */
const last = (watch, ...pairs) => pairs.map(pair => watch(pair, none)).at(-1)
const CUT = { ...NO_BARS, top: 0.13, bottom: 0.13 }

test('bars are measured above and below, and at the sides', () => {
  assert.deepEqual(find(() => 90), [0, 0, false])
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 12 : 90), [20, 20, true])
  assert.deepEqual(find(x => x < 40 || x > 279 ? 0 : 90, true), [40, 40, true])
  assert.equal(find(() => 5), null)
  // One letter in the lower bar
  assert.deepEqual(find((x, y) => (y < 20 || y > 159) && !(x === 5 && y === 179) ? 0 : 90), [0, 0, false])
})

test('each bar has its own size when they differ by a line or two', () => {
  assert.deepEqual(find((x, y) => y < 20 || y > 157 ? 0 : 90), [20, 22, true])
  // The black of a real video is a little lighter at the edge
  assert.deepEqual(find((x, y) => y < 20 ? 0 : y > 157 ? (162 - y) * 5 : 90), [20, 22, true])
  // So much is a dark part of the picture
  assert.deepEqual(find((x, y) => y < 20 || y > 150 ? 0 : 90).slice(0, 2), [20, 20])
})

test('the soft line at the edge belongs to the bar, a picture that is only darker there does not', () => {
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 0 : y === 20 || y === 159 ? 30 + x % 40 : 200), [21, 21, true])
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 0 : y === 20 || y === 159 ? 60 : 90), [20, 20, true])
})

test('a title on black has no straight edge', () => {
  assert.deepEqual(find((x, y) => x > 120 && x < 199 && y > 39 && y < 140 ? 200 : 0), [40, 40, false])
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.2, false))), NO_BARS)
})

test('bars are cut after some pictures, black ones do not count', () => {
  const watch = createBarWatch()
  assert.deepEqual(last(watch, null, bar(0.13), bar(0.13), null, bar(0.13)), NO_BARS)
  assert.deepEqual(last(watch, bar(0.25)), CUT)
  assert.equal(last(watch, null), last(watch, null))
  // One picture that was measured a little smaller does not decide
  assert.deepEqual(last(createBarWatch(), bar(0.13), bar(0.128), bar(0.13), bar(0.13)), CUT)
})

test('dark scenes are not bars', () => {
  assert.deepEqual(last(createBarWatch(), ...[0.2, 0.1, 0.16, 0.23].map(size => bar(size))), NO_BARS)
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.4))), NO_BARS)
})

test('what appears in a bar is shown at once, and after the second time for good', () => {
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(4, bar(0.13))), CUT)
  assert.deepEqual(last(watch, none), NO_BARS)
  assert.deepEqual(last(watch, ...times(19, bar(0.13))), NO_BARS)
  assert.deepEqual(last(watch, bar(0.13)), CUT)
  assert.deepEqual(last(watch, none, ...times(50, bar(0.13))), NO_BARS)
})
