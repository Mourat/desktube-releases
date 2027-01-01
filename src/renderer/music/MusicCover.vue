<template>
  <span
    class="musicCover"
    :class="{ grid: shown.length > 1 }"
  >
    <img
      v-for="(picture, index) in shown"
      :key="index"
      :src="resizePicture(picture, shown.length > 1 ? size / 2 : size)"
      loading="lazy"
      alt=""
    >
    <FontAwesomeIcon
      v-if="shown.length === 0"
      :icon="['fas', 'music']"
    />
  </span>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed } from 'vue'

import { coverOf } from './queue'
import { resizePicture } from './parse'

const props = defineProps({
  /** Of the songs in a playlist, or the one picture of anything else */
  pictures: {
    type: Array,
    required: true
  },
  size: {
    type: Number,
    required: true
  }
})

const shown = computed(() => coverOf(props.pictures))
</script>
