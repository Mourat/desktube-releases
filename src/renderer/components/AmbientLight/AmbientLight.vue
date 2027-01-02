<template>
  <!-- Smaller ones are drawn by the processor, which is slow for a 4K picture -->
  <canvas
    ref="canvas"
    width="192"
    height="108"
    aria-hidden="true"
  />
</template>

<script setup>
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

import { isAppShown } from '../../helpers/app-shown'
import { NO_BARS } from '../../music/black-bars'
import { stretchEdges } from './edges'

/** In milliseconds */
const PAUSE = 100
/** Each picture changes the light by this share, so the light follows the video in about a second */
const SHARE = 0.1
/** After so many equal pictures the light of a paused video is complete */
const ENOUGH = 60

const { getVideo, bars } = defineProps({
  /** @type {import('vue').PropType<() => HTMLVideoElement | null | undefined>} */
  getVideo: {
    type: Function,
    required: true
  },
  /** Parts of the picture that are not shown, see music/black-bars.js @type {import('vue').PropType<import('../../music/black-bars').Bars>} */
  bars: {
    type: Object,
    default: () => NO_BARS
  }
})

const canvas = useTemplateRef('canvas')
let timer
let lastTime = -1
let equal = 0

/** @param {string} [filter] */
function makeCanvas(filter = 'none') {
  const context = new OffscreenCanvas(canvas.value.width, canvas.value.height).getContext('2d')
  context.filter = filter
  return context
}

/** @param {HTMLVideoElement} video @returns {DOMRect} the part that is shown, in pixels of the video */
function partOf({ videoWidth: width, videoHeight: height }) {
  return new DOMRect(width * bars.left, height * bars.top, width * (1 - bars.left - bars.right), height * (1 - bars.top - bars.bottom))
}

/** @param {HTMLVideoElement} video @param {DOMRect} part @returns {DOMRect} its place, without the black bars of the player */
function pictureOf(video, part) {
  const { x, y, width, height } = video.getBoundingClientRect()
  const scale = Math.min(width / part.width, height / part.height)
  const [w, h] = [part.width * scale, part.height * scale]
  return new DOMRect(x + (width - w) / 2, y + (height - h) / 2, w, h)
}

onMounted(() => {
  const { width, height } = canvas.value
  const small = makeCanvas()
  const stretched = makeCanvas()
  // Not at once with the next step: a filter and a small share together leave only a few shades, which are seen as stripes
  const blurred = makeCanvas('blur(8px) saturate(1.4) brightness(0.8)')
  const shown = canvas.value.getContext('2d', { colorType: 'float16' })
  shown.globalAlpha = SHARE

  timer = setInterval(() => {
    const video = getVideo()
    if (!isAppShown.value || !video?.videoWidth || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) { return }
    // Nothing is seen around a video on the whole screen, and nothing at all in a light theme
    if (document.fullscreenElement?.contains(canvas.value) === false || !canvas.value.checkVisibility()) { return }
    equal = video.currentTime === lastTime ? equal + 1 : 0
    lastTime = video.currentTime
    if (equal >= ENOUGH) { return }

    const light = canvas.value.getBoundingClientRect()
    const part = partOf(video)
    const picture = pictureOf(video, part)
    const [perX, perY] = [width / light.width, height / light.height]
    const rows = stretchEdges(height, (picture.y - light.y) * perY, picture.height * perY, height)
    small.drawImage(video, part.x, part.y, part.width, part.height, 0, 0, width, height)
    for (const column of stretchEdges(width, (picture.x - light.x) * perX, picture.width * perX, width)) {
      for (const row of rows) {
        stretched.drawImage(small.canvas, column.from, row.from, column.size, row.size, column.to, row.to, column.length, row.length)
      }
    }
    blurred.drawImage(stretched.canvas, 0, 0)
    shown.drawImage(blurred.canvas, 0, 0)
  }, PAUSE)
})

onBeforeUnmount(() => clearInterval(timer))
</script>
