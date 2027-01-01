/** This share of the picture at each side gives the colours of the light */
const EDGE = 0.06

/**
 * Cuts one axis in three: the edges of the picture are stretched to the ends of the light, so that beside each place of an edge there is its own colour.
 * This file has no imports, so that the tests can use it without a build.
 * @param {number} size of the picture
 * @param {number} start of the picture in the light
 * @param {number} length of the picture in the light
 * @param {number} total size of the light
 * @returns {{ from: number, size: number, to: number, length: number }[]}
 */
export function stretchEdges(size, start, length, total) {
  const cuts = [0, EDGE, 1 - EDGE, 1].map(share => Math.round(share * size))
  const places = [0, start + EDGE * length, start + (1 - EDGE) * length, total].map(place => Math.round(Math.min(Math.max(place, 0), total)))
  return [0, 1, 2].map(i => ({ from: cuts[i], size: cuts[i + 1] - cuts[i], to: places[i], length: places[i + 1] - places[i] }))
}
