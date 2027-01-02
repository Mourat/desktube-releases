<template>
  <template v-if="song">
    <Transition name="musicUp">
      <section
        v-if="music.isOpen"
        class="musicFull"
        :class="{ hasVideo: clip.isShown || isWhole && isVideoOn, hasQueue: isQueueOpen, isWhole, isIdle: isWhole && isIdle, isNamed }"
        :style="{ '--light': lightPower }"
        :aria-label="t('App.Player')"
      >
        <img
          v-if="lightPower > 0"
          :key="song.picture"
          class="light"
          :src="coverAddress(song.picture, 60)"
          alt=""
        >
        <AmbientLight
          v-if="clip.isShown && lightPower > 0"
          class="light ofVideo"
          :bars="cut"
          :get-video="() => songVideo?.getVideo()"
        />
        <div class="stage">
          <!-- The keyboard has the space bar and the button in the bar -->
          <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events -->
          <div
            class="coverPlace"
            @click="pressVideo"
            @dblclick="toggleWhole"
          >
            <img
              :key="song.picture"
              class="largeCover"
              :class="{ wide: song.picture.includes('i.ytimg.com'), isCovered: clip.isShown }"
              :src="coverAddress(song.picture, 720)"
              alt=""
            >
            <SongVideo
              v-if="hasClip && music.isVideo && isAppShown"
              :id="song.videoId"
              ref="songVideo"
              :key="song.videoId"
            />
          </div>
          <div class="now">
            <h2 dir="auto">
              {{ song.title }}
            </h2>
            <p dir="auto">
              {{ [song.artist, song.album ?? music.title].filter(Boolean).join(' • ') }}
            </p>
            <div class="tools">
              <button
                class="toolPill"
                type="button"
                @click="toggleVideo"
              >
                <FontAwesomeIcon :icon="['fas', isVideoOn ? 'images' : 'yt-music-video']" />
                {{ isFinding || isVideoOn && !clip.isShown ? t('App.Video is loading') : isVideoOn ? t('App.Cover') : t('App.Video of the song') }}
              </button>
              <template v-if="clip.isShown && clip.qualities.length > 1">
                <button
                  class="toolPill"
                  type="button"
                  popovertarget="musicQuality"
                  aria-haspopup="menu"
                  :aria-label="`${t('App.Quality')}: ${clip.lines}p`"
                  :title="t('App.Quality')"
                >
                  {{ `${clip.lines}p` }}
                </button>
                <!-- Not a select: the system draws its list, white with white letters on Linux -->
                <div
                  id="musicQuality"
                  ref="qualityMenu"
                  class="qualities"
                  popover
                  role="menu"
                  :aria-label="t('App.Quality')"
                  @toggle="focusQuality"
                >
                  <button
                    v-for="lines in clip.qualities"
                    :key="lines"
                    type="button"
                    role="menuitemradio"
                    :aria-checked="lines === clip.lines"
                    @click="chooseQuality(lines)"
                    @keydown.up.prevent="$event.currentTarget.previousElementSibling?.focus()"
                    @keydown.down.prevent="$event.currentTarget.nextElementSibling?.focus()"
                  >
                    <FontAwesomeIcon :icon="['fas', 'check']" />
                    {{ `${lines}p` }}
                  </button>
                </div>
              </template>
              <button
                v-for="{ key, label, icon, act, isOn, isDisabled } in tools"
                :key="key"
                class="toolButton"
                :class="key"
                type="button"
                :aria-label="label"
                :aria-pressed="isOn ?? null"
                :title="label"
                :disabled="isDisabled"
                @click="act"
              >
                <FontAwesomeIcon :icon="['fas', icon]" />
              </button>
              <div class="lightTool">
                <button
                  class="toolButton"
                  type="button"
                  :aria-label="t('App.Music light')"
                  :aria-pressed="lightPower > 0"
                  :title="t('App.Music light')"
                  @click="store.dispatch('updateMusicLightOn', lightPower === 0)"
                >
                  <FontAwesomeIcon :icon="['fas', 'yt-light']" />
                </button>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  :value="lightPower * 100"
                  :style="{ '--part': `${lightPower * 100}%` }"
                  :aria-label="t('App.Music light strength')"
                  @input="changeLight($event.target.valueAsNumber)"
                >
              </div>
            </div>
          </div>
        </div>
        <button
          class="toolButton queueButton"
          type="button"
          aria-controls="musicQueue"
          :aria-expanded="isQueueOpen"
          :aria-label="queueLabel"
          :title="queueLabel"
          @click="isQueueOpen = !isQueueOpen"
        >
          <FontAwesomeIcon :icon="['fas', 'angle-right']" />
        </button>
        <aside
          id="musicQueue"
          class="queue"
        >
          <h3>{{ t('App.Up next') }}</h3>
          <p
            v-if="music.title"
            dir="auto"
          >
            {{ `${t('App.Playing from')}: ${music.title}` }}
          </p>
          <div
            ref="queue"
            class="queueList"
          >
            <MusicItem
              v-for="(item, index) in music.songs"
              :key="index"
              :item="item"
              :is-current="index === music.index"
              @play="playAt(index)"
            />
          </div>
        </aside>
      </section>
    </Transition>
    <div
      class="musicBar"
      :class="{ isDark: music.isOpen, isIdle: isWhole && isIdle }"
      role="group"
      :aria-label="t('App.Player')"
    >
      <input
        class="seek"
        type="range"
        min="0"
        :max="Math.max(1, Math.floor(music.duration))"
        :value="Math.floor(position)"
        :disabled="!music.duration"
        :style="{ '--part': `${music.duration ? position / music.duration * 100 : 0}%` }"
        :aria-label="t('App.Place in the song')"
        :aria-valuetext="formatTime(position)"
        @input="wanted = $event.target.valueAsNumber"
        @change="seekSoon($event.target.valueAsNumber)"
      >
      <div class="barSide">
        <button
          v-for="{ key, label, icon, act, isDisabled } in mainButtons"
          :key="key"
          class="barButton"
          :class="key"
          type="button"
          :aria-label="label"
          :title="label"
          :disabled="isDisabled"
          @click="act"
        >
          <span
            v-if="key === 'play' && music.isLoading"
            class="musicWait"
          />
          <FontAwesomeIcon
            v-else
            :icon="['fas', icon]"
          />
        </button>
        <span class="barTime">{{ formatTime(position) }} / {{ music.duration ? formatTime(music.duration) : song.duration || '–' }}</span>
      </div>
      <div class="barSong">
        <button
          class="barOpen"
          type="button"
          :aria-expanded="music.isOpen"
          :aria-label="`${song.title}. ${openLabel}`"
          :title="openLabel"
          @click="music.isOpen = !music.isOpen"
        >
          <img
            :src="coverAddress(song.picture, 96)"
            alt=""
          >
          <span class="texts">
            <span
              class="title"
              dir="auto"
            >{{ song.title }}</span>
            <span
              class="subtitle"
              dir="auto"
            >{{ [song.artist, song.album].filter(Boolean).join(' • ') }}</span>
          </span>
        </button>
        <button
          class="barButton"
          type="button"
          :aria-label="t('App.More')"
          :title="t('App.More')"
          @click="showMenu"
        >
          <FontAwesomeIcon :icon="['fas', 'ellipsis-v']" />
        </button>
      </div>
      <div class="barSide end">
        <input
          class="volume"
          type="range"
          min="0"
          max="100"
          :value="isMuted ? 0 : Math.round(volume * 100)"
          :style="{ '--part': `${isMuted ? 0 : volume * 100}%` }"
          :aria-label="t('App.Volume')"
          @input="changeVolume($event.target.valueAsNumber / 100)"
        >
        <button
          v-for="{ key, label, icon, act, isOn, mark } in sideButtons"
          :key="key"
          class="barButton"
          :class="key"
          type="button"
          :aria-label="label"
          :aria-pressed="isOn ?? null"
          :title="label"
          @click="act"
        >
          <FontAwesomeIcon :icon="['fas', icon]" />
          <span
            v-if="mark"
            class="mark"
          >{{ mark }}</span>
        </button>
      </div>
    </div>
  </template>
  <SongMenu />
  <PlaylistSheet />
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import AmbientLight from '../components/AmbientLight/AmbientLight.vue'
import MusicItem from './MusicItem.vue'
import PlaylistSheet from './PlaylistSheet.vue'
import SongMenu from './SongMenu.vue'
import SongVideo from './SongVideo.vue'

import store from '../store/index'

import { isAppShown } from '../helpers/app-shown'
import { formatDurationAsTimestamp, showToast } from '../helpers/utils'
import { openMenu, pageAddress, songToAdd } from './addresses'
import { NO_BARS } from './black-bars'
import { clip, cut, hasClip, wantClip } from './clip'
import { coverAddress } from './offline'
import {
  hasNext, isGoing, music, playAt, playMix, playNext, playPrevious, playVersion, seek, song, togglePlay, toggleRepeat, toggleShuffle
} from './player'
import { findVideo } from './song-video'
import { setVolume, SongError } from './sound'

const SEEK_STEP = 10
/** In milliseconds. Only the last place of a held arrow is asked for: every one costs a request */
const SEEK_PAUSE = 300
const IDLE_AFTER = 3000
/** So long the name of a new song stays over its video */
const NAMED_FOR = 5000
const VOLUME_NAME = 'music-volume'

const { t } = useI18n()
const router = useRouter()

const formatTime = (seconds) => formatDurationAsTimestamp(Math.floor(seconds))

/* #region The place in the song */

/** @type {import('vue').Ref<number | null>} */
const wanted = ref(null)
const position = computed(() => wanted.value ?? music.position)
let seekTimer

/** @param {number} seconds */
function seekSoon(seconds) {
  if (!music.duration) { return }
  wanted.value = Math.max(0, Math.min(seconds, music.duration - 1))
  clearTimeout(seekTimer)
  seekTimer = setTimeout(() => {
    seek(wanted.value)
    wanted.value = null
  }, SEEK_PAUSE)
}

// The time of the old song means nothing for the next one
watch(() => song.value?.videoId, () => {
  clearTimeout(seekTimer)
  wanted.value = null
})

/* #endregion */

/* #region Volume, apart from the one of the videos */

const volume = ref(Number(localStorage.getItem(VOLUME_NAME) ?? store.getters.getDefaultVolume))
const isMuted = ref(false)

/** @param {number} value */
function changeVolume(value) {
  isMuted.value = value === 0
  if (value > 0) { volume.value = value }
}
watch([volume, isMuted], ([value, muted]) => {
  setVolume(value, muted)
  localStorage.setItem(VOLUME_NAME, value)
}, { immediate: true })

/* #endregion */

/** As in music.css: else the queue lies over the cover */
const wideWindow = matchMedia('(width > 1000px)')
const isQueueOpen = ref(wideWindow.matches)
wideWindow.onchange = ({ matches }) => { isQueueOpen.value = matches }
const queueLabel = computed(() => isQueueOpen.value ? t('App.Hide songs') : t('App.Show songs'))
const queue = useTemplateRef('queue')
const songVideo = useTemplateRef('songVideo')
const lightPower = computed(() => store.getters.getMusicLightOn ? store.getters.getMusicLight / 100 : 0)

/** @param {number} value 0 switches the light off and keeps the brightness for the next time, as with the volume */
function changeLight(value) {
  store.dispatch('updateMusicLightOn', value > 0)
  if (value > 0) { store.dispatch('updateMusicLight', value) }
}

const openLabel = computed(() => music.isOpen ? t('App.Close player') : t('App.Open player'))

const mainButtons = computed(() => [
  { key: 'previous', label: t('App.Previous song'), icon: 'step-backward', act: playPrevious },
  { key: 'play', label: isGoing.value ? t('App.Pause') : t('App.Play'), icon: isGoing.value ? 'pause' : 'yt-play-filled', act: togglePlay },
  { key: 'next', label: t('App.Next song'), icon: 'step-forward', act: playNext, isDisabled: !hasNext.value }
])

const sideButtons = computed(() => [
  { key: 'mute', label: isMuted.value ? t('App.Sound on') : t('App.Sound off'), icon: isMuted.value ? 'volume-mute' : 'volume-high', act: () => { isMuted.value = !isMuted.value } },
  { key: 'repeat', label: { off: t('App.Repeat off'), all: t('App.Repeat all'), one: t('App.Repeat one') }[music.repeat], icon: 'retweet', isOn: music.repeat !== 'off', mark: music.repeat === 'one' ? '1' : '', act: toggleRepeat },
  { key: 'shuffle', label: t('App.Shuffle'), icon: 'random', isOn: music.isShuffled, act: toggleShuffle },
  { key: 'open', label: openLabel.value, icon: music.isOpen ? 'angle-down' : 'angle-up', act: () => { music.isOpen = !music.isOpen } }
])

const tools = computed(() => [
  { key: 'mix', label: t('App.Start mix'), icon: 'tower-broadcast', act: () => playMix(song.value) },
  { key: 'save', label: t('App.Add to playlist'), icon: 'yt-bookmark', act: () => { songToAdd.value = song.value } },
  song.value.artistId && { key: 'artistPage', label: t('App.Go to artist'), icon: 'yt-person-circle', act: () => openPage(song.value.artistId) },
  song.value.albumId && { key: 'albumPage', label: t('App.Go to album'), icon: 'music', act: () => openPage(song.value.albumId) },
  // For the first time (owner, 2027-01-02), to see whether the player finds the bars rightly
  clip.isShown && {
    key: 'bars',
    label: clip.bars === NO_BARS ? t('App.No black bars') : clip.hasBars ? t('App.Hide black bars') : t('App.Show black bars'),
    icon: 'crop-simple',
    isOn: clip.hasBars,
    isDisabled: clip.bars === NO_BARS,
    act: () => { clip.hasBars = !clip.hasBars }
  },
  { key: 'whole', label: t('App.Whole screen'), icon: 'expand', isOn: isWhole.value, act: toggleWhole }
].filter(Boolean))

/** @param {string} browseId */
function openPage(browseId) {
  music.isOpen = false
  router.push(pageAddress({ browseId }))
}

/** @param {MouseEvent} event */
function showMenu({ currentTarget }) {
  const { left, top } = currentTarget.getBoundingClientRect()
  openMenu.value = { song: song.value, x: left, y: top }
}

/* #region The cover, or the video of the song */

const isFinding = ref(false)
/** False for a song without a video: the next one may have one again */
const isVideoOn = computed(() => music.isVideo && (music.isLoading || !!song.value?.clipId || hasClip.value))

/** Another recording brings its own sound */
async function toggleVideo() {
  if (isVideoOn.value) {
    music.isVideo = false
    return
  }
  if (isFinding.value) { return }

  const current = song.value
  isFinding.value = true
  try {
    const id = hasClip.value ? current.clipId || current.videoId : await findVideo(current)
    if (song.value !== current) { return }
    if (!id) {
      showToast(t('App.No video of the song'))
      return
    }
    if (id !== current.videoId && !await playVersion(id)) { return }
    clip.id = id
    wantClip()
  } catch (error) {
    console.warn('No video', current.videoId, error)
    showToast(error instanceof SongError ? t('App.Clip refused') : t('App.Clip does not load'))
  } finally {
    isFinding.value = false
  }
}

// It starts by itself, see clip.js
watch(() => music.isVideo && song.value?.clipId && song.value.clipId !== song.value.videoId, (isOther) => {
  if (!isOther) { return }
  music.isVideo = false
  toggleVideo()
})

/* #endregion */

/* #region The whole screen */

const isWhole = ref(false)
const isIdle = ref(false)
let idleTimer

function toggleWhole() {
  if (document.fullscreenElement) { document.exitFullscreen() } else { document.documentElement.requestFullscreen() }
}

function wake() {
  isIdle.value = false
  clearTimeout(idleTimer)
  if (isWhole.value) { idleTimer = setTimeout(() => { isIdle.value = true }, IDLE_AFTER) }
}

const qualityMenu = useTemplateRef('qualityMenu')

/** @param {ToggleEvent} event */
function focusQuality({ newState }) {
  if (newState === 'open') { qualityMenu.value.querySelector('[aria-checked="true"]')?.focus({ focusVisible: false }) }
}

/** @param {number} lines */
function chooseQuality(lines) {
  qualityMenu.value.hidePopover()
  clip.wantedLines = lines
}

/** As in the player of videos */
function pressVideo() {
  if (!clip.isShown) { return }
  togglePlay()
  wake()
}

/** A new song tells its name, the buttons wait for the mouse (owner's wish) */
const isNamed = ref(false)
let nameTimer
watch([() => song.value?.videoId, () => clip.isShown], ([, isShown]) => {
  isNamed.value = true
  clearTimeout(nameTimer)
  if (isShown) { nameTimer = setTimeout(() => { isNamed.value = false }, NAMED_FOR) }
})

function handleFullscreen() {
  isWhole.value = !!document.fullscreenElement
  wake()
}

/* #endregion */

// The song that plays is in sight
watch([() => music.isOpen, () => music.index], async ([isOpen]) => {
  if (!isOpen) {
    if (document.fullscreenElement) { document.exitFullscreen() }
    return
  }
  await nextTick()
  queue.value?.children[music.index]?.scrollIntoView({ block: 'nearest' })
})
// Also when the page is the one behind the player already, for example the same search again
const stopClosing = router.afterEach(() => { music.isOpen = false })

/** As on YouTube @param {KeyboardEvent} event */
function handleKey(event) {
  const { target, key, shiftKey, ctrlKey, altKey, metaKey } = event
  if (!song.value || ctrlKey || altKey || metaKey || store.getters.isAnyPromptOpen || openMenu.value) { return }
  if (target.closest('input, textarea, select, [contenteditable]')) { return }

  const act = {
    ' ': target.closest('button, a') ? null : togglePlay,
    k: togglePlay,
    m: () => { isMuted.value = !isMuted.value },
    f: music.isOpen ? toggleWhole : null,
    ArrowLeft: () => seekSoon(position.value - SEEK_STEP),
    ArrowRight: () => seekSoon(position.value + SEEK_STEP),
    // It closes an open menu first
    Escape: music.isOpen && !document.querySelector(':popover-open') ? () => { music.isOpen = false } : null,
    N: shiftKey && hasNext.value ? playNext : null,
    P: shiftKey ? playPrevious : null
  }[key]
  if (!act) { return }
  event.preventDefault()
  act()
}

const listeners = { keydown: handleKey, fullscreenchange: handleFullscreen, pointermove: wake }
onMounted(() => Object.entries(listeners).forEach(([name, listener]) => document.addEventListener(name, listener)))
onBeforeUnmount(() => {
  stopClosing()
  Object.entries(listeners).forEach(([name, listener]) => document.removeEventListener(name, listener))
  wideWindow.onchange = null
  clearTimeout(seekTimer)
  clearTimeout(idleTimer)
  clearTimeout(nameTimer)
})
</script>

<style src="./music.css" />
