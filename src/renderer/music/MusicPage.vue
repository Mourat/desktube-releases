<template>
  <div class="musicPage">
    <nav
      v-if="chips.length > 0"
      class="musicChips"
    >
      <button
        v-for="chip in chips"
        :key="chip.title"
        class="chip"
        type="button"
        :aria-pressed="chip.isSelected"
        @click="router.replace(chip.to)"
      >
        {{ chip.title }}
      </button>
    </nav>
    <template v-if="isHome">
      <MusicShelf
        :title="t('App.My playlists')"
        :items="ownPlaylists"
        layout="cardRow"
      >
        <template
          v-if="isSignedIn"
          #buttons
        >
          <button
            class="outlinedButton shelfMore"
            type="button"
            @click="isNamingPlaylist = true"
          >
            {{ t('App.New playlist') }}
          </button>
        </template>
      </MusicShelf>
      <SignInHint v-if="!isSignedIn && ownPlaylists.length === 0" />
      <p
        v-else-if="ownPlaylists.length === 0"
        class="musicNote"
      >
        {{ t('App.No music playlists') }}
      </p>
    </template>
    <MusicHeader
      v-if="page?.header"
      :header="page.header"
      :is-playing="songs.length > 0 && music.from === id && isGoing"
      :has-songs="songs.length > 0"
      @play="music.from === id && song ? togglePlay() : playAll(false)"
      @shuffle="playAll(true)"
      @mix="startMix"
    />
    <MusicShelf
      v-for="(shelf, index) in shelves"
      :key="index"
      :class="{ filling: shelf.isFilling }"
      :title="shelf.title"
      :items="shelf.items"
      :more="shelf.more"
      :layout="layoutOf(shelf)"
      @play="play(shelf, $event)"
    />
    <FtLoader v-if="isLoading" />
    <div
      v-else-if="error || shelves.length === 0"
      class="musicMessage"
    >
      <p>{{ error || t('App.Nothing found') }}</p>
      <button
        v-if="error"
        class="tonalButton"
        type="button"
        @click="load"
      >
        {{ t('App.Retry') }}
      </button>
    </div>
    <FtAutoLoadNextPageWrapper
      v-if="continuation && !isLoading && !isLoadingMore"
      @load-next-page="loadMore"
    />
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import FtAutoLoadNextPageWrapper from '../components/FtAutoLoadNextPageWrapper.vue'
import FtLoader from '../components/FtLoader/FtLoader.vue'
import MusicHeader from './MusicHeader.vue'
import MusicShelf from './MusicShelf.vue'
import SignInHint from './SignInHint.vue'

import { isNamingPlaylist } from './addresses'
import { songsOf, useMusicPage } from './page'
import { isGoing, music, song, togglePlay } from './player'

const props = defineProps({
  id: {
    type: String,
    default: ''
  },
  params: {
    type: String,
    default: undefined
  },
  query: {
    type: String,
    default: ''
  },
  /** Of the search */
  kind: {
    type: String,
    default: undefined
  }
})

const { t } = useI18n()
const router = useRouter()
const {
  chips, continuation, error, isHome, isLoading, isLoadingMore, isSignedIn, load, loadMore, ownPlaylists, page, play, playAll, shelves, songs, startMix
} = useMusicPage(props)

/** @param {import('./parse').Shelf} shelf */
function layoutOf(shelf) {
  const hasSongs = songsOf(shelf).length > 0
  if (shelf.isRow) { return hasSongs ? 'songColumns' : 'cardRow' }
  return props.id !== '' && !hasSongs ? 'cardGrid' : 'rowList'
}
</script>
