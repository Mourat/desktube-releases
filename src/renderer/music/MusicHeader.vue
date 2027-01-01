<template>
  <header
    class="musicHeader"
    :class="{ artist: header.isArtist }"
  >
    <MusicCover
      v-if="header.picture || header.pictures"
      class="headerPicture"
      :pictures="header.pictures ?? [header.picture]"
      :size="540"
    />
    <div class="headerTexts">
      <h1 dir="auto">
        {{ header.title }}
      </h1>
      <p>
        <RouterLink
          v-if="header.artistId"
          :to="pageAddress({ browseId: header.artistId })"
          dir="auto"
        >
          {{ header.artist }}
        </RouterLink>
        {{ header.subtitle }}
      </p>
      <button
        v-if="header.description"
        class="description"
        type="button"
        :aria-expanded="isWhole"
        @click="isWhole = !isWhole"
      >
        <span dir="auto">{{ header.description }}</span>
      </button>
      <div
        v-if="hasSongs"
        class="headerButtons"
      >
        <button
          class="filledButton"
          type="button"
          @click="emit('play')"
        >
          <FontAwesomeIcon :icon="['fas', isPlaying ? 'pause' : 'yt-play-filled']" />
          {{ isPlaying ? t('App.Pause') : t('App.Play') }}
        </button>
        <button
          class="tonalButton"
          type="button"
          @click="emit('shuffle')"
        >
          <FontAwesomeIcon :icon="['fas', 'random']" />
          {{ t('App.Shuffle') }}
        </button>
        <button
          v-if="header.mix && header.isArtist"
          class="tonalButton"
          type="button"
          @click="emit('mix')"
        >
          <FontAwesomeIcon :icon="['fas', 'tower-broadcast']" />
          {{ t('App.Mix') }}
        </button>
      </div>
    </div>
  </header>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import MusicCover from './MusicCover.vue'

import { pageAddress } from './addresses'

const props = defineProps({
  /** As in `MusicPage` of parse.js, for an own playlist only a title and a subtitle */
  header: {
    type: Object,
    required: true
  },
  hasSongs: Boolean,
  isPlaying: Boolean
})
const emit = defineEmits(['play', 'shuffle', 'mix'])

const { t } = useI18n()
const isWhole = ref(false)
watch(() => props.header, () => { isWhole.value = false })
</script>
