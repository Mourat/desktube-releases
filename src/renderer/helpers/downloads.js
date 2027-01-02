import { reactive } from 'vue'
import { SabrStream } from 'googlevideo/sabr-stream'
import { EnabledTrackTypes } from 'googlevideo/utils'

import { openFile } from './open-file'
import { joinTracks } from './player/mp4'
import { replaceFilenameForbiddenChars } from './utils'

/**
 * The downloads of this tab by video, they go on when another page is opened
 * @type {Record<string, { state: 'loading' | 'done' | 'failed', progress: number, fileId?: string, cancel: () => void }>}
 */
export const downloads = reactive({})

/** @param {import('googlevideo/shared-types').SabrFormat} format */
const isMp4 = (format) => /^(?:video|audio)\/mp4/.test(format.mimeType ?? '') && !format.isDrc

/**
 * The MP4 formats, one for each height. H.264 plays everywhere, so AV1 is used only where there is nothing else.
 * @param {import('googlevideo/shared-types').SabrFormat[]} formats
 */
export function getVideoFormats(formats) {
  const byHeight = new Map()

  for (const format of formats) {
    if (!format.hasVideo || !isMp4(format)) { continue }

    const other = byHeight.get(format.height)
    const isH264 = format.mimeType.includes('avc1')
    if (!other || (isH264 && !other.mimeType.includes('avc1')) ||
      (isH264 === other.mimeType.includes('avc1') && format.bitrate > other.bitrate)) {
      byHeight.set(format.height, format)
    }
  }

  return [...byHeight.values()].sort((a, b) => b.height - a.height)
}

/** @param {import('googlevideo/shared-types').SabrFormat[]} formats */
export function getAudioFormat(formats) {
  const audio = formats.filter(format => format.hasAudio && !format.hasVideo && isMp4(format))
  const original = audio.filter(format => format.isOriginal)
  return (original.length > 0 ? original : audio).sort((a, b) => b.bitrate - a.bitrate)[0]
}

/** For a service that only listens to the words @param {import('googlevideo/shared-types').SabrFormat[]} formats */
function getSmallestSound(formats) {
  const audio = formats.filter(format => format.hasAudio && !format.hasVideo && !format.isDrc)
  const original = audio.filter(format => format.isOriginal)
  return (original.length > 0 ? original : audio).sort((a, b) => a.bitrate - b.bitrate)[0]
}

/**
 * @param {string} videoId
 * @param {import('../views/Watch/Watch').SabrData} sabrData
 * @param {import('googlevideo/shared-types').SabrFormat} [audioFormat] the smallest one without it
 * @returns {Promise<Uint8Array>}
 */
export async function loadSound(videoId, sabrData, audioFormat = getSmallestSound(sabrData.formats)) {
  const stream = createStream(videoId, sabrData)
  try {
    const { audioStream } = stream.start({
      videoFormat: getVideoFormats(sabrData.formats).at(-1),
      audioFormat,
      enabledTrackTypes: EnabledTrackTypes.AUDIO_ONLY,
      isPostLiveDvr: false
    })
    // Not through a Response: it hides the answer of YouTube behind "Failed to fetch"
    const reader = audioStream.getReader()
    const parts = []
    for (let part = await reader.read(); !part.done; part = await reader.read()) { parts.push(part.value) }
    return new Uint8Array(await new Blob(parts).arrayBuffer())
  } catch (error) {
    stream.abort()
    throw error
  }
}

/** The same for formats that have addresses of their own, as the account gets them */
function createFileStream() {
  const loading = new AbortController()
  return {
    abort: () => loading.abort(),
    start: ({ videoFormat, audioFormat, enabledTrackTypes }) => ({
      videoStream: enabledTrackTypes === EnabledTrackTypes.AUDIO_ONLY ? null : openFile(videoFormat, loading.signal),
      audioStream: openFile(audioFormat, loading.signal)
    })
  }
}

/**
 * @param {string} videoId
 * @param {import('../views/Watch/Watch').SabrData} sabrData
 */
function createStream(videoId, sabrData) {
  if (!sabrData.url) { return createFileStream() }

  return new SabrStream({
    videoId,
    // Without this wrapper the browser refuses the call
    fetchFunction: (...args) => fetch(...args),
    serverAbrStreamingUrl: sabrData.url,
    videoPlaybackUstreamerConfig: sabrData.ustreamerConfig,
    clientInfo: sabrData.clientInfo,
    poToken: sabrData.poToken,
    formats: sabrData.formats
  })
}

/**
 * @param {string} videoId
 * @param {string} title
 * @param {import('../views/Watch/Watch').SabrData} sabrData
 * @param {import('googlevideo/shared-types').SabrFormat | null} videoFormat null for the sound alone
 */
export async function download(videoId, title, sabrData, videoFormat) {
  const audioFormat = getAudioFormat(sabrData.formats)

  const stream = createStream(videoId, sabrData)

  let isCancelled = false

  downloads[videoId] = {
    state: 'loading',
    progress: 0,
    cancel: () => {
      isCancelled = true
      stream.abort()
    }
  }
  const state = downloads[videoId]

  const total = ((videoFormat?.contentLength ?? 0) + (audioFormat.contentLength ?? 0)) || Infinity
  // Names longer than 255 bytes are refused by the file systems, a letter can take 4 of them
  const name = replaceFilenameForbiddenChars([...title].slice(0, 60).join('').replace(/^\.+/, '').trim() || videoId)
  const fileId = await window.ftElectron.startDownload(`${name}.${videoFormat ? 'mp4' : 'm4a'}`)

  try {
    const { videoStream, audioStream } = stream.start({
      videoFormat: videoFormat ?? getVideoFormats(sabrData.formats).at(-1),
      audioFormat,
      enabledTrackTypes: videoFormat ? EnabledTrackTypes.VIDEO_AND_AUDIO : EnabledTrackTypes.AUDIO_ONLY,
      isPostLiveDvr: false
    })

    let written = 0
    for await (const data of videoFormat ? joinTracks(videoStream, audioStream) : audioStream) {
      await window.ftElectron.writeDownload(fileId, data)
      written += data.length
      state.progress = Math.min(written / total, 1)
    }

    if (isCancelled) { throw new Error('Cancelled') }

    await window.ftElectron.finishDownload(fileId, true)
    state.fileId = fileId
    state.state = 'done'
  } catch (error) {
    stream.abort()
    await window.ftElectron.finishDownload(fileId, false)

    if (isCancelled) {
      delete downloads[videoId]
    } else {
      console.error('The download failed', error)
      state.state = 'failed'
    }
  }
}
