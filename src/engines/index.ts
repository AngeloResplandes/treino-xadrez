import { MaiaClient } from './maia/client'
import { StockfishClient } from './stockfish'

/** Um worker de cada motor para o site inteiro. Eles só são criados no primeiro uso. */
export const engines = { stockfish: new StockfishClient(), maia: new MaiaClient() }
