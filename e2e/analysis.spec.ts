import { expect, test, type Page } from '@playwright/test'
import { arrow, ENGINE, evaluation, moves, result, scriptEngine, start, tapMove } from './helpers'

const graph = (page: Page) => page.getByRole('img', { name: 'Gráfico da chance de vitória' })

/** Mate do louco: o jogador erra feio no segundo lance. Depois, o motor verdadeiro volta para a análise. */
async function loseQuickly(page: Page) {
  await scriptEngine(page, ['e7e5', 'd8h4'])
  await start(page)
  await tapMove(page, 'f2', 'f3')
  await expect(moves(page)).toHaveCount(2)
  await tapMove(page, 'g2', 'g4')
  await expect(result(page)).toContainText('Você perdeu por xeque-mate')
  await page.unroute(ENGINE)
  await page.reload()
}

test('analisa a partida, mostra o erro e guarda o resultado', async ({ page }) => {
  await loseQuickly(page)
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(graph(page)).toBeVisible()
  await expect(page.getByText(/^Seus lances: 1 erro grave/)).toBeVisible()
  await expect(page.getByText('Precisão', { exact: true })).toHaveCount(2)

  await page.getByRole('button', { name: 'g4' }).click()
  await expect(page.getByText('2. g4 Erro grave')).toBeVisible()
  await expect(page.getByText(/^Melhor era 2\. /)).toBeVisible()
  await expect(arrow(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Próximo lance' }).click()
  await expect(evaluation(page)).toHaveAccessibleName('Avaliação: 0–1')
  await expect(arrow(page)).toHaveCount(0)

  // Guardada: abre de novo sem motor.
  await page.route(ENGINE, (route) => route.abort())
  await page.reload()
  await expect(graph(page)).toBeVisible()
})

test('o gráfico leva ao lance tocado', async ({ page }) => {
  await loseQuickly(page)
  await page.getByRole('link', { name: 'Analisar' }).click()
  await graph(page).scrollIntoViewIfNeeded()
  const { width, height } = (await graph(page).boundingBox())!
  await graph(page).click({ position: { x: width * 0.75, y: height / 2 } })
  await expect(moves(page).nth(2)).toHaveAttribute('aria-current', 'step')
})

test('a análise pode ser cancelada e recomeçada', async ({ page }) => {
  await loseQuickly(page)
  await page.route(ENGINE, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `onmessage = ({ data }) => {
        if (data === 'uci') postMessage('uciok')
        if (data === 'isready') postMessage('readyok')
        if (data === 'stop') postMessage('bestmove e2e4')
      }`,
    }),
  )
  await page.reload()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByText('Análise cancelada.')).toBeVisible()
  await page.getByRole('button', { name: 'Analisar' }).click()
  await expect(page.getByRole('progressbar', { name: 'Progresso da análise' })).toBeVisible()
})

test('quando o motor falha, oferece nova tentativa', async ({ page }) => {
  await loseQuickly(page)
  await page.route(ENGINE, (route) => route.abort())
  await page.reload()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(page.getByRole('alert')).toContainText('A análise falhou.')
  await page.unroute(ENGINE)
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(graph(page)).toBeVisible()
})

test('desfazer depois da análise pede uma nova', async ({ page }) => {
  await loseQuickly(page)
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(graph(page)).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await page.getByRole('button', { name: 'Desistir' }).click()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await page.getByRole('link', { name: 'Analisar' }).click()
  await expect(graph(page)).toBeVisible()
  await expect(moves(page)).toHaveCount(2)
  await expect(page.getByText(/^Seus lances: /)).not.toContainText('erro grave')
})
