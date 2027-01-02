<template>
  <video
    ref="video"
    class="songVideo"
    :class="{ isShown: clip.isShown }"
    :style="{ '--bar-top': cut.top, '--bar-bottom': cut.bottom, '--bar-left': cut.left, '--bar-right': cut.right, '--ratio': ratio }"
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
import { createBarWatch, findBars, NO_BARS } from './black-bars'
import { clip, cut, failClip, isClipGoing, wantedLines } from './clip'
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

/** Two pictures in a second are enough */
const LOOK_EVERY = 500
/** Across the bars each line of the video counts, along them so many points are enough */
const POINTS = 480
let looking

function lookForBars() {
  const small = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
  const watchBars = createBarWatch()
  /** @param {number} width @param {number} height */
  const read = (width, height) => {
    Object.assign(small.canvas, { width, height })
    small.drawImage(video.value, 0, 0, width, height)
    return small.getImageData(0, 0, width, height)
  }
  looking = setInterval(() => {
    const { readyState, videoWidth, videoHeight } = video.value
    if (!isClipGoing.value || readyState < HTMLMediaElement.HAVE_CURRENT_DATA) { return }
    clip.bars = watchBars(findBars(read(POINTS, videoHeight)), findBars(read(videoWidth, POINTS), true))
  }, LOOK_EVERY)
}

function show() {
  clip.isShown = true
  lookForBars()
  watch(isClipGoing, (isGoing) => {
    if (isGoing) { play() } else { video.value?.pause() }
  }, { immediate: true })
}

const play = () => video.value?.play().catch(() => {})

/** @param {boolean} hasH264 */
const follow = (hasH264) => followSound(video.value, id, closing.signal, {
  getLines: wantedLines,
  onQuality: (lines, qualities) => { Object.assign(clip, { lines, qualities }) },
  // Loaded again it is shown already, and its bars are known
  onShown: () => { if (!clip.isShown) { show() } else if (isClipGoing.value) { play() } },
  hasH264
})

onMounted(async () => {
  try {
    await follow(true).catch((error) => {
      // Some old videos have pictures in H.264 that only look like a place to start. After a jump the decoder begins there and fails
      if (closing.signal.aborted || video.value.error?.code !== MediaError.MEDIA_ERR_DECODE) { throw error }
      return follow(false)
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
  clip.bars = NO_BARS
})
</script>
