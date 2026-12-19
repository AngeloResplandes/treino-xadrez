import { describe, expect, it } from 'vitest'
import { offlineManifest } from './manifest'

describe('offlineManifest', () => {
  const files = [
    'index.html',
    'assets/index-abc.js',
    'assets/index-abc.js.map',
    'assets/ort-wasm-simd-threaded-def.wasm',
    'engines/maia3-5m.fp16.onnx',
    'engines/stockfish-19-lite-single.wasm',
    'manifest.webmanifest',
    'sw.js',
  ]

  it('baixa o site e o Stockfish na instalação, e o Maia-3 só quando for usado', () => {
    expect(offlineManifest(files, 'v1')).toEqual({
      version: 'v1',
      precache: ['./', 'assets/index-abc.js', 'engines/stockfish-19-lite-single.wasm', 'manifest.webmanifest'],
      onDemand: ['assets/ort-wasm-simd-threaded-def.wasm', 'engines/maia3-5m.fp16.onnx'],
    })
  })
})
