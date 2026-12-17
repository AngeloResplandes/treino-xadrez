import * as ort from 'onnxruntime-web/wasm'

export type Prediction = { moveLogits: Float32Array; valueLogits: Float32Array }

export type Predict = (tokens: Float32Array, rating: number) => Promise<Prediction>

/** Roda no worker do site e nos testes em Node. */
export async function createPredict(runtime: ArrayBuffer, model: Uint8Array): Promise<Predict> {
  // Uma thread dispensa os cabeçalhos especiais que SharedArrayBuffer exigiria da hospedagem.
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = runtime
  const session = await ort.InferenceSession.create(model, {
    executionProviders: ['wasm'],
    // Níveis acima de "basic" falham em modelos fp16.
    graphOptimizationLevel: 'basic',
  })

  return async (tokens, rating) => {
    const ratings = new ort.Tensor('float32', new Float32Array([rating]), [1])
    const output = await session.run({
      tokens: new ort.Tensor('float32', tokens, [1, 64, 12]),
      elo_self: ratings,
      elo_oppo: ratings,
    })
    return {
      moveLogits: output.logits_move.data as Float32Array,
      valueLogits: output.logits_value.data as Float32Array,
    }
  }
}
