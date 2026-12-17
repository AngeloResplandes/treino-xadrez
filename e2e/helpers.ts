import type { Page } from '@playwright/test'

export const ENGINE = '**/engines/stockfish-19-lite-single.js'
export const MODEL = '**/engines/maia3-5m.fp16.onnx'

export const square = (page: Page, name: string) => page.locator(`[data-square="${name}"]`)
export const moves = (page: Page) => page.getByRole('list', { name: 'Lances' }).getByRole('button')
export const evaluation = (page: Page) => page.getByRole('img', { name: 'Avaliação' })
export const arrow = (page: Page) => page.locator('marker[id*="arrowhead"]')

// A biblioteca do tabuleiro também cria um elemento com role=status, fora do painel.
export const result = (page: Page) => page.getByRole('complementary').getByRole('status')

export async function start(page: Page, options: { bot?: string; color?: string; time?: string } = {}) {
  await page.goto('/')
  await page.getByText(options.bot ?? 'Karina', { exact: true }).click()
  await page.getByText(options.color ?? 'Brancas', { exact: true }).click()
  await page.getByText(options.time ?? 'Sem relógio', { exact: true }).click()
  await page.getByRole('button', { name: 'Jogar' }).click()
}

export async function tapMove(page: Page, from: string, to: string) {
  await square(page, from).click()
  await square(page, to).click()
}

/** Troca o motor por um roteiro de respostas, para testar posições específicas. */
export async function scriptEngine(page: Page, replies: string[]) {
  const body = `
    const replies = ${JSON.stringify(replies)}
    onmessage = ({ data }) => {
      if (data === 'uci') postMessage('uciok')
      if (data === 'isready') postMessage('readyok')
      if (data.startsWith('go')) postMessage('bestmove ' + replies.shift())
    }`
  await page.route(ENGINE, (route) => route.fulfill({ contentType: 'text/javascript', body }))
}

/** Conta as notas tocadas desde que a página abriu. */
export async function countNotes(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (...args) {
      document.documentElement.dataset.notes = String(Number(document.documentElement.dataset.notes ?? 0) + 1)
      start.apply(this, args)
    }
  })
  return () => page.evaluate(() => Number(document.documentElement.dataset.notes ?? 0))
}
