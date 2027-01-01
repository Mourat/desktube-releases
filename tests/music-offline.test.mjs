import assert from 'node:assert/strict'
import test from 'node:test'

import { compareFiles, nextTask } from '../src/renderer/music/offline-rules.js'

const song = (videoId) => ({ videoId })
const playlists = {
  A: { isOffline: true, songs: [song('one'), song('two')] },
  B: { isOffline: true, songs: [song('two'), song('three')] },
  C: { songs: [song('four')] }
}

test('only the songs of the lists with the switch are kept', () => {
  assert.deepEqual(nextTask({ playlists, saved: {} }, new Map()), { load: song('one'), remove: [] })
  assert.deepEqual(nextTask({ playlists, saved: { one: {}, two: {} } }, new Map()), { load: song('three'), remove: [] })
  assert.deepEqual(nextTask({ playlists, saved: { one: {}, two: {}, three: {}, four: {} } }, new Map()), { load: undefined, remove: ['four'] })
  const turnedOff = { ...playlists, A: { ...playlists.A, isOffline: false } }
  assert.deepEqual(nextTask({ playlists: turnedOff, saved: { one: {}, two: {} } }, new Map()).remove, ['one'], 'the other list needs the second one')
})

test('a song that fails lets the others go first', () => {
  assert.deepEqual(nextTask({ playlists, saved: {} }, new Map([['one', 1]])).load, song('two'))
  assert.deepEqual(nextTask({ playlists, saved: { two: {}, three: {} } }, new Map([['one', 3]])).load, song('one'))
  assert.equal(nextTask({ playlists, saved: { two: {}, three: {} } }, new Map([['one', Infinity]])).load, undefined)
})

test('files that are lost, and files that nobody knows', () => {
  const [a, b, c] = ['a', 'b', 'c'].map(letter => letter.repeat(11))
  assert.deepEqual(compareFiles({ [a]: {}, [b]: {} }, [`${a}.m4a`, `${a}.jpg`, `${c}.m4a`]), { lost: [b], unknown: [`${c}.m4a`] })
})
