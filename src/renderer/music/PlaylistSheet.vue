<template>
  <FtPrompt
    v-if="isNamingPlaylist"
    :label="t('App.New playlist')"
    autosize
    @click="close"
  >
    <form
      class="nameForm"
      @submit.prevent="create"
    >
      <input
        ref="nameInput"
        v-model="name"
        class="nameInput"
        type="text"
        maxlength="140"
        :placeholder="t('App.Playlist name')"
        :aria-label="t('App.Playlist name')"
      >
      <button
        class="filledButton"
        type="submit"
        :disabled="!name.trim() || isBusy"
      >
        {{ t('App.Create') }}
      </button>
    </form>
  </FtPrompt>
  <FtPrompt
    v-else-if="songToAdd"
    :label="t('App.Add to playlist')"
    autosize
    @click="close"
  >
    <ul
      v-if="isSignedIn"
      class="playlistChoice"
    >
      <li>
        <button
          type="button"
          @click="isNamingPlaylist = true"
        >
          <FontAwesomeIcon :icon="['fas', 'plus']" />
          {{ t('App.New playlist') }}
        </button>
      </li>
      <li
        v-for="{ id, title } in kept.playlists"
        :key="id"
      >
        <button
          type="button"
          :aria-pressed="added.has(id)"
          @click="toggle(id)"
        >
          <FontAwesomeIcon :icon="['fas', added.has(id) ? 'check' : 'music']" />
          <span dir="auto">{{ title }}</span>
        </button>
      </li>
    </ul>
    <SignInHint
      v-else
      @leave="close"
    />
  </FtPrompt>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import FtPrompt from '../components/FtPrompt/FtPrompt.vue'
import SignInHint from './SignInHint.vue'

import store from '../store/index'

import { isNamingPlaylist, songToAdd } from './addresses'
import { kept } from './kept'
import { changePlaylist, loadPlaylists, newMusicPlaylist } from './playlists'

const { t } = useI18n()
const router = useRouter()
const isSignedIn = computed(() => store.getters.getSignedIn)

const name = ref('')
const isBusy = ref(false)
const nameInput = useTemplateRef('nameInput')
/** The playlists that have the song @type {import('vue').Ref<Set<string>>} */
const added = ref(new Set())

watch(songToAdd, async (song) => {
  if (!song || !isSignedIn.value) { return }
  added.value = new Set(Object.values(kept.playlists).filter(({ songs }) => songs.some(({ videoId }) => videoId === song.videoId)).map(({ id }) => id))
  try {
    const answer = await loadPlaylists(song.videoId)
    if (songToAdd.value === song) { added.value = answer }
  } catch (error) {
    // What the computer knows stays
    console.error(error)
  }
})

watch(isNamingPlaylist, async (isNaming) => {
  name.value = ''
  if (!isNaming) { return }
  // After the prompt, which takes the focus itself
  await nextTick()
  await nextTick()
  nameInput.value?.focus()
})

function close() {
  songToAdd.value = null
  isNamingPlaylist.value = false
}

/** @param {string} id */
async function toggle(id) {
  const song = songToAdd.value
  const isAdded = !added.value.has(id)
  close()
  await changePlaylist(id, song, isAdded)
}

async function create() {
  if (!name.value.trim() || isBusy.value) { return }
  isBusy.value = true
  const song = songToAdd.value
  const id = await newMusicPlaylist(name.value, song)
  isBusy.value = false
  if (!id) { return }
  close()
  if (!song) { router.push(`/music/playlist/${id}`) }
}
</script>
