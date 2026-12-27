/**
 * The country where YouTube sees the connection. It is in the visitor data of every answer, so no request of its own is needed
 * @param {string | undefined} visitorData base64 of: id, time, and in field 6 the country
 * @returns {string} two letters, or nothing
 */
export function readCountry(visitorData) {
  const bytes = Buffer.from(decodeURIComponent(visitorData ?? ''), 'base64url').toString('latin1')
  // eslint-disable-next-line no-control-regex
  return bytes.match(/2[^]\n\x02([A-Z]{2})/)?.[1] ?? ''
}
