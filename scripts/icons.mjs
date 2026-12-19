import { mkdir, writeFile } from 'node:fs/promises'
import { crc32, deflateSync } from 'node:zlib'

const BACKGROUND = [0x30, 0x2e, 0x2b]
const PAWN = [0x81, 0xb6, 0x4c]
/** Amostras por lado de cada pixel, para suavizar as bordas. */
const SAMPLES = 4

/** Silhueta de um peão, em coordenadas de 0 a 1. Fica no círculo central que os ícones mascarados preservam. */
function isPawn(x, y) {
  const dx = Math.abs(x - 0.5)
  const head = dx ** 2 + (y - 0.33) ** 2 <= 0.095 ** 2
  const collar = y >= 0.42 && y <= 0.47 && dx <= 0.11
  const body = y >= 0.45 && y <= 0.66 && dx <= 0.06 + (y - 0.45) * 0.6
  const base = y >= 0.64 && y <= 0.72 && dx <= 0.2
  return head || collar || body || base
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function png(size) {
  const rows = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    rows[y * (size * 3 + 1)] = 0
    for (let x = 0; x < size; x++) {
      let hits = 0
      for (let sy = 0; sy < SAMPLES; sy++)
        for (let sx = 0; sx < SAMPLES; sx++)
          if (isPawn((x + (sx + 0.5) / SAMPLES) / size, (y + (sy + 0.5) / SAMPLES) / size)) hits++
      const share = hits / SAMPLES ** 2
      for (let channel = 0; channel < 3; channel++)
        rows[y * (size * 3 + 1) + 1 + x * 3 + channel] = Math.round(
          BACKGROUND[channel] + (PAWN[channel] - BACKGROUND[channel]) * share,
        )
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2, 0, 0, 0], 8)
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

const folder = new URL('../public/icons/', import.meta.url)
await mkdir(folder, { recursive: true })
for (const size of [180, 192, 512]) await writeFile(new URL(`${size}.png`, folder), png(size))
