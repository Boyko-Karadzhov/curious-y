import { Kingdom, TopicName } from '../../lib/kingdom/game';
import { TOWERS, TOWER_SCALE, TOWER_THRESHOLDS, towerEffect, towerLevel } from '../../../supabase/functions/_shared/towers';
import { buildingArt } from '../../lib/kingdom/buildingArt';
import { towerPath, type LearningShortcut } from '../../lib/kingdom/learningPath';

type TowerSpec = typeof TOWERS[number];

function towerMetrics(state: Kingdom, tower: TowerSpec) {
    const points = state.towers.points[tower.key];
    const level = towerLevel(points);
    const next = TOWER_THRESHOLDS[level];
    const progress = `${Number((points / TOWER_SCALE).toFixed(6))}`;
    const remaining = next ? Number(((next * TOWER_SCALE - points) / TOWER_SCALE).toFixed(6)) : 0;
    const title = `${tower.topic}: ${progress} points; ${next ? `level ${level + 1} at ${next} points — ${towerEffect(tower.key, level + 1)}` : `maximum level — ${towerEffect(tower.key, level)}`}`;
    return {
        points,
        level,
        next,
        progress,
        remaining,
        title
    };
}

function CompactTowerCard({ state, tower, onLearnTopic, learningBlocked, pendingReward }: {
    state: Kingdom;
    tower: TowerSpec;
    onLearnTopic?: (topic: TopicName, shortcut?: LearningShortcut) => void;
    learningBlocked?: string | null;
    pendingReward: boolean;
}) {
    const { points, level, next, title } = towerMetrics(state, tower);
    const shortName = tower.name.replace(' Tower', '').replace('Computation', 'Compute');
    return (
        <article aria-label={tower.name} title={title} className={`min-w-0 rounded-xl border p-2 ${level > 0 ? 'border-amber-300/30 bg-slate-800/80' : 'border-white/10 bg-slate-950/50'}`}>
            <div className="flex items-center gap-1.5">
                <img aria-hidden="true" alt="" src={buildingArt(tower.id)} width="512" height="512" className={`h-7 w-7 shrink-0 object-contain ${level === 0 ? 'opacity-50 grayscale' : ''}`} />
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[11px] font-bold text-white">{shortName}</h3>
                    <p className="text-[10px] font-semibold" style={{ color: level > 0 ? tower.color : '#94a3b8' }}>Lv {level}</p>
                </div>
            </div>
            <progress aria-label={`${tower.name} progress`} value={Math.min(points, (next ?? 15) * TOWER_SCALE)} max={(next ?? 15) * TOWER_SCALE} className="mt-1 h-1.5 w-full" style={{ accentColor: tower.color }} />
            {onLearnTopic && (
                <button
                    type="button"
                    disabled={!!learningBlocked}
                    onClick={() => onLearnTopic(tower.topic, towerPath(state, tower.topic))}
                    aria-label={pendingReward ? `Collect first for ${tower.topic}` : `Learn ${tower.topic}`}
                    title={learningBlocked ?? `Learn ${tower.topic}`}
                    className="mt-1 min-h-7 w-full rounded-lg border border-white/15 bg-white/5 px-1.5 text-[11px] font-bold text-slate-200 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-45"
                >
                    {pendingReward ? 'Collect first' : 'Learn'}
                </button>
            )}
        </article>
    );
}

function FullTowerCard({ state, tower, onLearnTopic, learningBlocked, pendingReward }: {
    state: Kingdom;
    tower: TowerSpec;
    onLearnTopic?: (topic: TopicName, shortcut?: LearningShortcut) => void;
    learningBlocked?: string | null;
    pendingReward: boolean;
}) {
    const { points, level, next, progress, remaining, title } = towerMetrics(state, tower);
    return (
        <article aria-label={tower.name} title={title} className={`flex min-w-0 flex-col justify-between rounded-xl border p-2.5 transition-colors ${level > 0 ? 'border-amber-300/35 bg-slate-800/80 shadow-md' : 'border-white/10 bg-slate-950/50'}`}>
            <div>
                <div className="flex items-center gap-2">
                    <img aria-hidden="true" alt="" src={buildingArt(tower.id)} width="512" height="512" className={`h-11 w-11 shrink-0 object-contain ${level === 0 ? 'opacity-50 grayscale' : ''}`} />
                    <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-extrabold text-white leading-tight">{tower.name}</h3>
                        <p className="text-[11px] font-bold text-slate-300">Level {level} / {tower.cap}</p>
                        <p className="text-[10px] font-semibold truncate" style={{ color: tower.color }}>{tower.topic} · {tower.appearance}</p>
                    </div>
                </div>
                {level > 0 && (
                    <div className="mt-2 rounded-lg border border-emerald-400/20 bg-emerald-500/10 p-2 text-[11px]">
                        <p className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-300">{next ? 'Current bonus' : 'Maximum bonus unlocked'}</p>
                        <p className="mt-0.5 font-medium text-emerald-50 leading-snug">{towerEffect(tower.key, level)}</p>
                    </div>
                )}
                {next && (
                    <div className="mt-2 rounded-lg border border-sky-300/20 bg-sky-400/5 p-2">
                        <p className="text-[9px] font-extrabold uppercase tracking-wider text-sky-300">{level === 0 ? 'Unlock at level 1' : `At level ${level + 1} · total bonus`}</p>
                        <p className="mt-0.5 text-[11px] font-semibold text-white leading-snug">{towerEffect(tower.key, level + 1)}</p>
                        <p className="mt-1 text-[10px] text-slate-400">Earn {remaining} more {remaining === 1 ? 'point' : 'points'} in {tower.topic} to {level === 0 ? 'unlock' : 'upgrade'}.</p>
                    </div>
                )}
            </div>
            <div className="mt-2">
                <p className="text-[10px] font-semibold text-slate-400">{progress} points · {next ? `Next: ${next}` : 'Maximum level'}</p>
                <progress aria-label={`${tower.name} progress`} value={Math.min(points, (next ?? 15) * TOWER_SCALE)} max={(next ?? 15) * TOWER_SCALE} className="mt-1 h-1.5 w-full" style={{ accentColor: tower.color }} />
                {onLearnTopic && (
                    <button
                        type="button"
                        disabled={!!learningBlocked}
                        onClick={() => onLearnTopic(tower.topic, towerPath(state, tower.topic))}
                        aria-label={pendingReward ? `Collect first for ${tower.topic}` : `Learn ${tower.topic}`}
                        title={learningBlocked ?? `Learn ${tower.topic}`}
                        className="mt-2 min-h-8 w-full rounded-lg border border-white/15 bg-white/5 px-2 text-[11px] font-bold text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 disabled:opacity-45"
                    >
                        {pendingReward ? 'Collect first' : `Learn ${tower.topic}`}
                    </button>
                )}
            </div>
        </article>
    );
}

export function KnowledgeTowers({ state, compact = false, onLearnTopic, learningBlocked, pendingReward = false }: {
    state: Kingdom;
    compact?: boolean;
    onLearnTopic?: (topic: TopicName, shortcut?: LearningShortcut) => void;
    learningBlocked?: string | null;
    pendingReward?: boolean;
}) {
    const unlockedCount = TOWERS.filter(t => towerLevel(state.towers.points[t.key]) > 0).length;
    return (
        <section aria-label={compact ? 'Topic strengths' : 'Knowledge Towers'} className="rounded-2xl border border-white/10 bg-slate-900/95 p-3 sm:p-4 text-slate-100">
            <div className="flex items-center justify-between gap-2">
                <h2 className={compact ? 'text-xs font-extrabold uppercase tracking-wider text-slate-300' : 'text-base font-extrabold text-white'}>
                    {compact ? 'Your topic strengths' : 'Eight Knowledge Towers'}
                </h2>
                <span className="rounded-full border border-white/10 bg-slate-950/70 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                    {unlockedCount}/8 active
                </span>
            </div>
            {!compact && (
                <p className="mt-1 text-xs text-slate-400">
                    Mastering concepts builds permanent army bonuses. Earn one point per proficient or mastered concept, shared across its topics.
                </p>
            )}
            <div className={`mt-2.5 grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-4 md:grid-cols-2' : 'grid-cols-2 md:grid-cols-4'}`}>
                {TOWERS.map(tower => compact
                    ? <CompactTowerCard key={tower.id} state={state} tower={tower} onLearnTopic={onLearnTopic} learningBlocked={learningBlocked} pendingReward={pendingReward} />
                    : <FullTowerCard key={tower.id} state={state} tower={tower} onLearnTopic={onLearnTopic} learningBlocked={learningBlocked} pendingReward={pendingReward} />)}
            </div>
            {learningBlocked && <p role="status" className="mt-2.5 text-xs text-amber-200">{learningBlocked}</p>}
            {!compact && (
                <details className="mt-3 border-t border-white/10 pt-1.5 text-xs text-slate-400">
                    <summary className="min-h-8 cursor-pointer py-1.5 font-semibold text-slate-300 hover:text-white">Rules, classes & stacking</summary>
                    <p>Levels unlock at 1, 3, 6, 10 and 15 points (cap 5). Aliases count once; atomic foundations and assumed mastery do not count. Topic and mastery corrections can revise progress.</p>
                    <p className="mt-2">Every tier of a class receives the same bonuses. Force improves melee, swarm and siege units. Astral improves ranged units. Alchemy improves siege. Life improves all health and healer power. Insight improves movement for every class except siege. Logic and Command improve all attacking classes; healers cannot attack.</p>
                    <p className="mt-2">Tower damage bonuses add together, then multiply building damage. Life multiplies base HP. Logic and Command Keep bonuses add, then multiply siege Keep damage. Armor and splash add percentage points (50% ceiling). Recruitment time is divided by the rate bonus (minimum 0.25s); range and speed multiply their building stats (maximum 100). Healing multiplies both rate and lifetime budget. Logic uses reliable precision and Keep weak-point damage instead of random accuracy or critical rolls.</p>
                </details>
            )}
        </section>
    );
}
