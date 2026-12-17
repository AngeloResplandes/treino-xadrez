/** Mensagens entre a página e o worker do Maia-3. */
export type MaiaCommand = { type: 'load' } | { type: 'predict'; tokens: Float32Array; rating: number }

export type MaiaEvent =
  | { type: 'progress'; fraction: number }
  | { type: 'ready' }
  | { type: 'prediction'; moveLogits: Float32Array; valueLogits: Float32Array }
  | { type: 'error'; message: string }
