import { Chess } from 'chess.js'

/** Linhas de abertura. "side" é a cor do bot que segue a linha. */
const LINES = {
  pastor: { side: 'w', san: 'e4 e5 Qh5 Nc6 Bc4' },
  italiana: { side: 'w', san: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' },
  espanhola: { side: 'w', san: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4' },
  escocesa: { side: 'w', san: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4' },
  gambitoDoRei: { side: 'w', san: 'e4 e5 f4 exf4 Nf3' },
  sicilianaAberta: { side: 'w', san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4' },
  londres: { side: 'w', san: 'd4 d5 Bf4 Nf6 e3 e6 Nf3' },
  gambitoDaDama: { side: 'w', san: 'd4 d5 c4 e6 Nc3 Nf6 Bg5' },
  catala: { side: 'w', san: 'd4 Nf6 c4 e6 g3 d5 Bg2' },
  inglesa: { side: 'w', san: 'c4 e5 Nc3 Nf6 g3 d5 cxd5' },
  reti: { side: 'w', san: 'Nf3 d5 g3 Nf6 Bg2 e6 O-O' },

  doisCavalos: { side: 'b', san: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
  berlinesa: { side: 'b', san: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
  petrov: { side: 'b', san: 'e4 e5 Nf3 Nf6 Nxe5 d6' },
  siciliana: { side: 'b', san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6' },
  francesa: { side: 'b', san: 'e4 e6 d4 d5 Nc3 Nf6' },
  caroKann: { side: 'b', san: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5' },
  escandinava: { side: 'b', san: 'e4 d5 exd5 Qxd5 Nc3 Qa5' },
  damaRecusada: { side: 'b', san: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7' },
  eslava: { side: 'b', san: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4' },
  indiaDoRei: { side: 'b', san: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6' },
  nimzoIndia: { side: 'b', san: 'd4 Nf6 c4 e6 Nc3 Bb4' },
  grunfeld: { side: 'b', san: 'd4 Nf6 c4 g6 Nc3 d5' },
} as const satisfies Record<string, { side: 'w' | 'b'; san: string }>

export type OpeningId = keyof typeof LINES

/** Lances da linha em UCI. */
export function lineMoves(id: OpeningId): string[] {
  const chess = new Chess()
  return LINES[id].san.split(' ').map((san) => chess.move(san).lan)
}

/** Próximo lance do repertório, ou null quando a partida já saiu dele. */
export function bookMove(openings: OpeningId[], moves: string[], random = Math.random): string | null {
  const turn = moves.length % 2 === 0 ? 'w' : 'b'
  const replies = openings
    .filter((id) => LINES[id].side === turn)
    .map(lineMoves)
    .filter((line) => line.length > moves.length && moves.every((move, ply) => line[ply] === move))
    .map((line) => line[moves.length])
  return replies[Math.floor(random() * replies.length)] ?? null
}
