import { useEffect, useState } from 'react'

/** Lê dados guardados. Devolve undefined enquanto carrega e null quando não existem ou não podem ser lidos. */
export function useSaved<T>(read: () => Promise<T | undefined>, key: string): T | null | undefined {
  const [saved, setSaved] = useState<{ key: string; value: T | null }>()

  useEffect(() => {
    let active = true
    const finish = (value: T | null) => active && setSaved({ key, value })
    read().then(
      (value) => finish(value ?? null),
      (error) => {
        console.error(error)
        finish(null)
      },
    )
    return () => {
      active = false
    }
  }, [key])

  return saved?.key === key ? saved.value : undefined
}
