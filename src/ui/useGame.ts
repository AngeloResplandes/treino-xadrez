import { useEffect, useState } from 'react'
import { chooseMove, replyDelayMs } from '../bots/chooseMove'
import { engines } from '../engines'
import { opposite, remaining, type Color } from '../game/clock'
import {
  checkFlag,
  currentFen,
  newGame,
  pauseGame,
  playMove,
  resign,
  resumeGame,
  turn,
  undo,
  undoPly,
  withAssist,
  type Assist,
  type GameSetup,
  type GameState,
} from '../game/game'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function botMove(game: GameState, signal: AbortSignal): Promise<string> {
  const bot = opposite(game.playerColor)
  const remainingMs = game.clock && remaining(game.clock, bot, Date.now())
  const request = {
    botId: game.botId,
    fen: currentFen(game),
    moves: game.moves.map((move) => move.uci),
    remainingMs,
    stockfishFallback: game.stockfishFallback,
    signal,
  }
  const [reply] = await Promise.all([chooseMove(request, engines), wait(replyDelayMs(remainingMs))])
  return reply.move
}

export function useGame(setup: GameSetup) {
  const [game, setGame] = useState(() => newGame(setup))
  const [engineFailed, setEngineFailed] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const isOver = game.result !== null
  const botToMove = !isOver && turn(game) !== game.playerColor
  const clockRunning = game.clock?.running != null

  useEffect(() => {
    if (!botToMove || engineFailed) return
    const abort = new AbortController()
    botMove(game, abort.signal).then(
      (uci) => {
        if (abort.signal.aborted) return
        const playedAt = Date.now()
        setGame((current) => playMove(current, uci, playedAt))
      },
      (error) => {
        if (abort.signal.aborted) return
        console.error(error)
        const failedAt = Date.now()
        setGame((current) => pauseGame(current, failedAt))
        setEngineFailed(true)
      },
    )
    return () => abort.abort()
    // O pedido depende só da posição. Mudanças no relógio não devem reiniciar a busca.
  }, [botToMove, engineFailed, game.moves.length])

  useEffect(() => {
    if (!clockRunning) return
    const tick = () => {
      const current = Date.now()
      setNow(current)
      setGame((state) => checkFlag(state, current))
    }
    tick()
    const timer = setInterval(tick, 100)
    return () => clearInterval(timer)
  }, [clockRunning, game.moves.length])

  return {
    game,
    engineFailed,
    botThinking: botToMove && !engineFailed,
    timeLeft: (color: Color) => game.clock && remaining(game.clock, color, Math.max(now, game.clock.since)),
    move(uci: string) {
      if (isOver || botToMove) return
      const playedAt = Date.now()
      setGame((current) => playMove(current, uci, playedAt))
    },
    resign() {
      const resignedAt = Date.now()
      setGame((current) => resign(current, resignedAt))
    },
    canUndo: undoPly(game) !== null,
    undo() {
      const undoneAt = Date.now()
      setGame((current) => undo(current, undoneAt))
      setEngineFailed(false)
    },
    addAssist(assist: Assist) {
      setGame((current) => withAssist(current, assist))
    },
    retryEngine() {
      const resumedAt = Date.now()
      setGame((current) => resumeGame(current, resumedAt))
      setEngineFailed(false)
    },
  }
}
