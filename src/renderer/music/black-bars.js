/**
 * Many music videos have black bars in the picture itself. They are found here, so that the player shows the picture without them.
 * Nothing but black may be cut (owner), so in doubt the bars stay.
 * This file has no imports, so that the tests can use it without a build.
 * @typedef {{ top: number, bottom: number, left: number, right: number }} Bars the share of the picture that each bar takes
 * @typedef {{ size: number, clean: number, light: number, isLong: boolean, lines: number }} Dark how far it is black from one side, how far that is clean black,
 * which share of the line beside it is light, whether most of that line is a picture, if only a dark one, and how many lines there are
 */

/** @type {Bars} */
export const NO_BARS = { top: 0, bottom: 0, left: 0, right: 0 }

/** The black of a compressed video is not quite black */
const BLACK = 28
/** That is so only at the edge. Farther out a real bar has 6 at most, an old film and a dark scene have lighter points (25 recordings, 2027-01-02) */
const CLEAN = 12
/** Narrower ones are not worth a change */
const LEAST = 0.02
/** More than this is a dark scene: 21:9 in 4:3 has 0.22 */
const MOST = 0.3
/**
 * The edge of a bar is seen when so much of the picture beside it is light. Of a dark video it is not more
 * (three real ones, 2027-01-02: cut after 3 s from any place, and nothing is cut from the same ones without bars)
 */
const EDGE = 0.05
const LIGHT = 34
/**
 * A title stands on black that is clean on all four sides, real bars are only on two (Queen, "I Want to Break Free" and Rammstein, "Engel").
 * There the edge has to be as long as the one of a picture: a title has 0.17 at most
 */
const EDGE_ON_BLACK = 0.5
/** Beside clean black such a level is a picture already. A dark film in a frame has it along 0.65 of the line, a title along 0.17 */
const FAINT = 20
/** The black around a picture that has shrunk is the same on all sides, and it grows again (Michael Jackson, "Billie Jean": 0.006). In another frame it differs by 0.011 */
const SAME_AROUND = 0.008
/** The same in points of the video (owner) */
const SAME_POINTS = 3
/** Two bars of a video differ by a few lines. More than this is a dark part of the picture */
const DIFFERENCE = 0.01
/** The edge is soft: such a line is darker than this share of the picture beside it */
const SOFT = 0.5
/** Bars of two pictures that differ less are the same */
const SAME = 0.006
/** So many edges are needed on each side. There are two pictures in a second */
const NEEDED = 4
/** The same after something was in the bars, for example words */
const NEEDED_AGAIN = 10
/** Bars are looked for in the first 15 s only: a cut in the middle of a video disturbs more than the bars */
const PICTURES = 30

/**
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} picture RGBA, in this direction with all of its lines
 * @param {boolean} [isSideways] the bars left and right
 * @returns {[Dark, Dark]}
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
  const most = Math.ceil(lines * DIFFERENCE)
  const beside = Math.ceil(lines / 270)

  return [line => line, line => lines - 1 - line].map((side) => {
    const isBelow = (line, limit) => average(side(line), one => one < limit ? 0 : 1) === 0
    const isSoft = line => average(side(line), one => one) <= average(side(line + beside), one => one) * SOFT
    let black = 0
    while (black < lines / 2 && isBelow(black, BLACK)) { black++ }
    let clean = 0
    while (clean < black && isBelow(clean, CLEAN)) { clean++ }
    let size = black
    if (black) {
      while (size < black + most && isSoft(size)) { size++ }
      if (size === black + most) { size = black }
    }
    return {
      // Half a line more, otherwise the enlarged picture takes some black from the line outside
      size: size && (size + 0.5) / lines,
      clean: clean / lines,
      light: clean < black - most ? 0 : average(side(size + beside), one => one < LIGHT ? 0 : 1),
      isLong: clean > lines * LEAST && average(side(size + beside), one => one < FAINT ? 0 : 1) > EDGE_ON_BLACK,
      lines
    }
  })
}

/** @param {number[]} numbers */
const middle = numbers => numbers.toSorted((a, b) => a - b)[Math.floor((numbers.length - 1) / 2)]

/** Collects the edges of two opposite bars. They are at the same place in every picture, the ones of a dark scene are not */
function watchPair() {
  let cut = [0, 0]
  /** @type {[number[], number[]]} */
  let edges = [[], []]
  let needed = NEEDED
  let pictures = 0

  /** @param {[Dark, Dark]} found @param {[Dark, Dark]} others the two other sides @returns {number[]} what to cut now */
  return (found, others) => {
    // Something is in the bar: shown at once
    if (found.some(({ size }, i) => size < cut[i] - SAME)) {
      cut = [0, 0]
      needed = NEEDED_AGAIN
      edges = [[], []]
    }
    if (++pictures > PICTURES) { return cut }

    const isOnBlack = others.every(({ clean }) => clean > LEAST)
    // Two of the four sides of a frame must not go alone, see watchFrame
    const isFramed = isOnBlack && others.some(({ light }) => light > EDGE)
    if (isFramed) { return cut }
    const least = isOnBlack ? EDGE_ON_BLACK : EDGE
    edges = edges.map((sizes, i) => {
      // Where there was a picture, there is no bar
      const possible = sizes.filter(size => size - found[i].size < SAME)
      return (found[i].light > least ? [...possible, found[i].size] : possible).slice(-NEEDED_AGAIN)
    })
    const sizes = edges.map(middle)
    if (edges.every((one, i) => one.filter(size => Math.abs(size - sizes[i]) < SAME).length >= needed)) {
      if (Math.min(...sizes) > LEAST && Math.max(...sizes) < MOST && Math.abs(sizes[0] - sizes[1]) < DIFFERENCE) { cut = sizes }
    }
    return cut
  }
}

/** A picture with black on all four sides (owner, 2027-01-02): the same all around stays, because the picture may grow again, another frame is cut off as a whole */
function watchFrame() {
  let cut = null
  let edges = []
  // Of every picture, so that a dark part of it is not cut
  let least = [1, 1, 1, 1]
  let needed = NEEDED
  let pictures = 0

  /** @param {Dark[]} found all four @returns {number[] | null} what to cut now */
  return (found) => {
    if (cut && found.some(({ size }, i) => size < cut[i] - SAME)) {
      cut = null
      needed = NEEDED_AGAIN
      edges = []
      least = [1, 1, 1, 1]
    }
    if (++pictures > PICTURES) { return cut }
    least = found.map(({ size }, i) => Math.min(size, least[i]))
    if (!found.every(({ isLong }) => isLong)) { return cut }

    edges.push(found.map(({ size }) => size))
    const isSteady = found.map((_, i) => middle(edges.map(one => one[i]))).every((size, i) => edges.filter(one => Math.abs(one[i] - size) < SAME).length >= needed)
    const [height, width] = [(least[0] + least[1]) / 2, (least[2] + least[3]) / 2]
    const isSame = Math.abs(height - width) < SAME_AROUND || Math.abs(height * found[0].lines - width * found[2].lines) <= SAME_POINTS
    if (isSteady && !isSame && Math.min(...least) > LEAST && Math.max(...least) < MOST) { cut = least }
    return cut
  }
}

/** @returns {(rows: [Dark, Dark], columns: [Dark, Dark]) => Bars} the same object as long as nothing changes */
export function createBarWatch() {
  const [watchRows, watchColumns, watchAll] = [watchPair(), watchPair(), watchFrame()]
  let bars = NO_BARS
  return (rows, columns) => {
    const pairs = [...watchRows(rows, columns), ...watchColumns(columns, rows)]
    const [top, bottom, left, right] = watchAll([...rows, ...columns]) ?? pairs
    const now = { top, bottom, left, right }
    if (Object.keys(now).some(side => now[side] !== bars[side])) { bars = now }
    return bars
  }
}
