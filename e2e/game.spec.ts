import { expect, test, type Page } from '@playwright/test'

const ENGINE = '**/engines/stockfish-19-lite-single.js'
const MODEL = '**/engines/maia3-5m.fp16.onnx'

const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
const evaluation = (page: Page) => page.getByRole('img', { name: 'Avaliação' })
const arrow = (page: Page) => page.locator('marker[id*="arrowhead"]')

// A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
const result = (page: Page) => page.getByRole('complementary').getByRole('status')

async function start(page: Page, options: { bot?: string; color?: string; time?: string } = {}) {
  await page.goto('/')
  await page.getByText(options.bot ?? 'Karina', { exact: true }).click()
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
  await page.getByRole('button', { name: 'Avaliação' }).click()
  await expect(evaluation(page)).toBeInViewport({ ratio: 1 })
  await expect(square(page, 'a8')).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: 'Desistir' })).toBeInViewport({ ratio: 1 })
  const overflow = await page.evaluate(() => {
    const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement
    return { x: scrollWidth - clientWidth, y: scrollHeight - clientHeight }
  })
  expect(overflow).toEqual({ x: 0, y: 0 })
})

test('bot de Maia-3 carrega e responde', async ({ page }) => {
  await start(page, { bot: 'Nina' })
  await expect(page.getByRole('heading', { name: 'Preparando Nina' })).toBeVisible()
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'h2', 'h3')
  await expect(moves(page)).toHaveCount(4)
})

test('quando o Maia-3 não baixa, oferece nova tentativa', async ({ page }) => {
  await page.route(MODEL, (route) => route.abort())
  await start(page, { bot: 'Hugo' })
  await expect(page.getByRole('alert')).toContainText('Hugo não conseguiu chegar')
  await page.unroute(MODEL)
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
})

test('quando o Maia-3 não baixa, oferece o Stockfish com aviso', async ({ page }) => {
  await page.route(MODEL, (route) => route.abort())
  await start(page, { bot: 'Nina' })
  await expect(page.getByRole('alert')).toContainText('mais forte que o rating indicado: cerca de 1320')
  await page.getByRole('button', { name: 'Jogar com Stockfish' }).click()
  await expect(page.getByText('250 · Stockfish')).toBeVisible()
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
})

test('a escolha mostra os 20 bots e o botão Jogar sem rolagem lateral', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('input[name=bot]')).toHaveCount(20)
  await page.getByText('Olga', { exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Olga 2700' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Jogar' })).toBeInViewport({ ratio: 1 })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBe(0)
})

test('o diagnóstico mede o Maia-3', async ({ page }) => {
  await page.goto('/#diagnostico')
  await page.getByRole('button', { name: 'Medir' }).click()
  await expect(page.getByRole('status')).toContainText('Lance mediano', { timeout: 30_000 })
})

test('a dica mostra a peça e depois o lance, e some ao jogar', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Dica' }).click()
  await page.getByRole('button', { name: 'Ver lance' }).click()
  await expect(arrow(page)).toHaveCount(1)
  await tapMove(page, 'a2', 'a3')
  await expect(arrow(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Dica' })).toBeVisible()
})

test('a dica que falha não interrompe a partida', async ({ page }) => {
  await page.route(ENGINE, (route) => route.abort())
  await start(page)
  await page.getByRole('button', { name: 'Dica' }).click()
  await expect(page.getByRole('alert')).toContainText('Não foi possível calcular a dica')
  await tapMove(page, 'e2', 'e4')
  await expect(moves(page)).toHaveCount(2)
})

test('desfaz com o bot pensando e depois da resposta', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled()
  await tapMove(page, 'a2', 'a3')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(moves(page)).toHaveCount(0)
  await page.waitForTimeout(3_000) // a resposta cancelada não pode aparecer
  await expect(moves(page)).toHaveCount(0)
  await tapMove(page, 'b2', 'b3')
  await expect(moves(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(moves(page)).toHaveCount(0)
})

test('desfazer reabre a partida perdida e marca a ajuda', async ({ page }) => {
  await scriptEngine(page, ['e7e5', 'd8h4'])
  await start(page)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(result(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(result(page)).toContainText('por desistência, com ajuda')
  await expect(page.getByRole('button', { name: 'Desfazer' })).toBeDisabled()
})

test('a barra começa desligada, acompanha os lances e fica guardada', async ({ page }) => {
  await start(page)
  await expect(evaluation(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Avaliação' }).click()
  await expect(evaluation(page)).toHaveAccessibleName(/\d,\d$/)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(evaluation(page)).toHaveAccessibleName(/-(M?\d|\d,\d)|0–1/)
  await page.reload()
  await start(page)
  await expect(evaluation(page)).toBeVisible()
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(result(page)).toContainText('com ajuda')
})

test('a barra mostra o resultado do mate', async ({ page }) => {
  await scriptEngine(page, ['e7e5', 'd8h4'])
  await start(page)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
  await page.getByRole('button', { name: 'Avaliação' }).click()
  await expect(evaluation(page)).toHaveAccessibleName('Avaliação: 0–1')
  await expect(result(page)).not.toContainText('com ajuda') // ligada só depois do fim
})

test('toca som nos lances dos dois lados e fica guardado desligado', async ({ page }) => {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      document.documentElement.dataset.notes = String(Number(document.documentElement.dataset.notes ?? 0) + 1)
      start.apply(this, args)
    }
  })
  const notes = () => page.evaluate(() => Number(document.documentElement.dataset.notes ?? 0))
  await start(page)
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  await expect.poll(notes).toBe(2)
  await page.getByRole('button', { name: 'Desfazer' }).click()
  expect(await notes()).toBe(2)
  await page.getByRole('button', { name: 'Som' }).click()
  await page.reload()
  await start(page)
  await expect(page.getByRole('button', { name: 'Som' })).toHaveAttribute('aria-pressed', 'false')
  await tapMove(page, 'a2', 'a3')
  await expect(moves(page)).toHaveCount(2)
  expect(await notes()).toBe(0)
})
