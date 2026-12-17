import type { ReactNode } from 'react'
import { TIERS, type Bot, type BotLook } from '../bots/catalog'

/** Cabelo desenhado atrás do rosto. */
const BACK: Partial<Record<BotLook['style'], ReactNode>> = {
  long: <path d="M15 28a17 17 0 0 1 34 0v22H15z" />,
  bob: <path d="M15 28a17 17 0 0 1 34 0v11H15z" />,
  bun: <circle cx="32" cy="8" r="7" />,
  curly: (
    <>
      {[[17, 26], [19, 17], [26, 11], [35, 10], [43, 15], [47, 24]].map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r="7" />
      ))}
    </>
  ),
}

/** Cabelo desenhado sobre a testa. */
const FRONT: Partial<Record<BotLook['style'], ReactNode>> = {
  short: <path d="M17 27c-1-12 6-17 15-17s16 5 15 17c-3-6-7-8-15-8s-12 2-15 8z" />,
  long: <path d="M17 28c0-11 6-17 15-17s15 6 15 17c-4-7-9-9-17-10-4 4-8 6-13 10z" />,
  bob: <path d="M17 27c0-10 6-16 15-16s15 6 15 16c-8-5-22-5-30 0z" />,
  bun: <path d="M17 27c0-10 6-15 15-15s15 5 15 15c-5-7-25-7-30 0z" />,
  curly: <path d="M18 23c3-8 25-8 28 0-8-4-20-4-28 0z" />,
}

const EXTRAS: Record<NonNullable<BotLook['extra']>, (look: BotLook) => ReactNode> = {
  glasses: () => (
    <g fill="none" stroke="#222" strokeWidth="1.6">
      <circle cx="26" cy="30" r="4.5" />
      <circle cx="38" cy="30" r="4.5" />
      <path d="M30.5 30h3" />
    </g>
  ),
  beard: ({ hair }) => <path fill={hair} d="M18 32c0 10 6 15 14 15s14-5 14-15c-2 4-4 5-7 5H25c-3 0-5-1-7-5zm9 7h10c-1 3-9 3-10 0z" />,
  cap: () => <path fill="#2F6FB3" d="M16 23c0-10 7-14 16-14s16 4 16 14h7v3H16z" />,
  earrings: () => (
    <g fill="#F4C542">
      <circle cx="17" cy="38" r="2" />
      <circle cx="47" cy="38" r="2" />
    </g>
  ),
}

export function Avatar({ bot }: { bot: Bot }) {
  const { look } = bot
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" fill={TIERS[bot.tier].color} />
      {look.style === 'robot' ? <Robot look={look} /> : <Person look={look} />}
    </svg>
  )
}

function Person({ look }: { look: BotLook }) {
  return (
    <>
      <g fill={look.hair}>{BACK[look.style]}</g>
      <path fill="#262421" d="M10 64c0-11 9-16 22-16s22 5 22 16z" />
      <path fill={look.skin} d="M26 40h12v9a6 6 0 0 1-12 0z" />
      <ellipse cx="32" cy="30" rx="15" ry="16" fill={look.skin} />
      <g fill="#222">
        <circle cx="26" cy="30" r="1.8" />
        <circle cx="38" cy="30" r="1.8" />
      </g>
      <path d="M27 38q5 4 10 0" fill="none" stroke="#222" strokeWidth="1.6" strokeLinecap="round" />
      <g fill={look.hair}>{FRONT[look.style]}</g>
      {look.extra && EXTRAS[look.extra](look)}
    </>
  )
}

function Robot({ look }: { look: BotLook }) {
  return (
    <>
      <path fill={look.hair} d="M12 64V54h40v10zM30 6h4v10h-4z" />
      <circle cx="32" cy="6" r="4" fill="#FF5A4F" />
      <rect x="13" y="15" width="38" height="34" rx="7" fill={look.skin} />
      <rect x="18" y="23" width="28" height="11" rx="5" fill="#1B2A38" />
      <g fill="#6FE3FF">
        <circle cx="26" cy="28.5" r="3" />
        <circle cx="38" cy="28.5" r="3" />
      </g>
      <path d="M23 41h18" stroke={look.hair} strokeWidth="3" strokeDasharray="3 2" />
    </>
  )
}
