/**
 * Starts a built app that cannot reach YouTube: every address leads to the server in this file,
 * which answers with made-up videos. For checks of the interface.
 *
 *   node tests/offline/start.mjs <path of the app> [more arguments for the app]
 *
 * OFFLINE_ACCOUNT=1 signs in to a made-up account (Linux only: the others encrypt the file).
 * OFFLINE_UPDATE=<package file, named as on the download page> offers it as version 99.0.0.
 * OFFLINE_SPEED=<file with a number> sends the video as YouTube does, at so many kbit/s, see sabr.mjs.
 * OFFLINE_SLOW=<part of an address> answers there only after 15 s. OFFLINE_REFUSED=1 refuses every video
 * that is asked for without the account.
 *
 * Needs `openssl`. The profile is new each time and is deleted at the end.
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout } from 'node:timers/promises'

import { answer } from './answers.mjs'
import { inLanguageOfRequest } from './russian.mjs'

const [appPath, ...appArguments] = process.argv.slice(2)
if (!appPath) { throw new Error('Which app? Give the path of its executable') }

const folder = mkdtempSync(join(tmpdir(), 'desktube-offline-'))
const [key, cert] = [join(folder, 'key.pem'), join(folder, 'cert.pem')]
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=offline', '-keyout', key, '-out', cert], { stdio: 'ignore' })

if (process.env.OFFLINE_ACCOUNT) {
  // This store has no encryption, so the app reads the file as plain text
  appArguments.push('--password-store=basic')
  writeFileSync(join(folder, 'account'), JSON.stringify({
    client: {}, accessToken: 'offline', refreshToken: 'offline', expires: Date.now() + 86_400_000, name: 'Owner', handle: '@owner', photo: 'https://yt3.ggpht.com/owner'
  }))
}

const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (request, response) => {
  const url = new URL(request.url, `https://${request.headers.host}`)
  const chunks = await Array.fromAsync(request)
  if (url.host === 'offline.googlevideo.com' && request.method === 'POST') {
    response.writeHead(200, { 'Access-Control-Allow-Origin': request.headers.origin ?? '*', 'Content-Type': 'application/vnd.yt-ump' })
    return (await import('./sabr.mjs')).stream(url, Buffer.concat(chunks), response)
  }
  const asked = Buffer.concat(chunks).toString()
  const { status = 200, headers, body } = request.method === 'OPTIONS'
    ? { status: 204 }
    : answer(url, asked, request.headers.range)

  console.log(status, request.method, url.host + url.pathname, request.headers.authorization ? 'account' : '')
  if (process.env.OFFLINE_SLOW && url.href.includes(process.env.OFFLINE_SLOW)) { await setTimeout(15_000) }
  response.writeHead(status, {
    'Access-Control-Allow-Origin': request.headers.origin ?? '*',
    'Access-Control-Allow-Headers': request.headers['access-control-request-headers'] ?? '*',
    'Access-Control-Allow-Credentials': 'true',
    ...headers
  })
  response.end(typeof body === 'string' && url.host === 'www.youtube.com' ? inLanguageOfRequest(body, asked, request.headers['accept-language']) : body)
})

server.listen(0, '127.0.0.1', () => {
  const app = spawn(appPath, [
    `--host-resolver-rules=MAP * 127.0.0.1:${server.address().port}`,
    // A proxy would look up the addresses itself
    '--no-proxy-server',
    '--ignore-certificate-errors',
    '--mute-audio',
    `--user-data-dir=${folder}`,
    ...appArguments
  ], { stdio: 'inherit' })

  app.on('exit', () => {
    server.close()
    server.closeAllConnections()
    rmSync(folder, { recursive: true, force: true })
  })
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) { process.on(signal, () => app.kill()) }
})
