import { REWARDS, TREE_PAUSE_MESSAGE, TREES } from '../../state/catalog'
import { useElysium } from '../../state/store'
import { braveStartsThisWeek, BRAVE_STARTS_PER_STAGE, treeStage, TREE_STAGES } from '../../state/stats'

/**
 * Tapping the tree: how far it has grown, this week's brave starts, and the gentle rule.
 * No streaks: a missed day or week only pauses it. It never wilts or goes back.
 */
export function TreeCard({ onClose }: { onClose: () => void }) {
  const { profile, sessions } = useElysium()
  const name = TREES.find((t) => t.id === profile.tree)?.name ?? 'Your tree'
  const stage = treeStage(sessions)
  const week = braveStartsThisWeek(sessions)
  const toGo = Math.max(0, BRAVE_STARTS_PER_STAGE - week)
  const nextGift = REWARDS.find((r) => r.stage > stage)

  return (
    <section className="card book-card" aria-labelledby="tree-title" role="dialog">
      <h3 id="tree-title">{stage === 0 ? `${name}, still a seed` : name}</h3>
      <p className="small muted">
        {stage === 0 ? 'Planted and waiting in its pot' : `Grown ${stage} of ${TREE_STAGES} stages`}
        {stage < TREE_STAGES && ` · ${week} brave start${week === 1 ? '' : 's'} this week`}
      </p>
      {stage < TREE_STAGES && (
        <p>
          {toGo === 0
            ? 'It grows a little this week. Thank you for showing up for yourself.'
            : `${toGo} more brave start${toGo === 1 ? '' : 's'} this week and it grows a stage.`}
        </p>
      )}
      {nextGift && (
        <p className="small">
          Next gift for your room at stage {nextGift.stage}: {nextGift.name.toLowerCase()}.
        </p>
      )}
      <p className="small">{TREE_PAUSE_MESSAGE}</p>
      <div className="row">
        <button className="btn btn--ghost btn--small" onClick={onClose} autoFocus>
          Close
        </button>
      </div>
    </section>
  )
}
