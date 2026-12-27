import { execFileSync } from 'child_process'
import { app, safeStorage } from 'electron'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs'
import path from 'path'

// Up to 0.1.26 the app had another name. This moves the data of those copies.
// shortcut: the only place in the app with the old name, delete it when nobody has 0.1.26 or older
const OLD_NAME = 'StreamTube Desktop'
const OLD_ENTRY = 'streamtube-desktop.desktop'

const READ_SIGN_INS = '--read-old-sign-ins'
const STILL_OPEN = 3
const SIGN_INS = ['account', 'yandex-account']

const oldFolder = () => path.join(app.getPath('appData'), OLD_NAME)

/**
 * The system keeps the key of the sign-ins under the name of the app, and one process can use only one name.
 * So a second process with the old name reads them and gives them back through a pipe, never through the disk.
 */
export const isReadingOldSignIns = () => process.argv.includes(READ_SIGN_INS)

export function readOldSignIns() {
  app.setName(OLD_NAME)
  app.setPath('userData', oldFolder())
  app.dock?.hide()

  // The lock belongs to the folder: the old copy is open, and this shows its window
  if (!app.requestSingleInstanceLock()) { return app.exit(STILL_OPEN) }

  app.whenReady().then(() => {
    const signIns = {}
    for (const name of SIGN_INS) {
      try {
        const data = readFileSync(path.join(oldFolder(), name))
        signIns[name] = safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(data) : data.toString()
      } catch (error) {
        if (error.code !== 'ENOENT') { console.error('An old sign-in could not be read', error) }
      }
    }
    process.stdout.write(JSON.stringify(signIns), () => app.exit())
  })
}

/** @returns {boolean} false: the old copy is still open */
export function moveOldData() {
  const folder = app.getPath('userData')
  if (path.dirname(folder) !== app.getPath('appData') || !existsSync(oldFolder()) || existsSync(path.join(folder, 'settings.db'))) { return true }

  let signIns = {}
  try {
    const options = process.argv.slice(1).filter(argument => argument.startsWith('--') && !argument.startsWith('--remote-debugging'))
    signIns = JSON.parse(execFileSync(process.execPath, [...options, READ_SIGN_INS], {
      stdio: ['ignore', 'pipe', 'inherit'], timeout: 30_000
    }))
  } catch (error) {
    if (error.status === STILL_OPEN) { return false }
    console.error('The old sign-ins could not be read, sign in again', error)
  }

  try {
    // The lock is a file in the folder
    app.releaseSingleInstanceLock()
    rmSync(folder, { recursive: true, force: true })
    renameSync(oldFolder(), folder)
    app.requestSingleInstanceLock()
  } catch (error) {
    console.error('The old data could not be moved', error)
    return true
  }

  if (process.platform === 'linux') {
    const { HOME, XDG_DATA_HOME } = process.env
    rmSync(path.join(XDG_DATA_HOME || path.join(HOME, '.local/share'), 'applications', OLD_ENTRY), { force: true })
  }

  app.whenReady().then(() => {
    for (const [name, text] of Object.entries(signIns)) {
      writeFileSync(path.join(folder, name), safeStorage.isEncryptionAvailable() ? safeStorage.encryptString(text) : text, { mode: 0o600 })
    }
  })
  return true
}
