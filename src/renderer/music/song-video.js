/**
 * The whole music video of a song (owner's wish).
 * The sound plays on its own as for every song, see sound.js. Here only the picture is loaded, and it follows the sound.
 */

import { getSabrFormats } from '../helpers/player/sabr-start'
import { buildFormatId } from '../helpers/player/SabrManifestParser'
import { searchMusic, getSongMix } from './api'
import { chooseClipFormat, clipFormats, linesOf } from './clip-rules'
import { findClip } from './search-order'
import { getPosition, getSource as getKnown } from './sound'
import { getRequest, getSource, readTrack } from './tracks'
import { nextPiece, oldPieces, speedFor } from './song-video-rules'

/** In milliseconds */
const TICK = 250

const wait = (time) => new Promise(resolve => setTimeout(resolve, time))
const once = (target, name) => new Promise(resolve => target.addEventListener(name, resolve, { once: true }))

/** @type {Map<string, Promise<string>>} song and its video, empty: it has none */
const found = new Map()

/**
 * Asked only when the user wants the video. YouTube Music names it beside the song, else the search may know one of the same name
 * @param {import('./parse').Song} song
 * @returns {Promise<string>} empty: there is none
 */
export async function findVideo(song) {
  const { clipId, videoId } = song
  if (clipId) { return clipId }
  if (!found.has(videoId)) {
    const search = searchVideo(song)
    found.set(videoId, search)
    search.catch(() => found.delete(videoId))
  }
  return found.get(videoId)
}

/** @param {import('./parse').Song} song */
async function searchVideo(song) {
  const { songs } = await getSongMix(song.videoId)
  const { clipId } = songs.find(({ videoId }) => videoId === song.videoId) ?? {}
  if (clipId) { return clipId }
  const { shelves } = await searchMusic(`${song.artist} ${song.title}`)
  return findClip(song, shelves.flatMap(({ items }) => items)) ?? ''
}

/** @param {import('./tracks').Source} source @param {number} lines the most that the user wants @param {boolean} hasH264 */
async function openTrack(source, lines, hasH264) {
  const { duration, formats: all } = getSabrFormats(source.info)
  const formats = hasH264 ? all : all.filter(({ mimeType }) => !mimeType.startsWith('video/mp4'))
  const format = chooseClipFormat(formats, lines)
  const sound = formats.find(({ mimeType }) => mimeType.startsWith('audio'))
  if (!format || !sound) { throw new Error('No picture that every device plays') }
  const ids = [sound, format].map(buildFormatId)
  // With a session of its own: a refusal must not stop the music
  const request = getRequest(source, ids)
  const qualities = [...new Set(clipFormats(formats).map(linesOf))].reverse()
  return { ...await readTrack(format, ids[1], 'video', duration, request), request, source, lines, qualities }
}

/**
 * @param {HTMLVideoElement} video
 * @param {string} id of the video, whose sound plays
 * @param {AbortSignal} signal ends it
 * @param {object} options
 * @param {() => number} options.getLines the quality that the user wants now
 * @param {(lines: number, qualities: number[]) => void} options.onQuality the one that is loaded, and all that there are
 * @param {() => void} options.onShown the first picture is there
 * @param {boolean} [options.hasH264] whether this video plays in H.264
 * @returns {Promise<void>} when it has ended. Fails when YouTube does not give the video
 */
export async function followSound(video, id, signal, { getLines, onQuality, onShown, hasH264 = true }) {
  let track = await openTrack(await getKnown(id) ?? await getSource(id), getLines(), hasH264)
  const media = new MediaSource()
  const address = URL.createObjectURL(media)
  video.src = address
  await once(media, 'sourceopen')
  URL.revokeObjectURL(address)
  const buffer = media.addSourceBuffer(track.format.mimeType)
  const change = async (act) => {
    act()
    await once(buffer, 'updateend')
  }
  await change(() => buffer.appendBuffer(track.init))
  onQuality(linesOf(track.format), track.qualities)

  let { pieces } = track
  const loaded = new Set()
  let isShown = false
  const timer = setInterval(() => {
    const time = getPosition()
    const speed = speedFor(time, video.currentTime)
    if (speed !== null) {
      video.playbackRate = speed
      if (!isShown && !video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        isShown = true
        onShown()
      }
    } else if (!video.seeking && [...loaded].some(i => pieces[i].startTime <= time && pieces[i].endTime > time)) {
      video.currentTime = time
    }
  }, TICK)

  try {
    let isRenewed = false
    while (!signal.aborted) {
      if (video.error) { throw video.error }
      if (getLines() !== track.lines) {
        const before = track
        track = await openTrack(track.source, getLines(), hasH264)
        if (signal.aborted) { return }
        if (track.format.itag !== before.format.itag) {
          ({ pieces } = track)
          loaded.clear()
          buffer.changeType(track.format.mimeType)
          await change(() => buffer.appendBuffer(track.init))
          onQuality(linesOf(track.format), track.qualities)
        }
      }
      const time = getPosition()
      const next = nextPiece(pieces, loaded, time)
      if (next < 0) {
        await wait(TICK)
        continue
      }
      let data
      try {
        const { startByte, endByte } = pieces[next]
        data = await track.request(pieces[next].getUris()[0], startByte, endByte)
        isRenewed = false
      } catch (error) {
        // YouTube ends a session sometimes. More tries would only bring a block
        if (isRenewed || signal.aborted) { throw error }
        isRenewed = true
        track = await openTrack(await getSource(id), track.lines, hasH264)
        continue
      }
      if (signal.aborted) { return }

      for (const old of oldPieces(pieces, loaded, time)) {
        loaded.delete(old)
        await change(() => buffer.remove(pieces[old].startTime, pieces[old].endTime))
      }
      // What an earlier quality has left
      const start = loaded.size === 0 ? Math.max(0, pieces[next].startTime) : 0
      if (start > 0) { await change(() => buffer.remove(0, start)) }
      await change(() => buffer.appendBuffer(data))
      loaded.add(next)
    }
  } finally {
    clearInterval(timer)
  }
}
