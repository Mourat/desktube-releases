<template>
  <span
    class="musicCover"
    :class="shown.length > 1 && ['grid', `of${shown.length}`]"
  >
    <img
      v-for="(picture, index) in shown"
      :key="index"
      :src="coverAddress(picture, shown.length > 1 ? size / 2 : size)"
      loading="lazy"
      alt=""
      @error="$event.target.style.visibility = 'hidden'"
      @load="$event.target.style.visibility = ''"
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

import { coverAddress } from './offline'
import { coverOf } from './queue'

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
