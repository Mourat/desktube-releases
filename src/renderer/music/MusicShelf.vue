<template>
  <section class="musicShelf">
    <div
      v-if="title || more || isMovable"
      class="shelfHead"
    >
      <h2 dir="auto">
        {{ title }}
      </h2>
      <slot name="buttons" />
      <RouterLink
        v-if="more"
        class="outlinedButton shelfMore"
        :to="pageAddress(more)"
      >
        {{ t('App.Show all') }}
      </RouterLink>
      <template v-if="isMovable">
        <button
          v-for="{ step, label, icon, isLast } in arrows"
          :key="step"
          class="shelfArrow"
          type="button"
          :aria-label="label"
          :title="label"
          :disabled="isLast"
          @click="move(step)"
        >
          <FontAwesomeIcon :icon="['fas', icon]" />
        </button>
      </template>
    </div>
    <div
      ref="list"
      :class="layout"
      @scroll.passive="measure"
    >
      <MusicItem
        v-for="(item, number) in items"
        :key="number"
        :item="item"
        :is-card="layout === 'cardRow' || layout === 'cardGrid'"
        @play="emit('play', item)"
      />
    </div>
  </section>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import MusicItem from './MusicItem.vue'

import { pageAddress } from './addresses'

const props = defineProps({
  title: {
    type: String,
    default: ''
  },
  /** @type {import('vue').PropType<(import('./parse').Song | import('./parse').Page)[]>} */
  items: {
    type: Array,
    required: true
  },
  /** @type {import('vue').PropType<'cardRow' | 'songColumns' | 'cardGrid' | 'rowList'>} the first two go to the side */
  layout: {
    type: String,
    required: true
  },
  /** @type {import('vue').PropType<{ browseId: string, params?: string } | null>} */
  more: {
    type: Object,
    default: null
  }
})
const emit = defineEmits(['play'])

const { t } = useI18n()
const list = useTemplateRef('list')
const isStart = ref(true)
const isEnd = ref(true)
const isMovable = computed(() => !isStart.value || !isEnd.value)
const arrows = computed(() => [
  { step: -1, label: t('App.Back'), icon: 'angle-left', isLast: isStart.value },
  { step: 1, label: t('App.Further'), icon: 'angle-right', isLast: isEnd.value }
])

function measure() {
  const { scrollLeft, scrollWidth, clientWidth } = list.value
  // From right to left it counts below zero
  const place = Math.abs(scrollLeft)
  isStart.value = place < 2
  isEnd.value = place + clientWidth > scrollWidth - 2
}

/** @param {number} step */
function move(step) {
  const direction = getComputedStyle(list.value).direction === 'rtl' ? -1 : 1
  list.value.scrollBy({ left: step * direction * list.value.clientWidth * 0.9, behavior: 'smooth' })
}

const observer = new ResizeObserver(measure)
onMounted(() => observer.observe(list.value))
onBeforeUnmount(() => observer.disconnect())
watch(() => props.items, () => nextTick(measure))
</script>
