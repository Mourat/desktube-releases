/** The parts of the offline music that need neither a page nor files, see tests/music-offline.test.mjs */

/** The songs of all lists with "Listen offline" @param {Record<string, import('./kept').Playlist>} playlists */
export const wantedSongs = (playlists) => new Map(Object.values(playlists).filter(({ isOffline }) => isOffline).flatMap(({ songs }) => songs.map(song => [song.videoId, song])))

/**
 * @param {{ playlists: Record<string, import('./kept').Playlist>, saved: Record<string, object> }} kept
 * @param {Map<string, number>} tries of the songs that did not come. Infinity: YouTube does not give it
 * @returns {{ load: import('./parse').Song | undefined, remove: string[] }} what to do next
 */
export function nextTask({ playlists, saved }, tries) {
  const wanted = wantedSongs(playlists)
  const triesOf = ({ videoId }) => tries.get(videoId) ?? 0
  const missing = [...wanted.values()].filter(song => !(song.videoId in saved) && triesOf(song) < Infinity)
  return {
    load: missing.sort((a, b) => triesOf(a) - triesOf(b))[0],
    remove: Object.keys(saved).filter(id => !wanted.has(id))
  }
}

/** The list and the files have to tell the same @param {Record<string, object>} saved @param {string[]} files */
export const compareFiles = (saved, files) => ({
  lost: Object.keys(saved).filter(id => !files.includes(`${id}.m4a`)),
  unknown: files.filter(name => !(name.slice(0, 11) in saved))
})
