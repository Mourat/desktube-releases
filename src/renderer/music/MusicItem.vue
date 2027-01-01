<template>
  <div
    class="musicItem"
    :class="{ asCard: isCard, isCurrent: isActive }"
    @contextmenu="showMenu"
  >
    <span
      v-if="item.number && !isCard"
      class="number"
    >
      <span>{{ item.number }}</span>
      <FontAwesomeIcon :icon="stateIcon" />
    </span>
    <span
      v-else
      class="picture"
      :class="{ round: item.isArtist }"
    >
      <MusicCover
        :pictures="item.pictures ?? [item.picture]"
        :size="isCard ? 360 : 96"
      />
      <span
        v-if="isSong"
        class="playState"
      ><FontAwesomeIcon :icon="stateIcon" /></span>
    </span>
    <span class="texts">
      <span class="titleLine">
        <!-- It covers the whole item, see music.css -->
        <component
          :is="isSong ? 'button' : RouterLink"
          class="title"
          :to="isSong ? undefined : item.to ?? pageAddress(item)"
          :type="isSong ? 'button' : undefined"
          :title="item.title"
          :aria-current="isActive ? 'true' : null"
          dir="auto"
          @click="isSong && (isActive ? togglePlay() : emit('play'))"
        >{{ item.title }}</component>
        <FontAwesomeIcon
          v-if="item.clipId && !isCard"
          class="clipMark"
          role="img"
          :aria-label="$t('App.Has clip')"
          :icon="['fas', 'yt-music-video']"
        />
      </span>
      <span
        class="subtitle"
        dir="auto"
      ><FontAwesomeIcon
        v-if="isSong && isSaved(item.videoId)"
        class="savedMark"
        role="img"
        :aria-label="$t('App.Saved song')"
        :icon="['fas', 'yt-download']"
      />{{ subtitle[0] }}<RouterLink
        v-if="subtitle[1]"
        :to="pageAddress({ browseId: item.artistId })"
      >{{ subtitle[1] }}</RouterLink>{{ subtitle[2] }}</span>
    </span>
    <span
      v-if="isSong && !isCard"
      class="duration"
    >{{ item.duration }}</span>
    <button
      v-if="isSong"
      class="more"
      type="button"
      :aria-label="$t('App.More')"
      :title="$t('App.More')"
      @click="showMenu"
    >
      <FontAwesomeIcon :icon="['fas', 'ellipsis-v']" />
    </button>
  </div>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'

import MusicCover from './MusicCover.vue'

import { openMenu, pageAddress } from './addresses'
import { isSaved } from './offline'
import { isGoing, song, togglePlay } from './player'

const props = defineProps({
  /** @type {import('vue').PropType<import('./parse').Song | import('./parse').Page>} */
  item: {
    type: Object,
    required: true
  },
  /** A large picture with the text below it */
  isCard: Boolean,
  /** For the queue, where the same song may stand twice */
  isCurrent: {
    type: Boolean,
    default: undefined
  }
})
const emit = defineEmits(['play'])

const isSong = computed(() => props.item.type === 'song')
const isActive = computed(() => props.isCurrent ?? (isSong.value && props.item.videoId === song.value?.videoId))
// What a press does
const stateIcon = computed(() => ['fas', isActive.value && isGoing.value ? 'pause' : 'yt-play-filled'])

/** Before the artist, the artist as a link, and after */
const subtitle = computed(() => {
  const { artist, artistId, subtitle: text } = props.item
  const start = artistId && artist ? text.indexOf(artist) : -1
  return start < 0 ? [text] : [text.slice(0, start), artist, text.slice(start + artist.length)]
})

/** @param {MouseEvent} event */
function showMenu(event) {
  if (!isSong.value) { return }
  event.preventDefault()
  const { left, bottom } = event.currentTarget.getBoundingClientRect()
  // The keyboard has no place
  const isMouse = event.clientX > 0
  openMenu.value = { song: props.item, x: isMouse ? event.clientX : left, y: isMouse ? event.clientY : bottom }
}
</script>
