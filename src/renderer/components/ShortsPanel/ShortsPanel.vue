<template>
  <section
    class="shortsPanel"
    :aria-label="title"
    @keydown.esc="emit('close')"
  >
    <header class="header">
      <h2
        class="title"
        dir="auto"
      >
        {{ title }}
        <span
          v-if="count"
          class="count"
        >{{ count }}</span>
      </h2>
      <!-- CommentSection puts its sorting here -->
      <div class="headerActions">
        <button
          class="close"
          type="button"
          :title="$t('Close')"
          :aria-label="$t('Close')"
          @click="emit('close')"
        >
          <FontAwesomeIcon :icon="['fas', 'xmark']" />
        </button>
      </div>
    </header>
    <div class="body">
      <slot />
    </div>
  </section>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'

defineProps({
  title: {
    type: String,
    required: true
  },
  count: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['close'])
</script>

<style scoped src="./ShortsPanel.css" />
