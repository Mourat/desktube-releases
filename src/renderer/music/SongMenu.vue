<template>
  <ul
    v-if="openMenu"
    ref="menu"
    class="songMenu"
    role="menu"
    tabindex="-1"
    :style="{ left: `${place.x}px`, top: `${place.y}px` }"
    @keydown.esc.stop="openMenu = null"
    @keydown.up.prevent="moveFocus(-1)"
    @keydown.down.prevent="moveFocus(1)"
  >
    <li
      v-for="{ label, icon, act } in actions"
      :key="label"
      role="none"
    >
      <button
        type="button"
        role="menuitem"
        @click="choose(act)"
      >
        <FontAwesomeIcon :icon="['fas', icon]" />
        {{ label }}
      </button>
    </li>
  </ul>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import { openMenu, pageAddress, songToAdd } from './addresses'
import { addToQueue, music, playMix } from './player'
import { changePlaylist } from './playlists'

/** Between the menu and the edge of the window */
const MARGIN = 24

const { t } = useI18n()
const router = useRouter()
const menu = useTemplateRef('menu')
const place = ref({ x: 0, y: 0 })

/** @param {string} browseId */
function openPage(browseId) {
  music.isOpen = false
  router.push(pageAddress({ browseId }))
}

const actions = computed(() => {
  const { song } = openMenu.value
  return [
    { label: t('App.Start mix'), icon: 'tower-broadcast', act: () => playMix(song) },
    { label: t('App.Play next'), icon: 'step-forward', act: () => addToQueue(song, false) },
    { label: t('App.Add to queue'), icon: 'list', act: () => addToQueue(song, true) },
    { label: t('App.Add to playlist'), icon: 'yt-bookmark', act: () => { songToAdd.value = song } },
    song.playlistId && { label: t('App.Remove from playlist'), icon: 'xmark', act: () => changePlaylist(song.playlistId, song, false) },
    song.artistId && { label: t('App.Go to artist'), icon: 'yt-person-circle', act: () => openPage(song.artistId) },
    song.albumId && { label: t('App.Go to album'), icon: 'music', act: () => openPage(song.albumId) }
  ].filter(Boolean)
})

/** @param {() => void} act */
function choose(act) {
  openMenu.value = null
  act()
}

/** @param {number} step */
function moveFocus(step) {
  const buttons = [...menu.value.querySelectorAll('button')]
  buttons.at((buttons.indexOf(document.activeElement) + step) % buttons.length).focus()
}

let before = null
watch(openMenu, async (now) => {
  if (!now) {
    before?.focus({ preventScroll: true })
    return
  }
  before = document.activeElement
  place.value = now
  await nextTick()
  const { width, height } = menu.value.getBoundingClientRect()
  place.value = { x: Math.max(MARGIN, Math.min(now.x, innerWidth - width - MARGIN)), y: Math.max(MARGIN, Math.min(now.y, innerHeight - height - MARGIN)) }
  menu.value.querySelector('button').focus({ focusVisible: false })
})

/** @param {Event} event */
function closeFromOutside({ target }) {
  if (openMenu.value && !menu.value?.contains(target)) { openMenu.value = null }
}
const events = ['pointerdown', 'wheel']
onMounted(() => events.forEach(event => document.addEventListener(event, closeFromOutside, { capture: true, passive: true })))
onBeforeUnmount(() => events.forEach(event => document.removeEventListener(event, closeFromOutside, true)))
</script>
