<template>
  <video
    ref="video"
    class="songVideo"
    :class="{ isShown: clip.isShown }"
    :style="{ '--bar-x': clip.bars.x, '--bar-y': clip.bars.y, '--ratio': ratio }"
    muted
    playsinline
    disablepictureinpicture
    @resize="ratio = video.videoWidth / video.videoHeight || ratio"
  />
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { showToast } from '../helpers/utils'
import { createBarWatch, findBars } from './black-bars'
import { clip, failClip, isClipGoing, wantedLines } from './clip'
import { followSound } from './song-video'

const { id } = defineProps({
  id: {
    type: String,
    required: true
  }
})

const { t } = useI18n()
const video = useTemplateRef('video')
const closing = new AbortController()
const ratio = ref(16 / 9)

/** Two pictures in a second are enough, in half of the size */
const LOOK_EVERY = 500
const WIDTH = 960
const HEIGHT = 540
let looking

function lookForBars() {
  const small = new OffscreenCanvas(WIDTH, HEIGHT).getContext('2d', { willReadFrequently: true })
  const watchBars = createBarWatch()
  looking = setInterval(() => {
    if (!isClipGoing.value || video.value.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) { return }
    small.drawImage(video.value, 0, 0, WIDTH, HEIGHT)
    const bars = watchBars(findBars(small.getImageData(0, 0, WIDTH, HEIGHT).data, WIDTH, HEIGHT))
    if (bars.x !== clip.bars.x || bars.y !== clip.bars.y) { clip.bars = bars }
  }, LOOK_EVERY)
}

function show() {
  clip.isShown = true
  lookForBars()
  watch(isClipGoing, (isGoing) => {
    if (isGoing) { video.value?.play().catch(() => {}) } else { video.value?.pause() }
  }, { immediate: true })
}

onMounted(async () => {
  try {
    await followSound(video.value, id, closing.signal, {
      getLines: wantedLines,
      onQuality: (lines, qualities) => { Object.assign(clip, { lines, qualities }) },
      onShown: show
    })
  } catch (error) {
    if (closing.signal.aborted) { return }
    console.warn('No video', id, error)
    failClip()
    showToast(t('App.Clip does not load'))
  }
})

defineExpose({ getVideo: () => video.value })

onBeforeUnmount(() => {
  closing.abort()
  clearInterval(looking)
  clip.isShown = false
  clip.bars = { x: 0, y: 0 }
})
</script>
