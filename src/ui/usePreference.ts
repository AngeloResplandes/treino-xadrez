import { useState } from 'react'

const key = (name: string) => `treino-xadrez:${name}`

/** Opção escolhida entre valores fixos, guardada neste navegador. Funciona sem guardar quando ele bloqueia. */
export function useChoice<T extends string>(name: string, options: readonly T[], initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState(() => options.find((option) => option === read(name)) ?? initial)
  const choose = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(key(name), next)
    } catch {
      // Navegação privada ou armazenamento cheio: vale só até fechar a página.
    }
  }
  return [value, choose]
}

/** Opção ligada ou desligada. */
export function usePreference(name: string, initial: boolean): [boolean, () => void] {
  const [value, choose] = useChoice(name, ['true', 'false'], initial ? 'true' : 'false')
  return [value === 'true', () => choose(value === 'true' ? 'false' : 'true')]
}

function read(name: string): string | null {
  try {
    return localStorage.getItem(key(name))
  } catch {
    return null
  }
}
