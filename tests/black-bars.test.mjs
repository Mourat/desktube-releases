import assert from 'node:assert/strict'
import test from 'node:test'

import { createBarWatch, findBars, NO_BARS } from '../src/renderer/music/black-bars.js'

const [WIDTH, HEIGHT] = [320, 180]
/** In lines @param {(x: number, y: number) => number} brightness */
function find (brightness, isSideways) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  for (let i = 0; i < WIDTH * HEIGHT; i++) { data.fill(brightness(i % WIDTH, Math.floor(i / WIDTH)), i * 4, i * 4 + 3) }
  const lines = isSideways ? WIDTH : HEIGHT
  return findBars({ data, width: WIDTH, height: HEIGHT }, isSideways).flatMap(({ size, hasEdge }) => [Math.floor(size * lines), hasEdge])
}
const bar = (size, hasEdge = true) => [{ size, hasEdge }, { size, hasEdge }]
const none = bar(0)
const dark = bar(0.5, false)
const times = (n, pair) => Array.from({ length: n }, () => pair)
/** Above and below only */
const last = (watch, ...pairs) => pairs.map(pair => watch(pair, none)).at(-1)
const CUT = { ...NO_BARS, top: 0.13, bottom: 0.13 }

test('bars are measured above and below, and at the sides', () => {
  assert.deepEqual(find(() => 90), [0, true, 0, true])
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 12 : 90), [20, true, 20, true])
  assert.deepEqual(find(x => x < 40 || x > 279 ? 0 : 90, true), [40, true, 40, true])
  assert.deepEqual(find(() => 5), [90, false, 90, false])
  // One letter in the lower bar
  assert.equal(find((x, y) => (y < 20 || y > 159) && !(x === 5 && y === 179) ? 0 : 90)[2], 0)
  // The black of a real video is a little lighter at the edge
  assert.deepEqual(find((x, y) => y < 20 ? 0 : y > 157 ? (162 - y) * 5 : 90), [20, true, 22, true])
})

test('the soft line at the edge belongs to the bar, a picture that is only darker there does not', () => {
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 0 : y === 20 || y === 159 ? 30 + x % 40 : 200), [21, true, 21, true])
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 0 : y === 20 || y === 159 ? 60 : 90), [20, true, 20, true])
})

test('a title on black and a picture that slowly gets lighter have no edge', () => {
  assert.deepEqual(find((x, y) => x > 130 && x < 189 && y > 39 && y < 140 ? 200 : 0), [40, false, 40, false])
  assert.equal(find((x, y) => y)[1], false)
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.2, false))), NO_BARS)
})

test('bars are cut after four edges', () => {
  const watch = createBarWatch()
  assert.deepEqual(last(watch, bar(0.13), bar(0.13), bar(0.13)), NO_BARS)
  assert.deepEqual(last(watch, bar(0.13)), CUT)
  assert.equal(last(watch, dark), last(watch, dark))
  // Two bars of their own size
  assert.deepEqual(last(createBarWatch(), ...times(4, [bar(0.13)[0], bar(0.133)[0]])), { ...CUT, bottom: 0.133 })
  assert.deepEqual(last(createBarWatch(), ...times(30, [bar(0.13)[0], bar(0.2)[0]])), NO_BARS)
})

test('a dark video shows its edges seldom, and not on both sides at once', () => {
  const [above, below] = [[bar(0.13)[0], dark[1]], [bar(0.3, false)[0], bar(0.13)[1]]]
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(30, dark), above, above, ...times(20, dark), above, above, below, below, dark, below), NO_BARS)
  assert.deepEqual(last(watch, below), CUT)
})

test('dark scenes are not bars', () => {
  assert.deepEqual(last(createBarWatch(), ...[0.23, 0.2, 0.16, 0.1].map(size => bar(size))), NO_BARS)
  assert.deepEqual(last(createBarWatch(), bar(0.13), bar(0.13), bar(0.13), none, bar(0.13)), NO_BARS)
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.4))), NO_BARS)
})

test('nothing is cut after the first 30 s', () => {
  assert.deepEqual(last(createBarWatch(), ...times(56, dark), ...times(4, bar(0.13))), CUT)
  assert.deepEqual(last(createBarWatch(), ...times(57, dark), ...times(50, bar(0.13))), NO_BARS)
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(300, bar(0.13))), CUT)
  assert.deepEqual(last(watch, none, ...times(50, bar(0.13))), NO_BARS)
})

test('what appears in a bar is shown at once', () => {
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(4, bar(0.13))), CUT)
  assert.deepEqual(last(watch, none), NO_BARS)
  assert.deepEqual(last(watch, ...times(19, bar(0.13))), NO_BARS)
  assert.deepEqual(last(watch, bar(0.13)), CUT)
})
