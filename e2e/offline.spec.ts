import { readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { square, tapMove } from './helpers'

test.use({ serviceWorkers: 'allow' })

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
}

/** Um servidor só deste teste, que pode ser desligado para simular a falta de internet. */
async function serveSite(): Promise<{ url: string; stop: () => Promise<void> }> {
  const server: Server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const file = join('dist', path === '/' ? 'index.html' : decodeURIComponent(path))
    try {
      const body = await readFile(file)
      response.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' })
      response.end(body)
    } catch {
      response.writeHead(404)
      response.end()
    }
  })
  await new Promise<void>((resolve) => server.listen(0, resolve))
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    stop: () =>
      new Promise((resolve) => {
        server.closeAllConnections()
        server.close(() => resolve())
      }),
  }
}

async function choose(page: Page, url: string, bot: string) {
  await page.goto(url)
  await page.getByText(bot, { exact: true }).click()
  await page.getByText('Brancas', { exact: true }).click()
  await page.getByText('Sem relógio', { exact: true }).click()
  await page.getByRole('button', { name: 'Jogar' }).click()
}

test('joga e analisa uma partida sem internet, depois da primeira visita', async ({ page }) => {
  test.setTimeout(120_000)
  const site = await serveSite()
  await page.goto(site.url)
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller)

  // A primeira partida contra um bot de Maia-3 baixa o modelo, que fica guardado.
  await choose(page, site.url, 'Nina')
  await expect(square(page, 'e2')).toBeVisible({ timeout: 60_000 })
  await site.stop()

  await page.reload()
  await choose(page, site.url, 'Nina')
  await tapMove(page, 'e2', 'e4')
  await expect(page.getByRole('list', { name: 'Lances' }).getByRole('button')).toHaveCount(2, { timeout: 20_000 })
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()

  // A análise usa o Stockfish, guardado na primeira visita.
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(page.locator('.graph')).toBeVisible({ timeout: 30_000 })
})

test('explica que o primeiro jogo contra um bot de Maia-3 precisa de internet', async ({ page, context }) => {
  const site = await serveSite()
  await page.goto(site.url)
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready) && navigator.serviceWorker.controller)
  await site.stop()
  await context.setOffline(true)

  await choose(page, site.url, 'Beto')
  await expect(page.getByRole('alert')).toContainText('Você está sem internet')
})
