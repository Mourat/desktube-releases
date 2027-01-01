/**
 * "Listen offline" for the user's own playlists, as on the phone. The songs are loaded one after another with pauses, because YouTube
 * blocks an address that asks for much at once. Only one tab does it, and a saved song is never asked for again.
 */

import { buildSabrFormat } from 'googlevideo/utils'
import { computed, ref, watch } from 'vue'

import store from '../store/index'
import { getAudioFormat, loadSound } from '../helpers/downloads'
import { getSabrData, hasSabr } from '../helpers/player/sabr-start'
import { keepList, kept } from './kept'
import { compareFiles, nextTask, wantedSongs } from './offline-rules'
import { resizePicture } from './parse'
import { loadPlaylist } from './playlists'
import { getSource as getKnown, SongError } from './sound'
import { getSource } from './tracks'

/** See src/main/musicFiles.js */
const ADDRESS = 'app://bundle/music-files/'
const COVER_SIZE = 720
/** In milliseconds, between two songs */
const PAUSE = 15_000
/** In milliseconds, after each failure in a row. A block lasts for hours */
const WAITS = [1, 10, 30, 60, 120].map(minutes => minutes * 60_000)
/** In milliseconds: songs can be added to a list on another device */
const CHECK_AFTER = 12 * 3600_000

/** @param {string} id */
// Not with Object.hasOwn(): Vue does not see that
export const isSaved = (id) => id in kept.saved

export const isOnline = ref(navigator.onLine)
;['online', 'offline'].forEach(name => window.addEventListener(name, () => { isOnline.value = navigator.onLine }))

const covers = computed(() => new Map(Object.entries(kept.saved).filter(([, { picture }]) => picture).map(([id, { picture }]) => [picture, `${ADDRESS}${id}.jpg`])))
/** From the disk when it is there @param {string} picture @param {number} size in pixels of the screen */
export const coverAddress = (picture, size) => covers.value.get(picture) ?? resizePicture(picture, size)

/** @param {string} id @returns {Promise<{ file: Blob, loudness?: number } | null>} null: it was not saved */
export async function readSaved(id) {
  if (!isSaved(id)) { return null }
  const answer = await fetch(`${ADDRESS}${id}.m4a`)
  if (answer.ok) { return { file: await answer.blob(), loudness: kept.saved[id].loudness } }

  // Somebody has removed the file
  delete kept.saved[id]
  keepList()
  return null
}

/** @param {string} id of a playlist @param {boolean} isOffline */
export function setOffline(id, isOffline) {
  kept.playlists[id].isOffline = isOffline
  keepList()
}

/** @param {string} id @param {import('./tracks').Source} source */
async function loadSong(id, source) {
  const { info } = source
  const known = info.streaming_data.adaptive_formats
  // Its formats are in the same order
  const sabrData = hasSabr(info) ? getSabrData(info, source.poToken, source.clientInfo) : null
  const formats = sabrData?.formats ?? known.map(format => ({ ...buildSabrFormat(format), url: format.url }))
  const sound = getAudioFormat(formats)
  if (!sound) { throw new SongError('No sound') }

  const data = sabrData ? await loadSound(id, sabrData, sound) : await loadFile(sound.url)
  if (data.length === 0 || (sound.contentLength && data.length !== sound.contentLength)) { throw new Error(`${data.length} of ${sound.contentLength} bytes came`) }
  return { data, loudness: info.player_config?.audio_config?.loudness_db ?? known[formats.indexOf(sound)].loudness_db }
}

/** @param {string} url @returns {Promise<Uint8Array>} */
async function loadFile(url) {
  const answer = await fetch(url)
  if (!answer.ok) { throw new Error(`Answer ${answer.status}`) }
  return new Uint8Array(await answer.arrayBuffer())
}

/** @type {Map<string, number>} */
const tries = new Map()

/** @param {import('./parse').Song} song */
async function save({ videoId: id, picture }) {
  const source = (!tries.has(id) && await getKnown(id)) || await getSource(id)
  const { data, loudness } = await loadSong(id, source)
  await window.ftElectron.saveMusicFile(`${id}.m4a`, data)
  const hasCover = await loadFile(resizePicture(picture, COVER_SIZE)).then(cover => window.ftElectron.saveMusicFile(`${id}.jpg`, cover)).then(() => true, (error) => {
    // The song plays without it
    console.warn('No cover for a saved song', id, error)
    return false
  })
  kept.saved[id] = { loudness, picture: hasCover ? picture : '' }
  keepList()
}

/** @param {string[]} ids */
async function remove(ids) {
  ids.forEach(id => { delete kept.saved[id] })
  keepList()
  await window.ftElectron.removeMusicFiles(ids.flatMap(id => [`${id}.m4a`, `${id}.jpg`])).catch(error => console.error('Not removed', error))
}

async function checkPlaylists() {
  for (const { id, isOffline, checked = 0 } of Object.values(kept.playlists)) {
    if (!isOffline || Date.now() - checked < CHECK_AFTER) { continue }
    try { await loadPlaylist(id) } catch (error) { console.warn('The playlist was not checked', id, error) }
  }
}

const nextChange = () => new Promise(resolve => watch([() => nextTask(kept, tries), isOnline], resolve, { once: true }))

/** Runs as long as the tab is open */
async function work() {
  const { lost, unknown } = compareFiles(kept.saved, await window.ftElectron.listMusicFiles())
  lost.forEach(id => { delete kept.saved[id] })
  kept.isRefused = false
  keepList()
  if (unknown.length > 0) { await window.ftElectron.removeMusicFiles(unknown) }
  watch([() => store.getters.getSignedIn, isOnline], ([signedIn, online]) => { if (signedIn && online) { checkPlaylists() } }, { immediate: true })

  let notBefore = 0
  let failures = 0
  while (true) {
    const task = nextTask(kept, tries)
    if (task.remove.length > 0) {
      await remove(task.remove)
      continue
    }
    const pause = notBefore - Date.now()
    if (!task.load || !isOnline.value) {
      await nextChange()
      continue
    }
    if (pause > 0) {
      await Promise.race([new Promise(resolve => setTimeout(resolve, pause)), nextChange()])
      continue
    }

    const { videoId } = task.load
    try {
      await save(task.load)
      failures = 0
      notBefore = Date.now() + PAUSE
      kept.isRefused = false
    } catch (error) {
      console.error('Not saved', videoId, error)
      const isLost = error instanceof SongError && !error.isBlocked
      tries.set(videoId, isLost ? Infinity : (tries.get(videoId) ?? 0) + 1)
      notBefore = Date.now() + (isLost ? PAUSE : WAITS[Math.min(failures++, WAITS.length - 1)])
      kept.isRefused = !!error.isBlocked
    }
    keepList()
  }
}

/** Nothing to do for those who have never turned it on */
if (wantedSongs(kept.playlists).size > 0 || Object.keys(kept.saved).length > 0) { start() } else { watch(() => wantedSongs(kept.playlists).size > 0, start, { once: true }) }

/** The next tab goes on when this one is closed */
function start() {
  navigator.locks.request('music-offline', work).catch(error => console.error('The music is not saved any more', error))
}
