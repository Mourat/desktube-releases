<template>
  <div class="musicPage">
    <MusicHeader
      v-if="playlist"
      :header="{ title: playlist.title, subtitle: t('App.Song count', { count: songs.length }), pictures: songs.map(({ picture }) => picture) }"
      :has-songs="songs.length > 0"
      :is-playing="music.from === id && isGoing"
      @play="music.from === id && song ? togglePlay() : start()"
      @shuffle="start({ isShuffled: true })"
    />
    <MusicShelf
      :items="songs"
      layout="rowList"
      @play="start({ index: songs.indexOf($event) })"
    />
    <FtLoader v-if="isLoading && songs.length === 0" />
    <div
      v-else-if="songs.length === 0"
      class="musicMessage"
    >
      <p>{{ error || t('App.Empty playlist') }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import FtLoader from '../components/FtLoader/FtLoader.vue'
import MusicHeader from './MusicHeader.vue'
import MusicShelf from './MusicShelf.vue'

import store from '../store/index'

import { kept } from './kept'
import { isGoing, music, playSongs, song, togglePlay } from './player'
import { loadPlaylist, songsOf } from './playlists'

const props = defineProps({
  id: {
    type: String,
    required: true
  }
})

const { t } = useI18n()

const playlist = computed(() => kept.playlists[props.id])
const songs = computed(() => playlist.value ? songsOf(playlist.value) : [])
watch(() => playlist.value?.title || t('App.Music'), title => store.commit('setAppTitle', title), { immediate: true })
const isLoading = ref(false)
const error = ref('')

/** @param {{ index?: number, isShuffled?: boolean }} [options] */
const start = (options) => playSongs(songs.value, { title: playlist.value.title, from: props.id, ...options })

watch(() => props.id, async (id) => {
  error.value = ''
  isLoading.value = true
  try {
    await loadPlaylist(id)
  } catch (reason) {
    console.error(reason)
    if (id === props.id) { error.value = t('App.Account error') }
  }
  if (id === props.id) { isLoading.value = false }
}, { immediate: true })
</script>
