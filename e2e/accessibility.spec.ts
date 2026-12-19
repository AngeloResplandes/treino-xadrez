import { expect, test, type Page } from '@playwright/test'
import { lowContrast } from './contrast'
import { moves, start, tapMove } from './helpers'

const announcement = (page: Page) => page.locator('.board > p[aria-live]')

test('move as peças pelo teclado e diz o que há em cada casa', async ({ page }) => {
  await start(page)
  const board = page.getByRole('application', { name: 'Tabuleiro' })
  await board.focus()
  await page.keyboard.press('Enter')
  await expect(announcement(page)).toHaveText('e2, peão branco, escolhida')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(announcement(page)).toHaveText('e4, vazia, lance possível')
  await page.keyboard.press('Enter')
  await expect(moves(page).first()).toHaveText('e4')
  await expect(moves(page)).toHaveCount(2)
})

test('Esc desfaz a escolha da peça', async ({ page }) => {
  await start(page)
  await page.getByRole('application', { name: 'Tabuleiro' }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(announcement(page)).toHaveText('e2, peão branco')
})

test('anuncia os lances com nomes de peças', async ({ page }) => {
  await start(page)
  await tapMove(page, 'g1', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await expect(page.getByRole('complementary').locator('[aria-live]').first()).toHaveText(/^Karina jogou (peão|cavalo|bispo|torre|dama|rei|roque)/)
})

test('textos e botões legíveis e fáceis de tocar em todas as telas', async ({ page }) => {
  test.setTimeout(60_000)
  const check = async () => {
    expect(await lowContrast(page)).toEqual([])
    for (const target of await page.locator('button:visible, .button:visible, select:visible, nav a:visible').all()) {
      const box = await target.boundingBox()
      expect(Math.min(box?.width ?? 0, box?.height ?? 0), await target.innerText()).toBeGreaterThanOrEqual(44)
    }
  }

  await page.goto('/')
  await check()
  await start(page)
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
  await check()
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(page.locator('.graph')).toBeVisible()
  await check()
  await page.goto('/#/historico')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await check()
  await page.goto('/#/sobre')
  await check()
})
