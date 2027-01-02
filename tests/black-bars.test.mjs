import assert from 'node:assert/strict'
import test from 'node:test'

import { createBarWatch, findBars, NO_BARS } from '../src/renderer/music/black-bars.js'

const [WIDTH, HEIGHT] = [320, 180]
/** In lines @param {(x: number, y: number) => number} brightness */
function find (brightness, isSideways) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  for (let i = 0; i < WIDTH * HEIGHT; i++) { data.fill(brightness(i % WIDTH, Math.floor(i / WIDTH)), i * 4, i * 4 + 3) }
  const lines = isSideways ? WIDTH : HEIGHT
  return findBars({ data, width: WIDTH, height: HEIGHT }, isSideways).flatMap(({ size, light }) => [Math.floor(size * lines), light > 0.05])
}
const side = (size, light, lines = 480) => ({ size, clean: size, light, isLong: size > 0.02 && light > 0.5, lines })
const bar = (size, hasEdge = true) => [side(size, hasEdge ? 1 : 0), side(size, hasEdge ? 1 : 0)]
const none = bar(0)
const dark = bar(0.5, false)
const times = (n, pair) => Array.from({ length: n }, () => pair)
/** Above and below only */
const last = (watch, ...pairs) => pairs.map(pair => watch(pair, none)).at(-1)
const CUT = { ...NO_BARS, top: 0.13, bottom: 0.13 }

test('bars are measured above and below, and at the sides', () => {
  assert.deepEqual(find(() => 90), [0, true, 0, true])
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 6 : 90), [20, true, 20, true])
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

test('a picture that slowly gets lighter has no edge, and a title on black is too far from it', () => {
  assert.equal(find((x, y) => y)[1], false)
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.2, false))), NO_BARS)
  const title = find((x, y) => x > 130 && x < 189 && y > 69 && y < 110 ? 200 : 0)
  assert.deepEqual(title, [70, true, 70, true])
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(title[0] / HEIGHT))), NO_BARS)
})

test('a spot of light shows the edge of a dark video', () => {
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 0 : x > 100 && x < 125 ? 60 : 22), [20, true, 20, true])
  assert.deepEqual(find((x, y) => y < 20 || y > 159 ? 0 : x > 100 && x < 110 ? 60 : 22), [20, false, 20, false])
})

test('black with lighter points, as in an old film, is no bar', () => {
  const film = (point) => find((x, y) => y < 20 || y > 159 ? x === 7 && (y === 9 || y === 170) ? point : 2 : 90)
  assert.deepEqual(film(6), [20, true, 20, true])
  assert.deepEqual(film(20), [20, false, 20, false])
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
  assert.deepEqual(last(watch, ...times(10, dark), above, above, ...times(10, dark), above, above, below, below, dark, below), NO_BARS)
  assert.deepEqual(last(watch, below), CUT)
})

test('a title with black on all four sides is not a picture with bars', () => {
  const title = [side(0.2, 0.14), side(0.2, 0.14)]
  const watch = createBarWatch()
  for (let i = 0; i < 12; i++) { assert.deepEqual(watch(bar(0.1, false), title), NO_BARS) }
  assert.deepEqual(last(watch, ...times(4, bar(0.13))), CUT)
  // The same edge in a dark video, which has bars on two sides only
  assert.deepEqual(last(createBarWatch(), ...times(4, [side(0.13, 0.14), side(0.13, 0.14)])), CUT)
})

test('a picture with the same black on all four sides stays whole, another frame is cut off as a whole', () => {
  const frame = (height, width, isDark) => [[side(height, 1), side(height, isDark ? 0 : 1)], [side(width, 1, 640), side(width, 1, 640)]]
  const cuts = (...pictures) => { const watch = createBarWatch(); return pictures.map(one => watch(...one)).at(-1) }
  // The whole picture has shrunk, or the black is equally wide in points
  assert.deepEqual(cuts(...times(30, frame(0.08, 0.083))), NO_BARS)
  assert.deepEqual(cuts(...times(30, frame(0.08, 0.06))), NO_BARS)
  assert.deepEqual(cuts(...times(4, frame(0.07, 0.17))), { top: 0.07, bottom: 0.07, left: 0.17, right: 0.17 })
  // One dark side: nothing goes alone
  assert.deepEqual(cuts(...times(30, frame(0.07, 0.17, true))), NO_BARS)
  // The narrowest black that was seen counts, and a picture that grows is shown at once
  assert.deepEqual(cuts(frame(0.07, 0.16, true), ...times(4, frame(0.07, 0.17))), { top: 0.07, bottom: 0.07, left: 0.16, right: 0.16 })
  assert.deepEqual(cuts(...times(4, frame(0.07, 0.17)), [none, none]), NO_BARS)
  // Bars above and below, and a dark scene between them
  assert.deepEqual(cuts(...times(4, [bar(0.13), bar(0.1, false)])), CUT)
})

test('dark scenes are not bars', () => {
  assert.deepEqual(last(createBarWatch(), ...[0.23, 0.2, 0.16, 0.1].map(size => bar(size))), NO_BARS)
  assert.deepEqual(last(createBarWatch(), bar(0.13), bar(0.13), bar(0.13), none, bar(0.13)), NO_BARS)
  assert.deepEqual(last(createBarWatch(), ...times(30, bar(0.4))), NO_BARS)
})

test('nothing is cut after the first 15 s', () => {
  assert.deepEqual(last(createBarWatch(), ...times(26, dark), ...times(4, bar(0.13))), CUT)
  assert.deepEqual(last(createBarWatch(), ...times(27, dark), ...times(50, bar(0.13))), NO_BARS)
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(300, bar(0.13))), CUT)
  assert.deepEqual(last(watch, none, ...times(50, bar(0.13))), NO_BARS)
})

test('what appears in a bar is shown at once', () => {
  const watch = createBarWatch()
  assert.deepEqual(last(watch, ...times(4, bar(0.13))), CUT)
  assert.deepEqual(last(watch, none), NO_BARS)
  assert.deepEqual(last(watch, ...times(9, bar(0.13))), NO_BARS)
  assert.deepEqual(last(watch, bar(0.13)), CUT)
})
