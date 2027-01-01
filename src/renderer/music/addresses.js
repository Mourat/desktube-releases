import { ref, shallowRef } from 'vue'

/** @param {{ browseId: string, params?: string }} page */
export const pageAddress = ({ browseId, params }) => ({ path: `/music/page/${browseId}`, query: params ? { params } : {} })

/** The open menu of a song and its place on the screen, see SongMenu.vue @type {import('vue').ShallowRef<{ song: import('./parse').Song & { playlistId?: string }, x: number, y: number } | null>} */
export const openMenu = shallowRef(null)

/** The user looks for a playlist for this song, see PlaylistSheet.vue @type {import('vue').ShallowRef<import('./parse').Song | null>} */
export const songToAdd = shallowRef(null)
/** The user gives a new playlist its name. With `songToAdd` it is the first song there */
export const isNamingPlaylist = ref(false)
