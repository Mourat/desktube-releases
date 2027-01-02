/**
 * Many music videos have black bars in the picture itself. They are found here, so that the player shows the picture without them.
 * Nothing but black may be cut (owner), so in doubt the bars stay.
 * This file has no imports, so that the tests can use it without a build.
 * @typedef {{ x: number, y: number }} Bars the share of the picture that each of the two bars takes: left and right, above and below
 */

/** The black of a compressed video is not quite black */
const BLACK = 28
/** Narrower ones are not worth a change */
const LEAST = 0.02
/** More than this is a dark scene: 21:9 in 4:3 has 0.22 */
const MOST = 0.3
/** The edge of a bar is a straight line: this share of the picture beside it is not black. A title on black has no such edge */
const EDGE = 0.4
/** So many pictures decide at the start of a video, and later. There are two in a second */
const FIRST = 4
const LATER = 20
/** A video that has shown something in its bars so often is left as it is */
const CHANCES = 2

/**
 * @param {Uint8ClampedArray} pixels RGBA
 * @param {number} width
 * @param {number} height
 * @returns {(Bars & { hasEdge: { x: boolean, y: boolean } }) | null} null: all is black
 */
export function findBars(pixels, width, height) {
  const level = (x, y) => {
    const i = (y * width + x) * 4
    return Math.max(pixels[i], pixels[i + 1], pixels[i + 2])
  }
  const count = (lines, length, levelAt) => {
    let size = 0
    const isBlackAt = (line, at) => levelAt(line, at) < BLACK
    const light = line => {
      let sum = 0
      for (let at = 0; at < length; at++) { sum += isBlackAt(line, at) ? 0 : 1 }
      return sum
    }
    // The smaller one of the two: bars are equal, dark parts of a scene are not
    while (size < lines / 2) {
      for (let at = 0; at < length; at++) {
        if (!isBlackAt(size, at) || !isBlackAt(lines - 1 - size, at)) {
          // The line between is soft: it belongs to the bar when it is far darker than the picture everywhere
          const isSoft = [[size, size + 1], [lines - 1 - size, lines - 2 - size]].every(([line, next]) => {
            for (let i = 0; i < length; i++) {
              if (!isBlackAt(line, i) && levelAt(line, i) * 3 > levelAt(next, i)) { return false }
            }
            return true
          })
          return { size: (size + (size && isSoft)) / lines, hasEdge: Math.min(light(size + 1), light(lines - 2 - size)) > length * EDGE }
        }
      }
      size++
    }
    return null
  }
  const y = count(height, width, (line, at) => level(at, line))
  const x = count(width, height, (line, at) => level(line, at))
  return x && y && { x: x.size, y: y.size, hasEdge: { x: x.hasEdge, y: y.hasEdge } }
}

/**
 * Looks at one picture after another, because a dark scene looks like bars too. Bars are there in every picture with the same size.
 * @returns {(found: ReturnType<typeof findBars>) => Bars} what to cut now
 */
export function createBarWatch() {
  const axes = ['x', 'y'].map(name => ({ name, cut: 0, seen: [], chances: CHANCES, needed: FIRST }))

  return (found) => {
    for (const axis of axes) {
      if (!found) { break }
      const size = found[axis.name]
      // Something is in the bar: shown at once
      if (size < axis.cut - 0.006) {
        axis.cut = 0
        axis.chances--
        axis.seen = []
      }
      axis.seen.push({ size, hasEdge: found.hasEdge[axis.name] })
      if (axis.seen.length < axis.needed || axis.chances <= 0) { continue }

      axis.seen = axis.seen.slice(-axis.needed)
      const least = Math.min(...axis.seen.map(one => one.size))
      const same = axis.seen.filter(one => one.hasEdge && one.size - least < 0.006).length
      if (least > LEAST && least < MOST && least > axis.cut && same >= axis.needed / 2) { axis.cut = least }
      axis.needed = LATER
    }
    return { x: axes[0].cut, y: axes[1].cut }
  }
}
