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

onMounted(() => {
  const { width, height } = canvas.value
  // The blur needs a canvas of its own: a filter and a small share at once leave only a few shades, which are seen as stripes
  const blurred = new OffscreenCanvas(width, height).getContext('2d')
  blurred.filter = 'blur(8px) saturate(1.4) brightness(0.8)'
  const context = canvas.value.getContext('2d', { colorType: 'float16' })
  context.globalAlpha = SHARE

  timer = setInterval(() => {
    const video = getVideo()
    if (!isAppShown.value || !(video?.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA)) { return }
    // Nothing is seen around a video on the whole screen, and nothing at all in a light theme
    if (document.fullscreenElement?.contains(canvas.value) === false || !canvas.value.checkVisibility()) { return }
    equal = video.currentTime === lastTime ? equal + 1 : 0
    lastTime = video.currentTime
    if (equal >= ENOUGH) { return }
    blurred.drawImage(video, 0, 0, width, height)
    context.drawImage(blurred.canvas, 0, 0)
  }, PAUSE)
})

onBeforeUnmount(() => clearInterval(timer))
</script>
