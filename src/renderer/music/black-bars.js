/**
 * Many music videos have black bars in the picture itself. They are found here, so that the player shows the picture without them.
 * Nothing but black may be cut (owner), so in doubt the bars stay.
 * This file has no imports, so that the tests can use it without a build.
 * @typedef {{ top: number, bottom: number, left: number, right: number }} Bars the share of the picture that each bar takes
 * @typedef {{ start: number, end: number, hasEdge: boolean }} Pair two bars on opposite sides
 */

/** @type {Bars} */
export const NO_BARS = { top: 0, bottom: 0, left: 0, right: 0 }

/** The black of a compressed video is not quite black */
const BLACK = 28
/** Narrower ones are not worth a change */
const LEAST = 0.02
/** More than this is a dark scene: 21:9 in 4:3 has 0.22 */
const MOST = 0.3
/** The edge of a bar is a straight line: this share of the picture beside it is not black. A title on black has no such edge */
const EDGE = 0.4
/** Two bars of a video differ by a few lines, and their edge is soft. More than this is a dark part of the picture */
const DIFFERENCE = 0.01
/** A soft line is darker than this share of the picture beside it */
const SOFT = 0.5
/** Bars of two pictures that differ less are the same */
const SAME = 0.006
/** So many pictures decide at the start of a video, and later. There are two in a second */
const FIRST = 4
const LATER = 20
/** A video that has shown something in its bars so often is left as it is */
const CHANCES = 2

/**
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} picture RGBA, in this direction with all of its lines
 * @param {boolean} [isSideways] the bars left and right
 * @returns {Pair | null} null: all is black
 */
export function findBars({ data, width, height }, isSideways = false) {
  const [lines, length] = isSideways ? [width, height] : [height, width]
  const level = (line, at) => {
    const i = (isSideways ? at * width + line : line * width + at) * 4
    return Math.max(data[i], data[i + 1], data[i + 2])
  }
  /** @param {number} line @param {(level: number) => number} value */
  const average = (line, value) => {
    let sum = 0
    for (let at = 0; at < length; at++) { sum += value(level(line, at)) }
    return sum / length
  }
  const light = line => average(line, one => one < BLACK ? 0 : 1)
  const sides = [line => line, line => lines - 1 - line]

  // Both together first: bars are nearly equal, dark parts of a scene are not
  let size = 0
  while (sides.every(side => light(side(size)) === 0)) {
    size++
    if (size >= lines / 2) { return null }
  }
  if (!size) { return { start: 0, end: 0, hasEdge: false } }

  const most = size + Math.ceil(lines * DIFFERENCE) + 1
  const beside = Math.ceil(lines / 270)
  const [start, end] = sides.map((side) => {
    let own = size
    const isSoft = () => average(side(own), one => one) <= average(side(own + beside), one => one) * SOFT
    while (own < most && (light(side(own)) === 0 || isSoft())) { own++ }
    return own < most ? own : size
  })
  return {
    // Half a line more, otherwise the enlarged picture takes some black from the line outside
    start: (start + 0.5) / lines,
    end: (end + 0.5) / lines,
    hasEdge: Math.min(light(sides[0](start + 1)), light(sides[1](end + 1))) > EDGE
  }
}

/** @param {number[]} numbers */
const middle = numbers => numbers.toSorted((a, b) => a - b)[Math.floor((numbers.length - 1) / 2)]
/** @param {Pair} pair */
const smaller = ({ start, end }) => Math.min(start, end)

/** Looks at one picture after another, because a dark scene looks like bars too. Bars are there in every picture with the same size */
function watchPair() {
  let cut = { start: 0, end: 0 }
  let seen = []
  let chances = CHANCES
  let needed = FIRST

  /** @param {Pair | null} found @returns {{ start: number, end: number }} what to cut now */
  return (found) => {
    if (!found) { return cut }
    // Something is in the bar: shown at once
    if (smaller(found) < smaller(cut) - SAME) {
      cut = { start: 0, end: 0 }
      chances--
      seen = []
    }
    seen.push(found)
    if (seen.length < needed || chances <= 0) { return cut }

    seen = seen.slice(-needed)
    const least = Math.min(...seen.map(smaller))
    const same = seen.filter(pair => pair.hasEdge && smaller(pair) - least < SAME)
    if (least > LEAST && least < MOST && same.length >= needed / 2) {
      cut = { start: middle(same.map(pair => pair.start)), end: middle(same.map(pair => pair.end)) }
    }
    needed = LATER
    return cut
  }
}

/** @returns {(rows: Pair | null, columns: Pair | null) => Bars} the same object as long as nothing changes */
export function createBarWatch() {
  const [watchRows, watchColumns] = [watchPair(), watchPair()]
  let bars = NO_BARS
  return (rows, columns) => {
    const [{ start: top, end: bottom }, { start: left, end: right }] = [watchRows(rows), watchColumns(columns)]
    const now = { top, bottom, left, right }
    if (Object.keys(now).some(side => now[side] !== bars[side])) { bars = now }
    return bars
  }
}
