import { useState } from 'react'

const key = (name: string) => `treino-xadrez:${name}`

/** Opção ligada ou desligada, guardada neste navegador. Funciona sem guardar quando o navegador bloqueia. */
export function usePreference(name: string, initial: boolean): [boolean, () => void] {
  const [value, setValue] = useState(() => read(name) ?? initial)
  const toggle = () => {
    setValue(!value)
    try {
      localStorage.setItem(key(name), String(!value))
    } catch {
      // Navegação privada ou armazenamento cheio: vale só até fechar a página.
    }
  }
  return [value, toggle]
}

function read(name: string): boolean | null {
  try {
    const stored = localStorage.getItem(key(name))
    return stored === null ? null : stored === 'true'
  } catch {
    return null
  }
}
