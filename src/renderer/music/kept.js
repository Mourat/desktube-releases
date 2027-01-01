/** The user's playlists of music, kept so that they are there at once with the next start */

import { reactive } from 'vue'

/** @typedef {{ id: string, title: string, songs: import('./parse').Song[], isOffline?: boolean, checked?: number }} Playlist `checked`: when YouTube told its songs */

const NAME = 'music-playlists'

function read() {
  try { return JSON.parse(localStorage.getItem(NAME)) } catch { return null }
}

/**
 * `saved`: the songs that are on the disk, see offline.js. `isRefused`: YouTube gives no more of them now
 * @type {{ playlists: Record<string, Playlist>, songs: Record<string, import('./parse').Song>, saved: Record<string, { loudness?: number, picture: string }>, isRefused: boolean }}
 */
export const kept = reactive({ playlists: {}, songs: {}, saved: {}, isRefused: false, ...read() })

export function keepList() {
  localStorage.setItem(NAME, JSON.stringify(kept))
}

// Another tab with music changed them
addEventListener('storage', ({ key }) => {
  if (key === NAME) { Object.assign(kept, read()) }
})

/** A song that is in no playlist any more is forgotten */
export function updateSongs() {
  const used = new Set(Object.values(kept.playlists).flatMap(({ songs }) => songs.map(({ videoId }) => videoId)))
  Object.keys(kept.songs).filter(id => !used.has(id)).forEach(id => { delete kept.songs[id] })
  keepList()
}
