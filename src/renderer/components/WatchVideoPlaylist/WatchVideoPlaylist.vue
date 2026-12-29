<template>
  <FtCard
    ref="panel"
    class="playlistPanel"
    :class="{ isCollapsed }"
  >
    <FtLoader
      v-if="isLoading"
    />
    <template
      v-else
    >
      <div class="playlistHeader">
        <h3
          class="playlistTitle"
          :title="playlistTitle"
        >
          <RouterLink
            class="playlistTitleLink"
            dir="auto"
            :to="playlistPageLinkTo"
          >
            {{ playlistTitle }}
          </RouterLink>
        </h3>
        <button
          class="playlistButton playlistCollapseButton"
          :aria-label="isCollapsed ? t('Video.Expand Playlist') : t('Video.Collapse Playlist')"
          :aria-expanded="!isCollapsed"
          :title="isCollapsed ? t('Video.Expand Playlist') : t('Video.Collapse Playlist')"
          @click="toggleCollapse"
        >
          <FontAwesomeIcon
            class="playlistIcon"
            :icon="['fas', isCollapsed ? 'angle-down' : 'xmark']"
          />
        </button>
      </div>
      <div class="playlistIndex">
        <RouterLink
          v-if="channelId"
          class="channelName"
          dir="auto"
          :to="`/channel/${channelId}`"
        >
          {{ channelName }}
        </RouterLink>
        <bdi
          v-else-if="channelName"
        >
          {{ channelName }}
        </bdi>
        {{ channelName ? '- ' : '' }}{{ currentVideoIndexOneBased }}/{{ Math.max(playlistTotalVideoCount, playlistVideoCount) }}
      </div>
      <div
        v-show="!isCollapsed"
        class="playlistButtons"
      >
        <button
          class="playlistButton"
          :class="{ playlistButtonActive: loopEnabled }"
          :aria-label="t('Video.Loop Playlist')"
          :aria-pressed="loopEnabled"
          :title="t('Video.Loop Playlist')"
          @click="toggleLoop"
        >
          <FontAwesomeIcon
            class="playlistIcon"
            :icon="['fas', 'retweet']"
          />
        </button>
        <button
          class="playlistButton"
          :class="{ playlistButtonActive: shuffleEnabled }"
          :aria-label="t('Video.Shuffle Playlist')"
          :aria-pressed="shuffleEnabled"
          :title="t('Video.Shuffle Playlist')"
          @click="toggleShuffle"
        >
          <FontAwesomeIcon
            class="playlistIcon"
            :icon="['fas', 'random']"
          />
        </button>
        <button
          class="playlistButton"
          :class="{ playlistButtonActive: reversePlaylist }"
          :aria-label="t('Video.Reverse Playlist')"
          :aria-pressed="reversePlaylist"
          :title="t('Video.Reverse Playlist')"
          @click="toggleReversePlaylist"
        >
          <FontAwesomeIcon
            class="playlistIcon"
            :icon="['fas', 'exchange-alt']"
          />
        </button>
      </div>
      <div
        v-if="!isLoading"
        v-show="!isCollapsed"
        ref="playlistItemsWrapper"
        class="playlistItemsWrapper"
      >
        <FtListVideoNumbered
          v-for="(item, index) in playlistItems"
          :key="item.playlistItemId || item.videoId"
          ref="playlistItem"
          class="playlistItem"
          :data="item"
          :playlist-id="playlistId"
          :playlist-type="playlistType"
          :playlist-index="reversePlaylist ? playlistItems.length - index - 1 : index"
          :playlist-item-id="item.playlistItemId"
          :playlist-reverse="reversePlaylist"
          :playlist-shuffle="shuffleEnabled"
          :playlist-loop="loopEnabled"
          :video-index="index"
          :is-current-video="currentVideoIndexZeroBased === index"
          appearance="watchPlaylistItem"
          :initial-visible-state="index < (currentVideoIndexZeroBased + 4) && index > (currentVideoIndexZeroBased - 4)"
          :can-remove-from-playlist="isOfAccount && playlistId !== 'LL'"
          @pause-player="pausePlayer"
          @remove-from-playlist="removeVideo"
        />
        <p
          v-if="playlistUnavailableVideoCount > 0 && !isOfAccount"
          class="unavailable"
        >
          {{ t('Video.Playlist.Unavailable videos are hidden', { count: playlistUnavailableVideoCount }, playlistUnavailableVideoCount) }}
        </p>
      </div>
    </template>
  </FtCard>
</template>

<script setup>
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

import FtLoader from '../FtLoader/FtLoader.vue'
import FtCard from '../ft-card/ft-card.vue'
import FtListVideoNumbered from '../FtListVideoNumbered/FtListVideoNumbered.vue'

import store from '../../store/index'

import { copyToClipboard, showToast, extractNumberFromString } from '../../helpers/utils'
import {
  getLocalCachedFeedContinuation,
  getLocalPlaylist,
  parseLocalPlaylistVideos,
  untilEndOfLocalPlayList,
} from '../../helpers/api/local'
import { getAccountPlaylist, getTvPage, PRIVATE_PLAYLISTS, setInPlaylist } from '../../helpers/api/account'
import { invidiousGetPlaylistInfo, fetchAllInvidiousPlaylistVideos } from '../../helpers/api/invidious'
import { getSortedPlaylistItems, SORT_BY_VALUES } from '../../helpers/playlists'

const props = defineProps({
  playlistId: {
    type: String,
    required: true,
  },
  playlistType: {
    type: String,
    default: null
  },
  videoId: {
    type: String,
    required: true,
  },
  playlistItemId: {
    type: String,
    default: null,
  },
  watchViewLoading: {
    type: Boolean,
    required: true,
  },
})

const emit = defineEmits(['pause-player'])

const { locale, t } = useI18n()
const router = useRouter()

const isLoading = ref(false)
const isCollapsed = ref(false)
const shuffleEnabled = ref(false)
const loopEnabled = ref(false)
const reversePlaylist = ref(false)
const channelId = ref('')
const channelName = ref('')
const playlistTitle = ref('')
const playlistTotalVideoCount = ref(0)
const playlistItems = shallowRef([])
/** The account has loaded it, so its videos can be removed */
const isOfAccount = ref(false)
const randomizedPlaylistItems = shallowRef([])
let savedScrollTop = 0
let lastScrolledVideoId = null
let prevVideoBeforeDeletion = null
let getPlaylistInfoRun = false
/** @type {ResizeObserver | undefined} */
let playerSize

const panel = useTemplateRef('panel')

/** @type {import('vue').ComputedRef<'local' | 'invidious'>} */
const backendPreference = computed(() => store.getters.getBackendPreference)

/** @type {import('vue').ComputedRef<boolean>} */
const backendFallback = computed(() => store.getters.getBackendFallback)

const isUserPlaylist = computed(() => props.playlistType === 'user')

/** @type {import('vue').ComputedRef<boolean>} */
const userPlaylistsReady = computed(() => store.getters.getPlaylistsReady)

const selectedUserPlaylist = computed(() => {
  if (props.playlistId == null || props.playlistId === '') { return null }

  return store.getters.getPlaylist(props.playlistId)
})

/** @type {import('vue').ComputedRef<number | undefined>} */
const selectedUserPlaylistVideoCount = computed(() => selectedUserPlaylist.value?.videos?.length)

/** @type {import('vue').ComputedRef<number | undefined>} */
const selectedUserPlaylistLastUpdatedAt = computed(() => selectedUserPlaylist.value?.lastUpdatedAt)

const currentVideoIndexZeroBased = computed(() => {
  return findIndexOfCurrentVideoInPlaylist(playlistItems.value)
})

const currentVideoIndexOneBased = computed(() => currentVideoIndexZeroBased.value + 1)

const currentVideo = computed(() => playlistItems.value[currentVideoIndexZeroBased.value])

const playlistVideoCount = computed(() => playlistItems.value.length)

const playlistUnavailableVideoCount = computed(() => playlistTotalVideoCount.value - playlistVideoCount.value)

const videoIndexInPlaylistItems = computed(() => {
  const items = shuffleEnabled.value ? randomizedPlaylistItems.value : playlistItems.value
  return findIndexOfCurrentVideoInPlaylist(items)
})

const videoIsLastPlaylistItem = computed(() => {
  return videoIndexInPlaylistItems.value === (playlistItems.value.length - 1)
})

const videoIsNotPlaylistItem = computed(() => videoIndexInPlaylistItems.value === -1)

const playlistPageLinkTo = computed(() => ({
  path: `/playlist/${props.playlistId}`,
  query: {
    playlistType: isUserPlaylist.value ? 'user' : '',
  }
}))

/** @type {import('vue').ComputedRef<string>} */
const userPlaylistSortOrder = computed(() => store.getters.getUserPlaylistSortOrder)

const sortOrder = computed(() => isUserPlaylist.value ? userPlaylistSortOrder.value : SORT_BY_VALUES.Custom)

watch(userPlaylistsReady, () => {
  getPlaylistInfoWithDelay()
})

watch(selectedUserPlaylistVideoCount, () => {
  // Re-fetch from local store when current user playlist updated
  parseUserPlaylist(selectedUserPlaylist.value)
  shufflePlaylistItems()
})

watch(selectedUserPlaylistLastUpdatedAt, () => {
  // Re-fetch from local store when current user playlist updated
  parseUserPlaylist(selectedUserPlaylist.value)
})

watch(() => props.videoId, (newId, oldId) => {
  prevVideoBeforeDeletion = null

  if (!isCollapsed.value) {
    nextTick(scrollToCurrentVideo)
  }

  // Check if next video is from the shuffled list or if the user clicked a different video
  if (shuffleEnabled.value) {
    const newVideoIndex = randomizedPlaylistItems.value.findIndex((item) => {
      return item.videoId === newId
    })

    const oldVideoIndex = randomizedPlaylistItems.value.findIndex((item) => {
      return item.videoId === oldId
    })

    if ((newVideoIndex - 1) !== oldVideoIndex) {
      // User clicked a different video than expected. Re-shuffle the list
      shufflePlaylistItems()
    }
  }
})

watch(() => props.playlistItemId, () => {
  prevVideoBeforeDeletion = null
})

watch(() => props.watchViewLoading, (newVal, oldVal) => {
  // If watch view is loaded after this component loaded
  if (oldVal && !newVal) {
    // Scroll after watch view loaded, otherwise doesn't work
    // Mainly for Local API
    // `nextTick` is required (tested via reloading)
    nextTick(scrollToCurrentVideo)
  }
})

watch(isLoading, (newVal, oldVal) => {
  // This component is loaded/rendered before watch view loaded
  if (oldVal && !newVal) {
    // Scroll after this component loaded, otherwise doesn't work
    // Mainly for Invidious API
    // `nextTick` is required (tested via reloading)
    nextTick(scrollToCurrentVideo)
  }
})

watch(() => props.playlistId, getPlaylistInformation)

onMounted(() => {
  const cachedPlaylist = store.getters.getCachedPlaylist

  if (cachedPlaylist?.id === props.playlistId) {
    loadCachedPlaylistInformation(cachedPlaylist)
  } else {
    getPlaylistInfoWithDelay()
  }

  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('previoustrack', playPreviousVideo)
    navigator.mediaSession.setActionHandler('nexttrack', playNextVideo)
  }

  // As high as the player, as on the site
  const player = panel.value.$el.closest('.sidebarArea')?.parentElement.querySelector('.videoAreaMargin')
  if (player) {
    playerSize = new ResizeObserver(() => panel.value?.$el.style.setProperty('--player-block-size', `${player.offsetHeight}px`))
    playerSize.observe(player)
  }
})

onBeforeUnmount(() => {
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('previoustrack', null)
    navigator.mediaSession.setActionHandler('nexttrack', null)
  }

  playerSize?.disconnect()
})

/**
 * @param {any[]} videoList
 */
function findIndexOfCurrentVideoInPlaylist(videoList) {
  const playlistItemId = props.playlistItemId
  const videoId = props.videoId
  const prevVideoBeforeDeletionPlaylistItemId = prevVideoBeforeDeletion?.playlistItemId
  const prevVideoBeforeDeletionPlaylistVideoId = prevVideoBeforeDeletion?.videoId

  return videoList.findIndex((item) => {
    if (item.playlistItemId && (playlistItemId || prevVideoBeforeDeletionPlaylistItemId)) {
      return item.playlistItemId === playlistItemId || item.playlistItemId === prevVideoBeforeDeletionPlaylistItemId
    } else if (item.videoId) {
      return item.videoId === videoId || item.videoId === prevVideoBeforeDeletionPlaylistVideoId
    } else if (item.id) {
      return item.id === videoId || item.id === prevVideoBeforeDeletionPlaylistVideoId
    }

    return false
  })
}

function getPlaylistInfoWithDelay() {
  if (getPlaylistInfoRun) { return }

  isLoading.value = true
  // `selectedUserPlaylist` result accuracy relies on data being ready
  if (isUserPlaylist.value && !userPlaylistsReady.value) { return }

  getPlaylistInfoRun = true

  if (selectedUserPlaylist.value != null) {
    parseUserPlaylist(selectedUserPlaylist.value)
  } else {
    getPlaylistInformation()
  }
}

async function getPlaylistInformation() {
  isLoading.value = true
  isOfAccount.value = false

  const isPrivate = props.playlistType === 'account' || props.playlistId in PRIVATE_PLAYLISTS
  if (isPrivate && await getPlaylistInformationOfAccount()) { return }

  if (!process.env.SUPPORTS_LOCAL_API || backendPreference.value === 'invidious') {
    getPlaylistInformationInvidious()
  } else {
    getPlaylistInformationLocal()
  }
}

function saveScrollState() {
  if (playlistItemsWrapper.value) {
    savedScrollTop = playlistItemsWrapper.value.scrollTop
    lastScrolledVideoId = props.videoId
  }
}

function restoreScrollState() {
  if (lastScrolledVideoId !== props.videoId) {
    scrollToCurrentVideo()
  } else if (playlistItemsWrapper.value) {
    playlistItemsWrapper.value.scrollTop = savedScrollTop
  }
}

watch(isCollapsed, (collapsed) => {
  if (collapsed) {
    saveScrollState()
  } else {
    nextTick(restoreScrollState)
  }
})

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value
}

function toggleLoop() {
  if (loopEnabled.value) {
    loopEnabled.value = false
    showToast(t('Loop is now disabled'))
  } else {
    loopEnabled.value = true
    showToast(t('Loop is now enabled'))
  }
}

function toggleShuffle() {
  if (shuffleEnabled.value) {
    shuffleEnabled.value = false
    showToast(t('Shuffle is now disabled'))
  } else {
    shuffleEnabled.value = true
    showToast(t('Shuffle is now enabled'))
    shufflePlaylistItems()
  }
}

function toggleReversePlaylist() {
  isLoading.value = true
  showToast(t('The playlist has been reversed'))

  reversePlaylist.value = !reversePlaylist.value
  // Create a new array to avoid changing array in data store state
  // it could be user playlist or cache playlist
  playlistItems.value = playlistItems.value.toReversed()

  nextTick(() => {
    isLoading.value = false
  })
}

function playNextVideo() {
  const videoIndex = videoIndexInPlaylistItems.value
  const targetVideoIndex = (videoIsNotPlaylistItem.value || videoIsLastPlaylistItem.value) ? 0 : videoIndex + 1

  const targetList = shuffleEnabled.value ? randomizedPlaylistItems.value : playlistItems.value

  const targetPlaylistItem = targetList[targetVideoIndex]

  const routerPushPayload = {
    path: `/watch/${targetPlaylistItem.videoId}`,
    query: {
      playlistId: props.playlistId,
      playlistType: props.playlistType,
      playlistItemId: targetPlaylistItem.playlistItemId
    }
  }

  if (shuffleEnabled.value) {
    let doShufflePlaylistItems = false

    if (videoIsLastPlaylistItem.value && !loopEnabled.value) {
      showToast(t('The playlist has ended. Enable loop to continue playing'))
      return
    }
    // loopEnabled = true
    if (videoIsLastPlaylistItem.value || videoIsNotPlaylistItem.value) {
      doShufflePlaylistItems = true
    }

    router.push(routerPushPayload)

    showToast(t('Playing Next Video'))

    if (doShufflePlaylistItems) {
      shufflePlaylistItems()
    }
  } else {
    const stopDueToLoopDisabled = videoIsLastPlaylistItem.value && !loopEnabled.value

    if (stopDueToLoopDisabled) {
      showToast(t('The playlist has ended. Enable loop to continue playing'))
      return
    }

    router.push(routerPushPayload)
    showToast(t('Playing Next Video'))
  }
}

function playPreviousVideo() {
  showToast(t('Playing Previous Video'))

  let videoIndex = videoIndexInPlaylistItems.value

  /*
  * When the current video being watched in the playlist is deleted,
  * the previous video is shown as the "current" one.
  * So if we want to play the previous video, in this case,
  * we actually want to actually play the "current" video.
  * The only exception is when shuffle is enabled, as we don't actually
  * want to play the last sequential video with shuffle.
  */
  if (prevVideoBeforeDeletion && !shuffleEnabled.value) {
    videoIndex++
  }

  // Wrap around to the end of the playlist only if there are no remaining earlier videos
  const targetVideoIndex = (videoIndex === 0 || videoIsNotPlaylistItem.value) ? playlistItems.value.length - 1 : videoIndex - 1

  const targetList = shuffleEnabled.value ? randomizedPlaylistItems.value : playlistItems.value

  const targetPlaylistItem = targetList[targetVideoIndex]

  router.push(
    {
      path: `/watch/${targetPlaylistItem.videoId}`,
      query: {
        playlistId: props.playlistId,
        playlistType: props.playlistType,
        playlistItemId: targetPlaylistItem.playlistItemId
      }
    }
  )
}

/**
 * @param {{ id: string, title: string, channelName: string, channelId: string, items: any[], continuationData: string | null }} cachedPlaylist
 */
async function loadCachedPlaylistInformation(cachedPlaylist) {
  isLoading.value = true
  getPlaylistInfoRun = true
  store.commit('setCachedPlaylist', null)

  playlistTitle.value = cachedPlaylist.title
  playlistTotalVideoCount.value = cachedPlaylist.totalVideoCount
  channelName.value = cachedPlaylist.channelName
  channelId.value = cachedPlaylist.channelId

  const videos = cachedPlaylist.items
  if (props.playlistType === 'account') {
    isOfAccount.value = true
    await addPagesOfAccount(videos, cachedPlaylist.continuationData)
  } else if (!process.env.SUPPORTS_LOCAL_API || backendPreference.value === 'invidious') {
    const nextIndex = cachedPlaylist.nextIndex
    if (nextIndex !== -1) {
      const remainingVideos = await fetchAllInvidiousPlaylistVideos(cachedPlaylist.id, nextIndex)
      videos.push(...remainingVideos)
    }
  } else if (cachedPlaylist.continuationData !== null) {
    const continuationData = await getLocalCachedFeedContinuation('playlist', cachedPlaylist.continuationData)
    videos.push(...parseLocalPlaylistVideos(continuationData.items))

    await untilEndOfLocalPlayList(continuationData, (p) => {
      videos.push(...parseLocalPlaylistVideos(p.items))
    }, { runCallbackOnceFirst: false })
  }
  playlistItems.value = videos

  isLoading.value = false
}

/**
 * @param {any[]} videos the next ones are added to it
 * @param {string | null} continuation
 */
async function addPagesOfAccount(videos, continuation) {
  // shortcut: 10 more pages of 15 videos, load the rest near the end of the list when somebody misses it
  try {
    for (let page = 0; continuation && page < 10; page++) {
      const next = await getTvPage('', continuation)
      videos.push(...next.videos)
      continuation = next.videos.length > 0 ? next.continuation : null
    }
  } catch (error) {
    console.error(error)
  }
}

/** @returns {Promise<boolean>} whether the account can see the playlist */
async function getPlaylistInformationOfAccount() {
  if (!store.getters.getSignedIn) { return false }

  try {
    const { title, videos, videoCount, continuation } = await getAccountPlaylist(props.playlistId)
    await addPagesOfAccount(videos, continuation)

    playlistTitle.value = title
    isOfAccount.value = true
    playlistTotalVideoCount.value = videoCount ?? videos.length
    channelName.value = ''
    channelId.value = ''
    playlistItems.value = videos
    isLoading.value = false
    return true
  } catch (error) {
    console.error(error)
    return false
  }
}

async function getPlaylistInformationLocal() {
  isLoading.value = true

  try {
    const playlist = await getLocalPlaylist(props.playlistId)

    let channelName_

    if (playlist.info.author) {
      channelName_ = playlist.info.author.name
    } else {
      const subtitle = playlist.info.subtitle.toString()

      const index = subtitle.lastIndexOf('•')
      channelName_ = subtitle.substring(0, index).trim()
    }

    playlistTitle.value = playlist.info.title
    playlistTotalVideoCount.value = extractNumberFromString(playlist.info.total_items)
    channelName.value = channelName_
    channelId.value = playlist.info.author?.id

    const videos = []
    await untilEndOfLocalPlayList(playlist, (p) => {
      videos.push(...parseLocalPlaylistVideos(p.items))
    })

    playlistItems.value = videos

    isLoading.value = false
  } catch (err) {
    if (await getPlaylistInformationOfAccount()) { return }

    console.error(err)
    const errorMessage = t('Local API Error (Click to copy)')
    showToast(`${errorMessage}: ${err}`, 10000, () => {
      copyToClipboard(err)
    })
    if (backendPreference.value === 'local' && backendFallback.value) {
      showToast(t('Falling back to Invidious API'))
      getPlaylistInformationInvidious()
    } else {
      isLoading.value = false
    }
  }
}

async function getPlaylistInformationInvidious() {
  isLoading.value = true

  try {
    const { playlist: result, nextIndex } = await invidiousGetPlaylistInfo(props.playlistId)

    playlistTitle.value = result.title
    playlistTotalVideoCount.value = result.videoCount
    channelName.value = result.author
    channelId.value = result.authorId

    const videos = result.videos
    const remainingVideos = await fetchAllInvidiousPlaylistVideos(result.playlistId, nextIndex)
    videos.push(...remainingVideos)

    playlistItems.value = videos

    isLoading.value = false
  } catch (err) {
    console.error(err)
    const errorMessage = t('Invidious API Error (Click to copy)')
    showToast(`${errorMessage}: ${err}`, 10000, () => {
      copyToClipboard(err)
    })
    if (process.env.SUPPORTS_LOCAL_API && backendPreference.value === 'invidious' && backendFallback.value) {
      showToast(t('Falling back to Local API'))
      getPlaylistInformationLocal()
    } else {
      isLoading.value = false
    }
  }
}

function parseUserPlaylist(playlist) {
  playlistTitle.value = playlist.playlistName
  channelName.value = ''
  channelId.value = ''

  const isCurrentVideoInParsedPlaylist = findIndexOfCurrentVideoInPlaylist(playlist.videos) !== -1
  if (!isCurrentVideoInParsedPlaylist) {
    // grab 2nd video if the 1st one is current & deleted
    // or the prior video in the list before the current video's deletion
    const targetVideoIndex = currentVideoIndexZeroBased.value - 1
    prevVideoBeforeDeletion = targetVideoIndex >= 0 ? playlistItems.value[targetVideoIndex] : null
  }

  playlistItems.value = getSortedPlaylistItems(playlist.videos, sortOrder.value, locale.value, reversePlaylist.value)

  isLoading.value = false
}

function shufflePlaylistItems() {
  // Prevents the array from affecting the original object
  const items = playlistItems.value.slice()

  let cachedCurrentVideos

  if (currentVideo.value != null) {
    cachedCurrentVideos = items.splice(currentVideoIndexZeroBased.value, 1)
    // There is no else case
    // If current video is absent in (removed from) the playlist, nothing should be changed
  }

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    const temp = items[i]
    items[i] = items[j]
    items[j] = temp
  }

  if (cachedCurrentVideos && cachedCurrentVideos.length > 0) {
    items.unshift(cachedCurrentVideos[0])
  }

  randomizedPlaylistItems.value = items
}

const playlistItemsWrapper = useTemplateRef('playlistItemsWrapper')

/**
 * @param {number} index
 */
function scrollToVideo(index) {
  const container = playlistItemsWrapper.value

  if (container != null) {
    const currentVideoItemEl = container.children[index]

    if (currentVideoItemEl != null) {
      // Watch view can be ready sooner than this component
      container.scrollTop = currentVideoItemEl.offsetTop - container.offsetTop
    }
  }
}

function scrollToCurrentVideo() {
  if (isCollapsed.value) return
  scrollToVideo(currentVideoIndexZeroBased.value)
}

function pausePlayer() {
  emit('pause-player')
}

/** @param {string} videoId */
async function removeVideo(videoId) {
  try {
    await setInPlaylist(props.playlistId, videoId, false)
  } catch (error) {
    console.error(error)
    showToast(t('YouDesk.Account error'))
    return
  }

  // The open video goes on, and the next one is the one that came after it
  if (videoId === props.videoId) {
    prevVideoBeforeDeletion = playlistItems.value[currentVideoIndexZeroBased.value - 1] ?? null
  }

  const isOther = item => item.videoId !== videoId
  playlistItems.value = playlistItems.value.filter(isOther)
  randomizedPlaylistItems.value = randomizedPlaylistItems.value.filter(isOther)
  playlistTotalVideoCount.value--
  showToast(t('YouDesk.Removed'))
}

const videoIsLastInInPlaylistItems = computed(() => {
  if (shuffleEnabled.value) {
    return videoIndexInPlaylistItems.value === randomizedPlaylistItems.value.length - 1
  } else {
    return videoIndexInPlaylistItems.value === playlistItems.value.length - 1
  }
})

const shouldStopDueToPlaylistEnd = computed(() => {
  // Loop enabled = should not stop
  return videoIsLastInInPlaylistItems.value && !loopEnabled.value
})

defineExpose({
  playNextVideo,
  playPreviousVideo,
  shouldStopDueToPlaylistEnd,
  getState: () => ({
    index: reversePlaylist.value
      ? playlistItems.value.length - currentVideoIndexOneBased.value
      : currentVideoIndexZeroBased.value,
    reverse: reversePlaylist.value,
    shuffle: shuffleEnabled.value,
    loop: loopEnabled.value
  })
})
</script>

<style scoped src="./WatchVideoPlaylist.css" />
