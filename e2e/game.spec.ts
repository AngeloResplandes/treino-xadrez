import { expect, test, type Page } from '@playwright/test'

const ENGINE = '**/engines/stockfish-19-lite-single.js'

const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')

// A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
const result = (page: Page) => page.getByRole('complementary').getByRole('status')

async function start(page: Page, options: { color?: string; time?: string } = {}) {
  await page.goto('/')
  await page.getByText('Karina').click()
  await page.getByText(options.color ?? 'Brancas', { exact: true }).click()
  await page.getByText(options.time ?? 'Sem relógio', { exact: true }).click()
  await page.getByRole('button', { name: 'Jogar' }).click()
}

async function tapMove(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Troca o motor por um roteiro de respostas, para testar posições específicas. */
async function scriptEngine(page: Page, replies: string[]) {
  const body = `
    const replies = ${JSON.stringify(replies)}
    onmessage = ({ data }) => {
      if (data === 'uci') postMessage('uciok')
      if (data === 'isready') postMessage('readyok')
      if (data.startsWith('go')) postMessage('bestmove ' + replies.shift())
    }`
  await page.route(ENGINE, (route) => route.fulfill({ contentType: 'text/javascript', body }))
}

test('joga tocando nas casas e o Stockfish responde', async ({ page }) => {
  await start(page)
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'd2', 'd3')
  await expect(moves(page)).toHaveCount(4)
})

test('joga arrastando a peça', async ({ page }) => {
  await start(page)
  const from = (await square(page, 'd2').boundingBox())!
  const to = (await square(page, 'd4').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 })
  await page.mouse.up()
  await expect(moves(page).first()).toHaveText('d4')
})

test('de pretas, o bot começa e o tabuleiro vira', async ({ page }) => {
  await start(page, { color: 'Pretas' })
  await expect(moves(page)).toHaveCount(1)
  const king = await square(page, 'e8').boundingBox()
  const rival = await square(page, 'e1').boundingBox()
  expect(king!.y).toBeGreaterThan(rival!.y)
})

test('escolhe a peça na promoção', async ({ page }) => {
  await scriptEngine(page, ['g7g5', 'h7h6', 'a7a6', 'a6a5', 'a5a4'])
  await start(page)
  for (const [from, to] of [['h2', 'h4'], ['h4', 'g5'], ['g5', 'h6'], ['h6', 'h7']]) {
    const played = await moves(page).count()
    await tapMove(page, from, to)
    await expect(moves(page)).toHaveCount(played + 2)
  }
  await tapMove(page, 'h7', 'g8')
  await page.getByRole('button', { name: 'Cavalo' }).click()
  await expect(moves(page).nth(8)).toHaveText('hxg8=N')
})

test('mostra o resultado no xeque-mate', async ({ page }) => {
  await scriptEngine(page, ['e7e5', 'd8h4'])
  await start(page)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
})

test('desiste e pede revanche', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(result(page)).toContainText('Você perdeu por desistência')
  await page.getByRole('button', { name: 'Revanche' }).click()
  await expect(result(page)).toHaveCount(0)
})

test('pausa quando o motor falha e continua ao tentar de novo', async ({ page }) => {
  await page.route(ENGINE, (route) => route.abort())
  await start(page, { time: '5 min' })
  await tapMove(page, 'a2', 'a3') // fora do repertório, para exigir o motor
  await expect(page.getByRole('alert')).toContainText('O relógio está pausado')
  await page.unroute(ENGINE)
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(moves(page)).toHaveCount(2)
})

test('tabuleiro e ações cabem na tela sem rolar', async ({ page }) => {
  await start(page, { time: '5 min' })
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
  await expect(square(page, 'a8')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Desistir' })).toBeInViewport({ ratio: 1 })
  const overflow = await page.evaluate(() => {
    const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement
    return { x: scrollWidth - clientWidth, y: scrollHeight - clientHeight }
  })
  expect(overflow).toEqual({ x: 0, y: 0 })
})
