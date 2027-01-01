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
import { stretchEdges } from './edges'

/** In milliseconds */
const PAUSE = 100
/** Each picture changes the light by this share, so the light follows the video in about a second */
const SHARE = 0.1
/** After so many equal pictures the light of a paused video is complete */
const ENOUGH = 60

const { getVideo } = defineProps({
  /** @type {import('vue').PropType<() => HTMLVideoElement | null | undefined>} */
  getVideo: {
    type: Function,
    required: true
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

/** @param {HTMLVideoElement} video @returns {DOMRect} without the black bars of the player */
function pictureOf(video) {
  const { x, y, width, height } = video.getBoundingClientRect()
  const scale = Math.min(width / video.videoWidth, height / video.videoHeight)
  const [w, h] = [video.videoWidth * scale, video.videoHeight * scale]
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
    const picture = pictureOf(video)
    const [perX, perY] = [width / light.width, height / light.height]
    const rows = stretchEdges(height, (picture.y - light.y) * perY, picture.height * perY, height)
    small.drawImage(video, 0, 0, width, height)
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
