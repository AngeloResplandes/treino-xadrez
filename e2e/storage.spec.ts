import { expect, test, type Page } from '@playwright/test'
import { countNotes, moves, result, start, tapMove } from './helpers'

/** Relógio do jogador, em segundos. */
async function secondsLeft(page: Page): Promise<number> {
  const [minutes, seconds] = (await page.locator('.clock').last().innerText()).split(':').map(Number)
  return minutes * 60 + seconds
}

test('continua a partida depois de recarregar a página', async ({ page }) => {
  const notes = await countNotes(page)
  await start(page, { time: '5 min' })
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await page.reload()
  await expect(moves(page)).toHaveCount(2)
  expect(await notes()).toBe(0) // reabrir não repete o som do último lance
  await tapMove(page, 'h2', 'h3')
  await expect(moves(page)).toHaveCount(4)
})

test('o relógio para enquanto a partida está fechada', async ({ page }) => {
  await start(page, { time: '5 min' })
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  const before = await secondsLeft(page)
  await page.goto('/#/')
  await page.waitForTimeout(6_000)
  await page.getByRole('link', { name: 'Continuar partida' }).click()
  await expect(moves(page)).toHaveCount(2)
  expect(before - (await secondsLeft(page))).toBeLessThan(5)
})

test('sem lances, não há partida para continuar', async ({ page }) => {
  await start(page)
  await page.goto('/#/')
  await expect(page.getByRole('button', { name: 'Jogar' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continuar partida' })).toHaveCount(0)
})

test('avisa quando o navegador não deixa guardar, e a partida segue', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('bloqueado', 'SecurityError')
    }
  })
  await start(page)
  await tapMove(page, 'a2', 'a3')
  await expect(page.getByText('O navegador não deixou guardar esta partida')).toBeVisible()
  await expect(moves(page)).toHaveCount(2)
})

test('guarda o resultado mesmo quando a página recarrega na hora', async ({ page }) => {
  await start(page)
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await page.reload()
  await expect(result(page)).toContainText('Você perdeu por desistência')
})
