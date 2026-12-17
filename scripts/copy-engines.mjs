import { copyFile, mkdir } from 'node:fs/promises'

const source = new URL('../node_modules/stockfish/', import.meta.url)
const target = new URL('../public/engines/', import.meta.url)

await mkdir(target, { recursive: true })
await copyFile(new URL('bin/stockfish-19-lite-single.js', source), new URL('stockfish-19-lite-single.js', target))
await copyFile(new URL('bin/stockfish-19-lite-single.wasm', source), new URL('stockfish-19-lite-single.wasm', target))
await copyFile(new URL('Copying.txt', source), new URL('stockfish-LICENSE.txt', target))
