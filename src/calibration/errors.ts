import { classify } from '../analysis/review'

/** Erros típicos de um jogador: perda média de chance de vitória, em pontos, e fração de erros graves. */
export type ErrorRate = { loss: number; blunders: number }

/** Um lance possível em uma posição e a chance de ele ser jogado. */
export type Choice = { probability: number; loss: number }

/** Média por posição. Cada lance pesa com a chance de ser jogado. */
export function expectedErrors(positions: Choice[][]): ErrorRate {
  let loss = 0
  let blunders = 0
  for (const choices of positions)
    for (const { probability, loss: lost } of choices) {
      loss += probability * lost
      if (classify(lost) === 'blunder') blunders += probability
    }
  return { loss: loss / positions.length, blunders: blunders / positions.length }
}

/** Diferença relativa do bot para as pessoas: 0,1 é 10% a mais. */
export const gap = (bot: ErrorRate, people: ErrorRate): ErrorRate => ({
  loss: bot.loss / people.loss - 1,
  blunders: bot.blunders / people.blunders - 1,
})

/** Meta da especificação: as duas medidas a até 20% das pessoas. */
export const withinTarget = (bot: ErrorRate, people: ErrorRate): boolean =>
  Object.values(gap(bot, people)).every((value) => Math.abs(value) <= 0.2)

/**
 * Tendência dos erros das pessoas conforme o rating, ajustada aos ratings medidos.
 * Com 600 posições por rating, a medida de cada um oscila cerca de 20%, tanto quanto a meta. A tendência usa
 * todos os ratings juntos. Os erros caem de forma exponencial, então o ajuste é uma reta no logaritmo.
 */
export function errorTrend(points: { rating: number; errors: ErrorRate }[]): (rating: number) => ErrorRate {
  const line = (key: keyof ErrorRate) => {
    const xs = points.map(({ rating }) => rating)
    const ys = points.map(({ errors }) => Math.log(errors[key]))
    const [meanX, meanY] = [xs, ys].map((values) => values.reduce((sum, value) => sum + value, 0) / values.length)
    const slope =
      xs.reduce((sum, x, index) => sum + (x - meanX) * (ys[index] - meanY), 0) /
      xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0)
    return (rating: number) => Math.exp(meanY + slope * (rating - meanX))
  }
  const [loss, blunders] = [line('loss'), line('blunders')]
  return (rating) => ({ loss: loss(rating), blunders: blunders(rating) })
}

export type Candidate = { rating: number; temperature: number; errors: ErrorRate }

/**
 * Força de um ajuste do Maia-3, em pontos de Elo, a menos de uma constante.
 * Ajustada aos torneios de dezembro de 2026, com 16 duelos de 200 partidas: 100 pontos de rating interno valem cerca de
 * 52, e baixar a temperatura de 1 para 0,8 vale cerca de 38. A margem de erro é de algumas dezenas de pontos.
 */
export const maiaStrength = ({ rating, temperature }: { rating: number; temperature: number }): number =>
  0.525 * rating + 171 * Math.log(1 / temperature)

/** Ratings internos medidos nos torneios que ajustaram maiaStrength. Fora deles, o modelo seria um palpite. */
export const STRENGTH_RATINGS = { min: 700, max: 2200 }

/** Diferença mínima de força entre vizinhos, para o mais forte vencer com folga. */
export const MIN_STEP = 40

/** nominalStep: diferença entre o rating do bot e o do anterior. */
export type Tuning = { candidates: Candidate[]; target: ErrorRate; nominalStep: number }

/**
 * Escolhe um ajuste por bot, do mais fraco ao mais forte.
 * Entram só os ajustes com rating interno em STRENGTH_RATINGS e, entre eles, os que estão dentro da meta de erros,
 * quando há algum. Entre eles, a escolha aproxima a diferença de força
 * entre vizinhos da diferença entre os ratings, e desempata pelo erro mais parecido com o das pessoas.
 * O rating interno nunca cai, a temperatura nunca sobe, e cada bot fica pelo menos MIN_STEP acima do anterior.
 */
export function chooseInOrder(bots: Tuning[], strength = maiaStrength): Candidate[] {
  const allowed = ({ candidates, target }: Tuning) => {
    const measured = candidates.filter(({ rating }) => rating >= STRENGTH_RATINGS.min && rating <= STRENGTH_RATINGS.max)
    const inside = measured.filter(({ errors }) => withinTarget(errors, target))
    return inside.length > 0 ? inside : measured
  }
  /** De 0 a 0,2 dentro da meta: pesa menos que 100 pontos de diferença fora do indicado, que custam 1. */
  const errorCost = (errors: ErrorRate, target: ErrorRate) => {
    const { loss, blunders } = gap(errors, target)
    return (loss ** 2 + blunders ** 2) / 0.4
  }
  type Path = { total: number; chosen: Candidate[] }
  const fits = (previous: Candidate, next: Candidate) =>
    previous.rating <= next.rating &&
    previous.temperature >= next.temperature &&
    strength(next) - strength(previous) >= MIN_STEP

  let paths: Path[] = allowed(bots[0]).map((candidate) => ({
    total: errorCost(candidate.errors, bots[0].target),
    chosen: [candidate],
  }))
  for (const bot of bots.slice(1))
    paths = allowed(bot).flatMap((candidate) => {
      const through = ({ total, chosen }: Path) =>
        total + ((strength(candidate) - strength(chosen.at(-1)!) - bot.nominalStep) / 100) ** 2
      const before = paths.filter(({ chosen }) => fits(chosen.at(-1)!, candidate))
      if (before.length === 0) return []
      const best = before.reduce((a, b) => (through(b) < through(a) ? b : a))
      return [{ total: through(best) + errorCost(candidate.errors, bot.target), chosen: [...best.chosen, candidate] }]
    })
  if (paths.length === 0) throw new Error('Nenhuma combinação de ajustes mantém a ordem de força.')
  return paths.reduce((a, b) => (b.total < a.total ? b : a)).chosen
}
