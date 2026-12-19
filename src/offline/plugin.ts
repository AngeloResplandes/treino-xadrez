import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'
import { offlineManifest } from './manifest.ts'

/** Gera o sw.js no build, com a lista de arquivos e uma versão tirada do conteúdo deles. */
export function offline(): Plugin {
  let root = ''
  let publicDir = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      root = config.root
      publicDir = config.publicDir
    },
    async generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const files: string[] = []
      for (const [name, item] of Object.entries(bundle)) {
        files.push(name)
        hash.update(name).update(item.type === 'chunk' ? item.code : item.source)
      }
      for (const path of await listFiles(publicDir)) {
        const name = relative(publicDir, path).split(sep).join('/')
        files.push(name)
        hash.update(name).update(await readFile(path))
      }
      const template = await readFile(join(root, 'src/offline/service-worker.js'), 'utf8')
      const manifest = offlineManifest(files.sort(), hash.update(template).digest('hex').slice(0, 12))
      const source = template.replace('self.__OFFLINE__', JSON.stringify(manifest))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

async function listFiles(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true, recursive: true }).catch(() => [])
  return entries.filter((entry) => entry.isFile() && entry.name !== '.DS_Store').map((entry) => join(entry.parentPath, entry.name))
}
