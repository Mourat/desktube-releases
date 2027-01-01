/** Which songs have a real video, and in which quality. See tests/clip.test.mjs */

import { qualityOf } from '../helpers/player/shown-quality.js'

/** Bits for each pixel in a second. A cover that stands still needs next to nothing, moving pictures 0.6 and more */
const MOVING_RATE = 0.25
/** Of 255: how much two pictures of one video differ */
const MOVING_CHANGE = 8

/** @param {{ width: number, height: number }} format @returns {number} the number before the "p" */
export const linesOf = ({ width, height }) => qualityOf(width, height)
/** H.264 plays on every device without work for the processor */
const picturesOf = (formats) => formats.filter(({ mimeType }) => mimeType.startsWith('video/mp4; codecs="avc1')).sort((a, b) => linesOf(a) - linesOf(b))

/** @param {{ mimeType: string, width: number, height: number, rate: number }[]} formats @returns {boolean} */
export function hasRateOfMovement(formats) {
  const pictures = picturesOf(formats)
  const format = pictures.find(picture => linesOf(picture) >= 360) ?? pictures.at(-1)
  return !!format && format.rate / (format.width * format.height) >= MOVING_RATE
}

/**
 * A cover with a line of sound on it, or one text after another, needs some data too. Such pictures are nearly the same everywhere
 * @param {ArrayLike<number>[]} pictures the colours (RGBA) of small pictures from the whole video
 */
export function isMoving(pictures) {
  const changes = pictures.slice(1).map((picture, i) => {
    let sum = 0
    for (let place = 0; place < picture.length; place++) { sum += Math.abs(picture[place] - pictures[i][place]) }
    // The fourth value never changes
    return sum / (picture.length * 0.75)
  }).sort((a, b) => a - b)
  // The one in the middle: a title at the start does not count
  return changes.length > 0 && changes[Math.floor(changes.length / 2)] >= MOVING_CHANGE
}

/**
 * H.264 ends at 1080 lines, VP9 goes on up to 4K
 * @template {{ mimeType: string, width: number, height: number }} T
 * @param {T[]} formats
 * @returns {T[]} the smallest first
 */
export function clipFormats(formats) {
  const pictures = picturesOf(formats)
  const most = Math.max(0, ...pictures.map(linesOf))
  // Not the ones in HDR
  const large = formats.filter(format => /^video\/webm; codecs="vp(?:9"|09\.00)/.test(format.mimeType) && linesOf(format) > most)
  return [...pictures, ...large.sort((a, b) => linesOf(a) - linesOf(b))]
}

/**
 * @template {{ mimeType: string, width: number, height: number }} T
 * @param {T[]} formats
 * @param {number} lines the most that the user wants
 * @returns {T | undefined}
 */
export function chooseClipFormat(formats, lines) {
  const pictures = clipFormats(formats)
  return pictures.findLast(picture => linesOf(picture) <= lines) ?? pictures[0]
}
