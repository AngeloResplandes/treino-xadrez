import { expect, test } from '@playwright/test'
import { square, start } from './helpers'

test('sai da partida pelo menu e pela seta de voltar do celular', async ({ page }) => {
  await start(page)
  await expect(square(page, 'e2')).toBeVisible()
  const back = page.getByRole('link', { name: 'Voltar ao início' })
  const menu = page.getByRole('navigation', { name: 'Menu' })
  if (await back.isVisible()) await back.click()
  else await menu.getByRole('link', { name: 'Jogar' }).click()
  await expect(page.getByRole('heading', { name: 'Jogue contra um bot' })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Jogar' })).toHaveAttribute('aria-current', 'page')
})

test('avisa quando o endereço é de uma partida que não existe', async ({ page }) => {
  await page.goto('/#/partida/naoexiste')
  await expect(page.getByRole('heading', { name: 'Não encontramos esta partida' })).toBeVisible()
  await page.getByRole('link', { name: 'Escolher um bot' }).click()
  await expect(page.getByRole('button', { name: 'Jogar' })).toBeVisible()
})

test('a tela Sobre explica o rating e traz as licenças', async ({ page, request }) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Menu' }).getByRole('link', { name: 'Sobre' }).click()
  await expect(page.getByRole('heading', { name: 'Sobre', level: 1 })).toBeVisible()
  await expect(page.getByText('não tem ligação com o Chess.com')).toBeVisible()
  await expect(page.getByText('software livre, sob a licença AGPL-3.0')).toBeVisible()
  const license = page.getByRole('link', { name: 'Licença do Stockfish' })
  expect((await request.get((await license.getAttribute('href')) ?? '')).ok()).toBe(true)
})
