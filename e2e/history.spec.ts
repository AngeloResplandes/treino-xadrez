import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { moves, result, start, tapMove } from './helpers'

/** Joga e perde rápido: um lance e desistência. */
async function resignQuickly(page: Page, bot: string) {
  await start(page, { bot })
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(result(page)).toContainText('Você perdeu')
}

test('o histórico filtra por bot, exporta e apaga com confirmação', async ({ page }) => {
  await resignQuickly(page, 'Karina')
  await resignQuickly(page, 'Titã')
  await page.goto('/#/historico')
  const items = page.getByRole('main').getByRole('listitem')
  await expect(items).toHaveCount(2)
  await expect(items.first()).toContainText('Titã') // a mais recente primeiro
  await expect(items.first()).toContainText('Você perdeu por desistência')

  await page.getByLabel('Bot').selectOption('Karina')
  await expect(items).toHaveCount(1)
  const download = page.waitForEvent('download')
  await items.getByRole('button', { name: 'PGN' }).click()
  const pgn = await readFile(await (await download).path(), 'utf8')
  expect(pgn).toContain('[Black "Karina (bot)"]')
  expect(pgn).toMatch(/1\. a3 \S+ 0-1/)

  await items.getByRole('button', { name: 'Apagar' }).click()
  await items.getByRole('button', { name: 'Voltar' }).click()
  await expect(items).toHaveCount(1)
  await items.getByRole('button', { name: 'Apagar' }).click()
  await items.getByRole('button', { name: 'Confirmar' }).click()
  await expect(items).toHaveCount(1)
  await expect(items).toContainText('Titã') // o filtro de Karina deixou de existir

  await page.getByRole('button', { name: 'Apagar tudo' }).click()
  await page.getByRole('button', { name: 'Apagar 1 partida' }).click()
  await expect(page.getByText('Suas partidas aparecem aqui')).toBeVisible()
})

test('a escolha mostra o placar e lembra cor e tempo', async ({ page }) => {
  await resignQuickly(page, 'Karina')
  await start(page, { bot: 'Ana', color: 'Pretas', time: '10 min' })
  await page.goto('/#/')
  await expect(page.getByRole('radio', { name: 'Pretas' })).toBeChecked()
  await expect(page.getByRole('radio', { name: '10 min' })).toBeChecked()
  await expect(page.getByText('Vocês ainda não jogaram.')).toBeVisible()
  await page.getByText('Karina', { exact: true }).click()
  await expect(page.getByText('Placar: 0 vitórias, 0 empates, 1 derrota.')).toBeVisible()
})

for (const persisted of [false, true]) {
  test(`${persisted ? 'não sugere' : 'sugere'} a tela inicial quando o navegador ${persisted ? 'protege' : 'pode apagar'} as partidas`, async ({ page }) => {
    await page.addInitScript((value) => {
      for (const name of ['persisted', 'persist'])
        Object.defineProperty(StorageManager.prototype, name, { value: async () => value })
    }, persisted)
    await resignQuickly(page, 'Karina')
    await page.goto('/#/historico')
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
    await expect(page.getByText('adicione o site à tela inicial')).toHaveCount(persisted ? 0 : 1)
  })
}
