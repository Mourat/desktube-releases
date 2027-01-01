import { mainColor } from './cover-color'
import { resizePicture } from './parse'

const COLOR_SIZE = 32

/** @param {ImageBitmap} source @returns {string} the hue and the saturation for hsl() */
function colorOf(source) {
  const canvas = new OffscreenCanvas(COLOR_SIZE, COLOR_SIZE).getContext('2d')
  canvas.drawImage(source, 0, 0, COLOR_SIZE, COLOR_SIZE)
  const { hue, saturation } = mainColor(canvas.getImageData(0, 0, COLOR_SIZE, COLOR_SIZE).data)
  return `${hue} ${saturation}%`
}

/** An `<img>` of another site keeps its pixels to itself @param {string} url */
export const loadPixels = async (url) => createImageBitmap(await (await fetch(url)).blob())

/** @param {string} picture @returns {Promise<string>} the hue and the saturation for hsl(), grey when there is no answer */
export async function colorOfCover(picture) {
  try {
    return colorOf(await loadPixels(resizePicture(picture, 60)))
  } catch (error) {
    console.warn('No colour of the cover', error)
    return '0 0%'
  }
}
