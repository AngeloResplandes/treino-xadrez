import { TIERS, type Bot } from '../bots/catalog'

export function Avatar({ bot }: { bot: Bot }) {
  return (
    <span className="avatar" style={{ background: TIERS[bot.tier].color }} aria-hidden="true">
      {bot.name[0]}
    </span>
  )
}
