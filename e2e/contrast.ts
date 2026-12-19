import type { Page } from '@playwright/test'

/**
 * Textos visíveis com contraste abaixo do mínimo AA: 4,5:1, ou 3:1 para texto grande.
 * O fundo é o que está de fato atrás do centro do texto, somando camadas transparentes.
 */
export function lowContrast(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Rgba = [number, number, number, number]
    const parse = (color: string): Rgba => {
      const [r = 0, g = 0, b = 0, a = 1] = color.match(/[\d.]+/g)?.map(Number) ?? []
      return [r, g, b, a]
    }
    const over = (top: Rgba, bottom: number[]) => bottom.map((value, index) => top[index] * top[3] + value * (1 - top[3]))
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map((value) => {
        const channel = value / 255
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    /** Camadas do próprio texto para baixo. O que estiver por cima esconde o texto e não conta. */
    const backgroundAt = (target: Element, x: number, y: number) => {
      const stack = document.elementsFromPoint(x, y)
      const ancestors: Element[] = []
      for (let element: Element | null = target; element; element = element.parentElement) ancestors.push(element)
      const below = stack.includes(target) ? stack.slice(stack.indexOf(target)) : ancestors
      const layers: Rgba[] = []
      for (const element of below) {
        const color = parse(getComputedStyle(element).backgroundColor)
        if (color[3] > 0) layers.push(color)
        if (color[3] === 1) break
      }
      return layers.reverse().reduce<number[]>((below, layer) => over(layer, below), [255, 255, 255])
    }

    const problems = new Set<string>()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement
      const text = node.textContent?.trim()
      if (!element || !text || element.closest('.visually-hidden, [aria-hidden="true"]')) continue
      const style = getComputedStyle(element)
      const box = element.getBoundingClientRect()
      const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
      if (box.width === 0 || style.visibility === 'hidden' || y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue
      const background = backgroundAt(element, x, y)
      const [light, dark] = [luminance(over(parse(style.color), background)), luminance(background)].sort((a, b) => b - a)
      const ratio = (light + 0.05) / (dark + 0.05)
      const size = parseFloat(style.fontSize)
      const large = size >= 24 || (Number(style.fontWeight) >= 700 && size >= 18.66)
      if (ratio < (large ? 3 : 4.5)) problems.add(`"${text.slice(0, 30)}": ${ratio.toFixed(2)}:1`)
    }
    return [...problems]
  })
}
