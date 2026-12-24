import { gardenHint } from '../game/gardenHint'
import { distance, headingForward } from '../game/math'
import type { GameState, Vec3 } from '../game/types'

type HudProps = {
  state: GameState
}

function flightHint({ bee, level, score }: GameState) {
  const active = level.flowers.find((flower) => flower.deliveryProgress > 0)
  if (active) return `Delivering to ${active.species} ${Math.round(active.deliveryProgress * 100)}%`
  if (level.flowers.every((flower) => flower.completed)) return 'All flowers pollinated!'
  const nearby = level.flowers.find((flower) => distance(bee.position, flower.position) <= flower.radius)
  if (nearby?.completed) return `${nearby.species} pollinated!`
  if (nearby && nearby.deliveredPollen > 0)
    return `${nearby.species} · ${nearby.deliveredPollen}/${nearby.requiredPollen} pollen`
  if (level.flight && (score > 0 || bee.carriedPollen || bee.clearedBoard)) return gardenHint({ bee, level })
  if (score > 0) return null
  if (!bee.carriedPollen)
    return bee.assistedHover ? 'Left stick up or W to fly' : 'Fly through the gold pollen, then let go'

  const poppy = level.flowers.find((flower) => flower.id === 'flower-poppy')
  if (!poppy) return 'Hover by a flower'
  const offset = poppy.position.y - bee.position.y
  const forward = headingForward(bee.heading)
  const ahead = (poppy.position.x - bee.position.x) * forward.x + (poppy.position.z - bee.position.z) * forward.z
  if (Math.abs(offset) > poppy.radius) return offset > 0 ? 'Rise to the poppy' : 'Descend to the poppy'
  if (ahead < 0) return 'Poppy behind you · Pull back or press S'
  return 'Hover inside the gold ring'
}

export function Hud({ state }: HudProps) {
  const { bounds, flowers, pollen } = state.level
  const hint = flightHint(state)
  function mapPosition({ x, z }: Vec3) {
    if (state.level.flight) {
      // Center the radar on the worker. A logarithmic scale keeps nearby
      // flowers legible even when the rest of the yard is metres away.
      const dx = x - state.bee.position.x,
        dz = z - state.bee.position.z
      const r = Math.hypot(dx, dz)
      const k = r ? Math.min(44, 9 * Math.log1p(40 * r)) / r : 0
      return { left: 50 + dx * k + '%', top: 50 + dz * k + '%' }
    }
    return {
      left: `${5 + (90 * (x - bounds.min.x)) / (bounds.max.x - bounds.min.x)}%`,
      top: `${5 + (90 * (z - bounds.min.z)) / (bounds.max.z - bounds.min.z)}%`,
    }
  }

  return (
    <section className="hud" aria-label="Game HUD">
      <div className="hud-chip hud-pollen">
        Pollen {state.bee.carriedPollen}/{state.bee.capacity}
      </div>
      <div className="hud-chip hud-score">Score {state.score}</div>
      <div className="pollen-sense" aria-label="Pollen sense heat map">
        {flowers
          .filter((flower) => !flower.completed)
          .map((flower) => (
            <span
              key={flower.id}
              role="img"
              aria-label={`${flower.species} signal`}
              className={`sense-dot sense-tier-${flower.tier}`}
              style={mapPosition(flower.position)}
              title={flower.species}
            />
          ))}
        {pollen
          .filter((item) => !item.collected)
          .map((item) => (
            <span
              key={item.id}
              role="img"
              aria-label="Pollen"
              className="sense-dot sense-pollen"
              style={mapPosition(item.position)}
            />
          ))}
        <span
          role="img"
          aria-label="Your bee"
          className="sense-bee"
          style={{
            ...mapPosition(state.bee.position),
            transform: `translate(-50%, -50%) rotate(${state.bee.heading}rad)`,
          }}
        />
      </div>
      {hint && <div className="delivery-prompt">{hint}</div>}
    </section>
  )
}
