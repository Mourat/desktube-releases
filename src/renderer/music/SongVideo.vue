<template>
  <video
    ref="video"
    class="songVideo"
    :class="{ isShown: clip.isShown }"
    muted
    playsinline
    disablepictureinpicture
  />
</template>

<script setup>
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import { showToast } from '../helpers/utils'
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

function show() {
  clip.isShown = true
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
  clip.isShown = false
})
</script>
