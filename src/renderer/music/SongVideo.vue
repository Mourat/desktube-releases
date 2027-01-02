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

import { noteFailure } from '../helpers/player/connection-loss'
import { showToast } from '../helpers/utils'
import { createBarWatch, findBars, NO_BARS } from './black-bars'
import { clip, cut, failClip, isClipGoing, wantedLines } from './clip'
import { followSound } from './song-video'
import { getPosition } from './sound'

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

/** The kind of file that is loaded, as "video/webm" */
let type = ''
/** @param {string} [without] a kind of file */
const follow = (without) => followSound(video.value, id, closing.signal, {
  getLines: wantedLines,
  onQuality: (lines, qualities, mimeType) => {
    Object.assign(clip, { lines, qualities })
    type = mimeType.split(';', 1)[0]
  },
  // Loaded again it is shown already, and its bars are known
  onShown: () => { if (!clip.isShown) { show() } else if (isClipGoing.value) { play() } },
  without
})

onMounted(async () => {
  try {
    await follow().catch((error) => {
      // A decoder can fail at one place of a video, each time. The same picture in the other kind of file has no such place.
      // Seen with H.264 of old videos, where some pictures only look like a place to start
      if (closing.signal.aborted || video.value.error?.code !== MediaError.MEDIA_ERR_DECODE) { throw error }
      noteFailure({ video: id, time: Math.round(getPosition()), reason: `${type}: ${video.value.error.message}`, then: 'other kind of file' })
      return follow(type)
    })
  } catch (error) {
    if (closing.signal.aborted) { return }
    console.warn('No video', id, error)
    noteFailure({ video: id, time: Math.round(getPosition()), code: error.code, reason: error.message, then: 'cover' })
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
