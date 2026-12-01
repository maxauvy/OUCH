// The day's weather image for a relative is encrypted before it goes to
// Dropbox, so Dropbox (or anyone with the bare Dropbox link) only sees an
// unreadable file. The key is a random 256-bit AES-GCM key, made when the
// person turns the sharing on, kept on the device, and given to the relative
// inside OUCH Duo's address, after the `#` (see duoLink.ts): it never reaches
// a server.
//
// File: "OWI1" (4 bytes) + IV (12 bytes) + AES-GCM ciphertext of the image
// (PNG until 0.19, WebP or JPEG since; the type is read from its first bytes).
// Or "OWI2", the same with what the image says sealed with it (see
// weatherImageMeta.ts): the ciphertext then holds the facts' length (4 bytes,
// big-endian), the facts as JSON, then the image. The 4 bytes are also the
// additional data, so a file of another kind or version is refused. Used by
// OUCH (encrypt) and Duo (decrypt); tested in tests/weatherImageCrypto.test.ts.

import { parseWeatherImageMeta, type WeatherImageMeta } from './weatherImageMeta.ts'

const MAGIC = new TextEncoder().encode('OWI1')
const MAGIC_2 = new TextEncoder().encode('OWI2')
const IV_BYTES = 12
const KEY_BYTES = 32

export class WeatherImageKeyError extends Error {
  constructor(message = 'the image could not be opened with this key') {
    super(message)
    this.name = 'WeatherImageKeyError'
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/** A 256-bit key written in base64url: 43 characters. */
export function isWeatherImageKey(text: string | null | undefined): text is string {
  return typeof text === 'string' && /^[A-Za-z0-9_-]{43}$/.test(text)
}

/** A new random key, in the form carried by the Duo address. */
export function newWeatherImageKey(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(KEY_BYTES)))
}

function importKey(key: string, use: KeyUsage): Promise<CryptoKey> {
  if (!isWeatherImageKey(key)) throw new WeatherImageKeyError('not a key')
  return crypto.subtle.importKey('raw', fromBase64Url(key), 'AES-GCM', false, [use])
}

/** The image, encrypted with `key`, as the bytes to upload; with what it says (`meta`), as an OWI2 file. */
export async function encryptWeatherImage(picture: Blob, key: string, meta?: WeatherImageMeta): Promise<Blob> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const magic = meta ? MAGIC_2 : MAGIC
  let plain: Uint8Array<ArrayBuffer> = new Uint8Array(await picture.arrayBuffer())
  if (meta) {
    const facts = new TextEncoder().encode(JSON.stringify(meta))
    const joined = new Uint8Array(4 + facts.length + plain.length)
    new DataView(joined.buffer).setUint32(0, facts.length)
    joined.set(facts, 4)
    joined.set(plain, 4 + facts.length)
    plain = joined
  }
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: magic }, await importKey(key, 'encrypt'), plain)
  return new Blob([magic, iv, sealed], { type: 'application/octet-stream' })
}

/** The image type from its first bytes: WebP, JPEG, else PNG (the images sent before WebP). */
export function weatherImageType(bytes: Uint8Array): 'image/webp' | 'image/jpeg' | 'image/png' {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to))
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  return 'image/png'
}

/** The image back from the uploaded bytes; throws `WeatherImageKeyError` for a wrong key or a file that is not one of these. */
export async function decryptWeatherImage(file: ArrayBuffer, key: string): Promise<Blob> {
  return (await openWeatherImage(file, key)).image
}

/** The image and, from an OWI2 file, what it says (null from an OWI1 file, or facts Duo cannot read: the image still shows).
 * Throws `WeatherImageKeyError` for a wrong key or a file that is not one of these. */
export async function openWeatherImage(file: ArrayBuffer, key: string): Promise<{ image: Blob; meta: WeatherImageMeta | null }> {
  const bytes = new Uint8Array(file)
  const magic = [MAGIC, MAGIC_2].find((m) => m.every((b, i) => bytes[i] === b))
  if (!magic || bytes.length <= magic.length + IV_BYTES) throw new WeatherImageKeyError('not an encrypted weather image')
  const iv = bytes.slice(magic.length, magic.length + IV_BYTES)
  let opened: Uint8Array
  try {
    opened = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: magic }, await importKey(key, 'decrypt'), bytes.slice(magic.length + IV_BYTES)),
    )
  } catch (e) {
    throw e instanceof WeatherImageKeyError ? e : new WeatherImageKeyError()
  }
  let meta: WeatherImageMeta | null = null
  if (magic === MAGIC_2) {
    const length = opened.length >= 4 ? new DataView(opened.buffer, opened.byteOffset).getUint32(0) : Infinity
    if (4 + length > opened.length) throw new WeatherImageKeyError('a damaged weather image')
    try {
      meta = parseWeatherImageMeta(JSON.parse(new TextDecoder().decode(opened.subarray(4, 4 + length))))
    } catch {
      meta = null
    }
    opened = opened.subarray(4 + length)
  }
  const image = opened.slice()
  return { image: new Blob([image], { type: weatherImageType(image) }), meta }
}
