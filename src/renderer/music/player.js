/** The queue of the songs and what the user does with it */

import { computed, shallowReactive, watch } from 'vue'

import store from '../store/index'
import i18n from '../i18n/index'
import { notePieceRefused } from '../helpers/api/account-video'
import { isForbidden } from '../helpers/player/connection-loss'
import { showToast } from '../helpers/utils'
import { getMix, getMoreSongs, getSongMix } from './api'
import { isSaved } from './offline'
import { resizePicture } from './parse'
import { asSound, asVideo, nextIndex, shuffleAfter, unshuffle, withoutKnown } from './queue'
import { findVideo } from './song-video'
import {
  closeSound, forgetSound, getDuration, getPosition, isFromAccount, isSoundOpen, listenToSound, pauseSound, playSound, prepareSound, resumeSound, seekSound, SongError
} from './sound'

/** Then the next song is asked for: not at once, because people turn to the next one quickly */
const PREPARE_AFTER = 10
/** In milliseconds */
const STEP_WAIT = 500
/** So many songs are left when an endless list is asked for more */
const FEW = 3
/** Each is a request, and an address that sends many is blocked */
const FAILURES = 3
/** In milliseconds, before each new try when YouTube refuses. It often does so for a moment only, after many songs in a short time */
const REFUSED_WAITS = [5000, 15_000]

/** @typedef {import('./parse').Song} Song */

export const music = shallowReactive({
  /** Never changed, only replaced @type {Song[]} */
  songs: [],
  index: 0,
  /** The name of the album or the list */
  title: '',
  /** The page of the list, empty for a mix */
  from: '',
  isOpen: false,
  /** The user wants the music videos instead of the covers: for every song, until the player is closed. See clip.js */
  isVideo: false,
  isPlaying: false,
  isLoading: false,
  position: 0,
  duration: 0,
  isShuffled: false,
  /** @type {'off' | 'all' | 'one'} */
  repeat: 'off'
})

/** @type {import('vue').ComputedRef<Song | undefined>} */
export const song = computed(() => music.songs[music.index])
/** Also while it loads: then it starts by itself */
export const isGoing = computed(() => music.isPlaying || music.isLoading)
export const hasNext = computed(() => nextIndex(music.index, music.songs.length, music.repeat) >= 0)

/** The order before the shuffle @type {Song[]} */
let original = []
/**
 * What comes after the songs that are already here: the next part of a long list, or more songs of an endless mix
 * @typedef {{ ask: (continuation: string | null) => Promise<{ songs: Song[], continuation: string | null }>, continuation: string | null, isEndless?: boolean }} Rest
 * @type {Rest | null}
 */
let rest = null
let failures = 0
/** The song that was loaded once more after an error */
let retried = { id: '', times: 0 }
/** In a row. Only a song that plays ends a real block, so then each song is asked for once */
let refusals = 0
/** The next song that was asked for while the present one plays. Once only: this is looked at four times a second, and a refused song would be asked for each time */
let prepared = ''
/** Belongs to one list: the answers for an earlier one are dropped */
let list = 0
/** The same for a song that is being opened */
let opening = 0

const { t } = i18n.global

/** @param {Song} old @param {Song} item */
function replace(old, item) {
  if (old === item) { return }
  const change = (one) => one === old ? item : one
  original = original.map(change)
  music.songs = music.songs.map(change)
}

/** An empty `clipId` says that the song has no video: each is asked for once @param {Song} item */
async function learnVideo(item) {
  if (item.clipId !== undefined) { return item }
  const clipId = await findVideo(item).catch((error) => {
    console.warn('Not known whether the song has a video', error)
    return ''
  })
  const known = { ...item, clipId }
  // In one step: the button of the player would take a present song with another `clipId` for one that still has to be changed
  replace(item, music.isVideo && item === song.value ? asVideo(known) : known)
  return known
}

/** @param {number} index @param {number} [position] @param {number} [wait] */
async function open(index, position = 0, wait = 0) {
  const current = ++opening
  prepared = ''
  music.index = index
  music.position = position
  music.duration = 0
  music.isLoading = true
  if (music.isVideo && song.value.clipId === undefined) {
    closeSound()
    await new Promise(resolve => setTimeout(resolve, wait))
    if (current !== opening) { return }
    wait = 0
    await learnVideo(song.value)
    if (current !== opening || !music.isLoading) { return }
  }
  if (music.isVideo) { replace(song.value, asVideo(song.value)) }
  const { videoId } = song.value
  try {
    if (!await playSound(videoId, position, wait)) { return }
    failures = refusals = 0
  } catch (error) {
    if (song.value?.videoId === videoId) { handleError(error) }
    return
  }
  music.isLoading = false
  extend()
}

/** @param {Error} error */
function handleError(error) {
  console.error(error)
  // Another program took the sound, or the user was faster
  if (error.name === 'AbortError' || error.name === 'NotAllowedError') {
    music.isLoading = false
    return
  }

  const { videoId } = song.value
  forgetSound(videoId)
  const tried = retried.id === videoId ? retried.times : 0
  const canAsk = store.getters.getPlayWithAccount && store.getters.getSignedIn
  const again = isForbidden(error) ? notePieceRefused({ fromAccount: isFromAccount(), tried, canAsk }) : tried === 0
  if (!(error instanceof SongError) && again) {
    retried = { id: videoId, times: tried + 1 }
    open(music.index, music.position)
    return
  }

  // YouTube refuses single videos, above all to the addresses of a VPN. That is no block: the song itself plays
  if (song.value.soundId && (error instanceof SongError || isSaved(song.value.soundId))) {
    showToast(error instanceof SongError ? t('App.Clip refused') : t('App.Clip does not load'))
    replace(song.value, asSound(song.value))
    open(music.index, music.position)
    return
  }

  if (error.isBlocked && refusals < REFUSED_WAITS.length) {
    if (refusals === 0) { showToast(t('App.Music refused')) }
    open(music.index, music.position, REFUSED_WAITS[refusals++])
    return
  }

  // Without the internet the list goes on with what is on the disk
  const saved = error instanceof SongError ? -1 : music.songs.findIndex((one, index) => index > music.index && isSaved(one.soundId ?? one.videoId))
  if (saved > 0) {
    open(saved)
    return
  }

  closeSound()
  music.isLoading = music.isPlaying = false
  if (error.isBlocked || isForbidden(error)) {
    showToast(store.getters.getSignedIn ? t('App.Music blocked') : t('App.Sign in to watch'))
  } else if (error instanceof SongError && ++failures < FAILURES && music.index + 1 < music.songs.length) {
    open(music.index + 1)
  } else {
    showToast(`${t('App.Song does not play')}: ${error.message}`)
  }
}

/** A song that the user chooses has all its tries again */
function resetTries() {
  retried = { id: '', times: 0 }
  if (refusals < REFUSED_WAITS.length) { refusals = 0 }
}

/** @param {Song[]} songs */
function add(songs) {
  original.push(...songs)
  music.songs = [...music.songs, ...music.isShuffled ? shuffleAfter(songs, -1) : songs]
}

/** A list goes on to its own end and stops there. Only a mix has no end, and going round it stays as it is */
let isExtending = false
async function extend() {
  if (!rest || isExtending || (rest.isEndless && music.repeat !== 'off') || music.songs.length - music.index > FEW) { return }
  isExtending = true
  const current = list
  try {
    const { songs, continuation } = await rest.ask(rest.continuation)
    if (current !== list) { return }
    // A mix brings the same songs again, in a list they stand twice on purpose
    add(rest.isEndless ? withoutKnown(music.songs, songs) : songs)
    rest = continuation ? { ...rest, continuation } : null
  } catch (error) {
    console.warn('No more songs', error)
  } finally {
    isExtending = false
  }
}

/**
 * @param {Song[]} songs
 * @param {{ index?: number, title?: string, from?: string, isShuffled?: boolean, rest?: Rest | null }} [options]
 */
export function playSongs(songs, { index = 0, title = '', from = '', isShuffled = false, rest: more = null } = {}) {
  list++
  rest = more
  failures = 0
  resetTries()
  original = [...songs]
  music.title = title
  music.from = from
  music.isShuffled = isShuffled
  // Any song can be the first one then
  music.songs = isShuffled ? shuffleAfter(songs, -1) : [...songs]
  open(isShuffled ? 0 : index)
}

/** The song, then similar ones without an end @param {Song} first */
export const playMix = (first) => playSongs([first], {
  title: t('App.Mix'),
  rest: { ask: (continuation) => continuation ? getMoreSongs(continuation) : getSongMix(first.videoId), continuation: null, isEndless: true }
})

/** The mix of an artist @param {import('./parse').Mix} mix @param {string} title */
export async function playList(mix, title) {
  const { songs, continuation } = await getMix(mix)
  if (songs.length === 0) { return }
  playSongs(songs, { title, rest: continuation ? { ask: getMoreSongs, continuation, isEndless: true } : null })
}

/** @param {Song} next @param {boolean} isLast */
export function addToQueue(next, isLast) {
  if (!song.value) {
    playSongs([next])
    return
  }
  // A copy: the same song may stand in the list twice
  const copy = { ...next }
  music.songs = music.songs.toSpliced(isLast ? music.songs.length : music.index + 1, 0, copy)
  original.push(copy)
  showToast(t('App.Added to queue'))
}

export function togglePlay() {
  if (!song.value) { return }
  if (music.isPlaying) {
    pauseSound()
  } else if (music.isLoading) {
    // It starts by itself
  } else if (isSoundOpen()) {
    resumeSound().catch(handleError)
  } else {
    open(music.index, music.position)
  }
}

/** @param {number} index */
export function playAt(index) {
  resetTries()
  open(index)
}

/**
 * The present song as its music video. That is another recording, so the sound changes too
 * @param {string} id of the video
 * @returns {Promise<boolean>} false: another song was chosen meanwhile
 */
export async function playVersion(id) {
  const current = song.value
  // The present sound goes on until the other one is ready
  const { source } = await prepareSound(id)
  if (song.value !== current) { return false }

  replace(current, asVideo({ ...current, clipId: id }))
  resetTries()
  const { duration } = source?.info.basic_info ?? {}
  open(music.index, !duration || music.position < duration - 10 ? music.position : 0)
  return true
}

/** @param {Song} next */
async function prepare(next) {
  const { videoId } = music.isVideo ? asVideo(await learnVideo(next)) : next
  await prepareSound(videoId)
}

/** One song on or back: a user who looks for a song passes over several @param {number} index */
function step(index) {
  resetTries()
  open(index, 0, STEP_WAIT)
}

export function playNext() {
  const index = nextIndex(music.index, music.songs.length, music.repeat)
  if (index >= 0) { step(index) }
}

export function playPrevious() {
  // As everywhere: first to the start of the song
  if (music.position > 5 || music.index === 0) { seek(0) } else { step(music.index - 1) }
}

/** @param {number} seconds */
export function seek(seconds) {
  music.position = seconds
  if (isSoundOpen() && !music.isLoading) { seekSound(seconds) }
}

export function toggleShuffle() {
  music.isShuffled = !music.isShuffled
  const current = song.value
  music.songs = music.isShuffled ? shuffleAfter(music.songs, music.index) : unshuffle(music.songs, original)
  music.index = music.songs.indexOf(current)
}

export function toggleRepeat() {
  music.repeat = { off: 'all', all: 'one', one: 'off' }[music.repeat]
}

listenToSound({
  onError: handleError,
  play: () => { music.isPlaying = true },
  pause: () => { music.isPlaying = false },
  durationchange: () => { music.duration = Number.isFinite(getDuration()) ? getDuration() : 0 },
  timeupdate: () => {
    if (music.isLoading) { return }
    music.position = getPosition()
    const next = music.songs[nextIndex(music.index, music.songs.length, music.repeat, true)]
    // A failure says so when its turn comes
    if (!next || next === song.value || music.position <= PREPARE_AFTER) { return }
    const key = `${music.isVideo} ${next.videoId}`
    if (key === prepared) { return }
    prepared = key
    prepare(next).catch(() => {})
  },
  ended: () => {
    const index = nextIndex(music.index, music.songs.length, music.repeat, true)
    if (index === music.index) {
      seekSound(0)
      resumeSound()
    } else if (index >= 0) {
      playAt(index)
    } else {
      music.isPlaying = false
    }
  }
})

/** A video starts in another tab, see `#onVideoStarted` in src/main/tabs.js. The element is paused already, only a song that loads has to be stopped here */
window.addEventListener('other-sound', () => {
  if (!music.isLoading) { return }
  closeSound()
  music.isLoading = music.isPlaying = false
})

const session = navigator.mediaSession

watch(song, (now) => {
  session.metadata = now
    ? new MediaMetadata({ title: now.title, artist: now.artist, album: now.album ?? music.title, artwork: [{ src: resizePicture(now.picture, 480), sizes: '480x480' }] })
    : null
})
watch(isGoing, (on) => { session.playbackState = on ? 'playing' : 'paused' })
watch(() => [Math.floor(music.position), music.duration], ([, duration]) => {
  if (duration > 0) { session.setPositionState({ duration, position: Math.min(music.position, duration) }) }
})
Object.entries({
  play: () => { if (!music.isPlaying) { togglePlay() } },
  pause: () => { if (music.isPlaying) { togglePlay() } },
  nexttrack: playNext,
  previoustrack: playPrevious,
  seekto: ({ seekTime }) => seek(seekTime)
}).forEach(([action, handler]) => watch(() => !!song.value, (hasSong) => session.setActionHandler(action, hasSong ? handler : null)))
