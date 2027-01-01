import assert from 'node:assert/strict'
import test from 'node:test'

import { isAccountFirst, isRefused, loadWithAccount, notePieceRefused, unlockAddresses } from '../src/renderer/helpers/api/account-video.js'

const ask = async (answer) => {
  const requests = []
  globalThis.window = { ftElectron: { accountRequest: async (...request) => { requests.push(request); return answer() } } }
  return [await loadWithAccount('testvid0001', 20000), requests]
}

test('only a check for robots is asked again with the account', () => {
  assert.ok(isRefused({ status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm you’re not a bot' }))
  assert.ok(!isRefused({ status: 'LOGIN_REQUIRED', reason: 'Private video' }))
  assert.ok(!isRefused({ status: 'LOGIN_REQUIRED', reason: 'Sign in to confirm your age' }))
  assert.ok(!isRefused({ status: 'OK' }))
})

test('the files with an address are taken, with one request', async () => {
  const [answer, requests] = await ask(() => ({
    playabilityStatus: { status: 'OK' },
    streamingData: { serverAbrStreamingUrl: 'x', adaptiveFormats: [{ itag: 1, signatureCipher: 's=1' }, { itag: 2 }, { itag: 3, url: 'y' }] }
  }))
  assert.deepEqual(answer.streamingData, { adaptiveFormats: [{ itag: 1, signatureCipher: 's=1' }, { itag: 3, url: 'y' }] })
  assert.equal(requests.length, 1)
  assert.equal(requests[0][1].playbackContext.contentPlaybackContext.signatureTimestamp, 20000)
})

test('a refusal for the account too, no addresses or no sign-in leave the first answer', async () => {
  assert.equal((await ask(() => ({ playabilityStatus: { status: 'LOGIN_REQUIRED' } })))[0], null)
  assert.equal((await ask(() => ({ playabilityStatus: { status: 'OK' }, streamingData: { adaptiveFormats: [{ itag: 1 }] } })))[0], null)
  assert.equal((await ask(() => { throw new Error('Not signed in') }))[0], null)
})

test('each address is unlocked once', async () => {
  const format = { signature_cipher: 's', decipher: async () => 'open' }
  await unlockAddresses({ adaptive_formats: [format] }, {})
  assert.equal(format.url, 'open')
  assert.equal(format.signature_cipher, undefined)
})

test('refused pieces: a new session, then the account for an hour, and not again after it was refused too', () => {
  const session = { fromAccount: false, canAsk: true }
  assert.equal(notePieceRefused({ ...session, tried: 0 }, 0), true)
  assert.equal(isAccountFirst(1), false)
  assert.equal(notePieceRefused({ ...session, tried: 1, canAsk: false }, 0), false)
  assert.equal(isAccountFirst(1), false)
  assert.equal(notePieceRefused({ ...session, tried: 1 }, 0), true)
  assert.equal(isAccountFirst(1), true)
  assert.equal(isAccountFirst(3600_001), false)
  assert.equal(notePieceRefused({ fromAccount: true, canAsk: true, tried: 2 }, 0), false)
  assert.equal(isAccountFirst(1), false)
})
