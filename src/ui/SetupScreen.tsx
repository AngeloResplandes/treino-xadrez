import { useState } from 'react'
import { botById, BOTS, ratingLabel, TIERS, type BotTier } from '../bots/catalog'
import { TIME_CONTROLS, turn, type GameSetup, type TimeControlId } from '../game/game'
import type { SavedGame } from '../game/savedGame'
import { scoreAgainst, type Tally } from '../game/score'
import { listGames } from '../storage/db'
import { Avatar } from './Avatar'
import { paths } from './route'
import { useChoice } from './usePreference'
import { useSaved } from './useSaved'

type ColorChoice = 'w' | 'b' | 'random'

const COLORS: { id: ColorChoice; label: string }[] = [
  { id: 'w', label: 'Brancas' },
  { id: 'random', label: 'Sorteio' },
  { id: 'b', label: 'Pretas' },
]

const TIMES = Object.entries(TIME_CONTROLS).map(([id, control]) => ({
  id: id as TimeControlId,
  label: control?.label ?? 'Sem relógio',
}))

export function SetupScreen({ onStart }: { onStart: (setup: GameSetup) => void }) {
  const [botId, setBotId] = useState('ana')
  const [color, setColor] = useChoice('cor', COLORS.map(({ id }) => id), 'w')
  const [timeControl, setTimeControl] = useChoice('tempo', TIMES.map(({ id }) => id), 'none')
  const selected = botById(botId)
  const games = useSaved(listGames, 'games')
  const unfinished = games?.find((game) => !game.result)

  const start = () => {
    const playerColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color
    onStart({ botId, playerColor, timeControl })
  }

  return (
    <main className="setup">
      {unfinished && <ContinueGame game={unfinished} />}
      <h1>Jogue contra um bot</h1>
      <section className="selected panel" aria-live="polite">
        <Avatar bot={selected} />
        <div>
          <h2>
            {selected.name} <small>{ratingLabel(selected)}</small>
          </h2>
          <p>{selected.tagline}</p>
          <p className="score">{scoreLabel(scoreAgainst(games ?? [], botId))}</p>
        </div>
      </section>
      <div className="tiers">
        {(Object.keys(TIERS) as BotTier[]).map((tier) => (
          <fieldset key={tier} className="panel">
            <legend>
              {/* A cor da faixa fica na marca. No texto, várias cores ficariam abaixo do contraste mínimo. */}
              <span className="tier-mark" style={{ background: TIERS[tier].color }} aria-hidden="true" />
              {TIERS[tier].label} <small>{TIERS[tier].range}</small>
            </legend>
            <div className="bots">
              {BOTS.filter((bot) => bot.tier === tier).map((bot) => (
                <label key={bot.id} className="bot">
                  <input type="radio" name="bot" checked={bot.id === botId} onChange={() => setBotId(bot.id)} />
                  <Avatar bot={bot} />
                  <strong>{bot.name}</strong>
                  <small>{bot.rating ?? 'Máx.'}</small>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <div className="choices">
        <Choice legend="Suas peças" name="color" options={COLORS} value={color} onChange={setColor} />
        <Choice legend="Tempo" name="time" options={TIMES} value={timeControl} onChange={setTimeControl} />
      </div>
      <p className="hint">Os ratings são aproximados e usam a escala de blitz do chess.com.</p>
      <div className="start">
        <button className="primary" onClick={start}>
          Jogar
        </button>
      </div>
    </main>
  )
}

const tally = ({ wins, draws, losses }: Tally) =>
  `${wins} ${wins === 1 ? 'vitória' : 'vitórias'}, ${draws} ${draws === 1 ? 'empate' : 'empates'}, ${losses} ${losses === 1 ? 'derrota' : 'derrotas'}`

function scoreLabel({ clean, assisted }: { clean: Tally; assisted: Tally }): string {
  const played = ({ wins, draws, losses }: Tally) => wins + draws + losses > 0
  if (!played(clean) && !played(assisted)) return 'Vocês ainda não jogaram.'
  return [played(clean) && `Placar: ${tally(clean)}.`, played(assisted) && `Com ajuda: ${tally(assisted)}.`]
    .filter(Boolean)
    .join(' ')
}

function ContinueGame({ game }: { game: SavedGame }) {
  const bot = botById(game.botId)
  const yourTurn = turn(game) === game.playerColor
  return (
    <a className="continue" href={paths.game(game.id)}>
      <Avatar bot={bot} />
      <span>
        <strong>Continuar partida</strong>
        <small>
          contra {bot.name}, {yourTurn ? 'sua vez' : `vez de ${bot.name}`}
        </small>
      </span>
    </a>
  )
}

type ChoiceProps<T extends string> = {
  legend: string
  name: string
  options: { id: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ legend, name, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="panel">
      <legend>{legend}</legend>
      <div className="options">
        {options.map((option) => (
          <label key={option.id} className="option">
            <input type="radio" name={name} checked={option.id === value} onChange={() => onChange(option.id)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
