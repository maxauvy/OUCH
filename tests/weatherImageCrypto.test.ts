// Run with `npm test`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decryptWeatherImage, encryptWeatherImage, isWeatherImageKey, newWeatherImageKey, openWeatherImage, WeatherImageKeyError, weatherImageType } from '../src/lib/weatherImageCrypto.ts'

const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5])], { type: 'image/png' })

test('a new key is 256 random bits in 43 base64url characters, never twice the same', () => {
  const a = newWeatherImageKey()
  assert.ok(isWeatherImageKey(a))
  assert.notEqual(a, newWeatherImageKey())
  assert.equal(isWeatherImageKey('trop-court'), false)
  assert.equal(isWeatherImageKey(`${a}=`), false)
})

test('the image comes back as it went, and the file shows none of it', async () => {
  const key = newWeatherImageKey()
  const sealed = await encryptWeatherImage(png, key)
  const bytes = new Uint8Array(await sealed.arrayBuffer())
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'OWI1')
  assert.ok(!Buffer.from(bytes).includes(Buffer.from([0x89, 0x50, 0x4e, 0x47])))
  const back = await decryptWeatherImage(await sealed.arrayBuffer(), key)
  assert.equal(back.type, 'image/png')
  assert.deepEqual(new Uint8Array(await back.arrayBuffer()), new Uint8Array(await png.arrayBuffer()))
})

test('two uploads of the same image do not look alike (a new IV each time)', async () => {
  const key = newWeatherImageKey()
  const a = new Uint8Array(await (await encryptWeatherImage(png, key)).arrayBuffer())
  const b = new Uint8Array(await (await encryptWeatherImage(png, key)).arrayBuffer())
  assert.notDeepEqual(a, b)
})

test('a wrong key, a changed byte or a plain PNG are refused', async () => {
  const key = newWeatherImageKey()
  const sealed = new Uint8Array(await (await encryptWeatherImage(png, key)).arrayBuffer())
  await assert.rejects(decryptWeatherImage(sealed.buffer, newWeatherImageKey()), WeatherImageKeyError)
  const changed = sealed.slice()
  changed[changed.length - 1] ^= 1
  await assert.rejects(decryptWeatherImage(changed.buffer, key), WeatherImageKeyError)
  await assert.rejects(decryptWeatherImage(await png.arrayBuffer(), key), WeatherImageKeyError)
  await assert.rejects(decryptWeatherImage(sealed.buffer, 'pas une clé'), WeatherImageKeyError)
})

test('the image comes back with its own type: WebP, JPEG, or PNG for the images sent before', async () => {
  const key = newWeatherImageKey()
  const webp = new Blob([new TextEncoder().encode('RIFF\x10\x00\x00\x00WEBPVP8 ')], { type: 'image/webp' })
  const jpeg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])], { type: 'image/jpeg' })
  for (const [image, type] of [[webp, 'image/webp'], [jpeg, 'image/jpeg'], [png, 'image/png']] as const) {
    const back = await decryptWeatherImage(await (await encryptWeatherImage(image, key)).arrayBuffer(), key)
    assert.equal(back.type, type)
  }
  assert.equal(weatherImageType(new Uint8Array([1, 2])), 'image/png')
})

const META = {
  madeAt: Date.UTC(2026, 10, 21, 20, 40),
  date: '2026-11-21',
  level: 3,
  pain: 4,
  trend: 'lower',
  gauges: [
    { kind: 'fatigue', value: 4 },
    { kind: 'mood', value: 4 },
    { kind: 'brainFog', value: 1 },
  ],
  week: 'higher',
} as const

test('an OWI2 file brings the image and what it says, sealed together', async () => {
  const key = newWeatherImageKey()
  const sealed = await encryptWeatherImage(png, key, { ...META, gauges: [...META.gauges] })
  const bytes = new Uint8Array(await sealed.arrayBuffer())
  assert.equal(new TextDecoder().decode(bytes.slice(0, 4)), 'OWI2')
  // Nothing of the facts shows in the file.
  assert.equal(new TextDecoder().decode(bytes).includes('madeAt'), false)
  const { image, meta } = await openWeatherImage(bytes.buffer, key)
  assert.deepEqual(new Uint8Array(await image.arrayBuffer()), new Uint8Array(await png.arrayBuffer()))
  assert.equal(image.type, 'image/png')
  assert.deepEqual(meta, META)
  // The older reading still gives the image alone.
  assert.deepEqual(new Uint8Array(await (await decryptWeatherImage(bytes.buffer, key)).arrayBuffer()), new Uint8Array(await png.arrayBuffer()))
})

test('an OWI1 file opens with no facts', async () => {
  const key = newWeatherImageKey()
  const { meta } = await openWeatherImage(await (await encryptWeatherImage(png, key)).arrayBuffer(), key)
  assert.equal(meta, null)
})

test('an OWI2 file relabelled OWI1, or the other way, is refused', async () => {
  const key = newWeatherImageKey()
  const two = new Uint8Array(await (await encryptWeatherImage(png, key, { ...META, gauges: [...META.gauges] })).arrayBuffer())
  two[3] = '1'.charCodeAt(0)
  await assert.rejects(openWeatherImage(two.buffer, key), WeatherImageKeyError)
  const one = new Uint8Array(await (await encryptWeatherImage(png, key)).arrayBuffer())
  one[3] = '2'.charCodeAt(0)
  await assert.rejects(openWeatherImage(one.buffer, key), WeatherImageKeyError)
})

test('facts Duo cannot read leave the image shown, without them', async () => {
  const key = newWeatherImageKey()
  const odd = await encryptWeatherImage(png, key, { madeAt: 1, date: 'hier', level: 9 } as never)
  const { image, meta } = await openWeatherImage(await odd.arrayBuffer(), key)
  assert.equal(meta, null)
  assert.equal(image.type, 'image/png')
})
