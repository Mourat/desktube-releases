import { app } from 'electron'
import asyncFs from 'fs/promises'
import path from 'path'

/** The songs that play without the internet, and their covers. See src/renderer/music/offline.js */
const NAME = /^[\w-]{11}\.(?:m4a|jpg)$/

const getFolder = () => path.join(app.getPath('userData'), 'music')

/** @param {string} name */
function placeOf(name) {
  if (typeof name !== 'string' || !NAME.test(name)) { throw new Error('Invalid file name') }
  return path.join(getFolder(), name)
}

/** A file is there only when all of it is @param {import('electron').WebContents} _page @param {string} name @param {Uint8Array} data */
export async function saveMusicFile(_page, name, data) {
  const place = placeOf(name)
  if (!(data instanceof Uint8Array) || data.length === 0) { throw new Error('Invalid data') }

  await asyncFs.mkdir(getFolder(), { recursive: true })
  await asyncFs.writeFile(`${place}.part`, data)
  await asyncFs.rename(`${place}.part`, place)
}

/** @returns {Promise<string[]>} */
export const listMusicFiles = async () => (await asyncFs.readdir(getFolder()).catch(() => [])).filter(name => NAME.test(name))

/** @param {import('electron').WebContents} _page @param {string[]} names */
export async function removeMusicFiles(_page, names) {
  await Promise.all(names.map(name => asyncFs.rm(placeOf(name), { force: true })))
}

/** @param {string} name @returns {Promise<Response>} */
export async function answerMusicFile(name) {
  try {
    return new Response(await asyncFs.readFile(placeOf(name)), { headers: { 'Content-Type': name.endsWith('.jpg') ? 'image/jpeg' : 'audio/mp4' } })
  } catch {
    return new Response(null, { status: 404 })
  }
}
