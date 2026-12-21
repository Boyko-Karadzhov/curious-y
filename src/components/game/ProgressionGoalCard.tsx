import { BUILDING_DEFINITIONS, BUILDINGS, Kingdom, UpgradeAction, hasBattleReward, stageLabel } from '../../lib/kingdom/game';
import { goalOptions, goalProgress, goalTitle, ProgressionGoal } from '../../lib/kingdom/goals';
import { KNOWLEDGE_RESOURCES } from '../../game/economy';
import { TopicName } from '../../types';
import { HelpTip } from '../common/HelpTip';
import { ResourceAmount, ResourceCost } from './ResourceAmount';

export interface ProgressionGoalProps {
    state: Kingdom;
    goal: ProgressionGoal | null;
    onSelect: (goal: ProgressionGoal | null) => void;
    unavailable: boolean;
    preferenceError?: string | null;
    preferenceLoaded?: boolean;
    preferenceSaving?: boolean;
    onRetryPreference?: () => void;
    learningBlocked?: string | null;
    pendingReward?: boolean;
    onLearnTopic: (topic: TopicName) => void;
    onBattle: () => void;
    onNavigateUpgrade: (action: UpgradeAction) => void;
}

const primaryBtn = 'min-h-10 rounded-xl px-3 py-2 text-xs font-bold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors';
const accentBtn = 'min-h-10 rounded-xl px-3 py-2 text-xs font-extrabold bg-amber-300 text-amber-950 hover:bg-amber-200 disabled:opacity-45 disabled:cursor-not-allowed transition-colors';

function battleActionLabel(state: Kingdom, active: boolean, hasArmy: boolean) {
    if (hasBattleReward(state)) {
        return 'Go collect battle Gold';
    }

    if (active) {
        return 'View active battle';
    }

    return hasArmy ? `Go to battle ${stageLabel(state.cleared + 1)}` : 'View battle requirements';
}

function statusMessage(progress: ReturnType<typeof goalProgress>) {
    if (progress.invalid) {
        return 'This target is no longer available. Choose a new goal below.';
    }

    if (progress.complete) {
        return 'Goal complete! Choose a new goal below.';
    }

    if (progress.ready) {
        return 'Ready to act in Castle!';
    }

    return `${progress.affordable ? 'Affordable. ' : ''}${progress.blocker ?? 'Collect the missing Resources to make progress.'}`;
}

function ResourceRequirement({ state, resource, owned, needed, missing, learningBlocked, onLearnTopic }: {
    state: Kingdom;
    resource: typeof KNOWLEDGE_RESOURCES[number];
    owned: number;
    needed: number;
    missing: number;
    learningBlocked?: string | null;
    onLearnTopic: (topic: TopicName) => void;
}) {
    const percent = Math.min(100, Math.round((owned / needed) * 100));
    return (
        <li className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
                <ResourceAmount state={state} resource={resource.topic} amount={`${owned}/${needed}`} />
                <span className={missing ? 'text-slate-300' : 'font-semibold text-emerald-300'}>
                    {missing ? `Need ${missing} more` : 'Funded'}
                </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full transition-all" style={{
                    width: `${percent}%`,
                    backgroundColor: missing ? resource.color : '#34d399'
                }} />
            </div>
            {!!missing && (
                <button type="button" className={`${primaryBtn} w-full`} disabled={!!learningBlocked} onClick={() => onLearnTopic(resource.topic)}>
                    Learn {resource.topic} for {resource.name}
                </button>
            )}
        </li>
    );
}

function ActiveGoalDetails({ props, goal, progress, active, hasArmy, battleLabel }: {
    props: ProgressionGoalProps;
    goal: ProgressionGoal;
    progress: ReturnType<typeof goalProgress>;
    active: boolean;
    hasArmy: boolean;
    battleLabel: string;
}) {
    const { state, onSelect, preferenceSaving, learningBlocked, pendingReward, onLearnTopic, onBattle, onNavigateUpgrade } = props;
    return (
        <>
            <p className="text-xs text-slate-300">Price: <ResourceCost state={state} cost={progress.cost} /></p>
            {progress.requiredCastle > state.castle && (
                <div className="space-y-2 rounded-xl border border-amber-300/20 bg-amber-300/10 p-2.5">
                    <p className="text-xs text-amber-200">Unlock: Castle level {progress.requiredCastle} required.</p>
                    <button type="button" className={`${accentBtn} w-full`} disabled={preferenceSaving} onClick={() => onSelect({
                        type: 'castle',
                        level: state.castle + 1
                    })}>Make Castle upgrade my goal</button>
                </div>
            )}
            <ul className="space-y-2 text-sm">
                {KNOWLEDGE_RESOURCES.filter(r => progress.cost[r.name]).map(resource => (
                    <ResourceRequirement
                        key={resource.key}
                        state={state}
                        resource={resource}
                        owned={state.tokens[resource.topic]}
                        needed={progress.cost[resource.name]!}
                        missing={progress.missing[resource.name] ?? 0}
                        learningBlocked={learningBlocked}
                        onLearnTopic={onLearnTopic}
                    />
                ))}
                {!!progress.cost.Gold && (
                    <li className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <ResourceAmount state={state} resource="gold" amount={`${state.gold}/${progress.cost.Gold}`} />
                            <span className={progress.missing.Gold ? 'text-slate-300' : 'font-semibold text-emerald-300'}>
                                {progress.missing.Gold ? `Need ${progress.missing.Gold} more` : 'Funded'}
                            </span>
                        </div>
                        {!!progress.missing.Gold && (
                            <>
                                <button type="button" className={`${primaryBtn} w-full`} onClick={onBattle}>{battleLabel}</button>
                                {!hasArmy && <p className="text-[11px] text-slate-400">Build a military building, recruit, then equip a unit to earn Gold in battle.</p>}
                            </>
                        )}
                    </li>
                )}
            </ul>
            {pendingReward && <p className="text-xs text-amber-200">Uncollected rewards are not counted. Learning actions return you to Collect first.</p>}
            {learningBlocked && <p className="text-xs text-slate-400">{learningBlocked}</p>}
            {progress.affordable && (
                <button type="button" className={`${accentBtn} w-full`} disabled={preferenceSaving || !progress.ready} onClick={() => onNavigateUpgrade(progress.action)}>
                    Go to {goal.type === 'castle' ? 'Castle upgrade' : BUILDING_DEFINITIONS.find(b => b.id === goal.id)!.name}
                </button>
            )}
            {active && <button type="button" className="min-h-9 text-xs font-bold text-amber-200 underline" onClick={onBattle}>Return to battle</button>}
        </>
    );
}

function GoalBody(props: ProgressionGoalProps) {
    const { state, goal, onSelect, unavailable, preferenceError, preferenceLoaded = true, onBattle } = props;
    if (unavailable) {
        return <p role="status" className="text-xs text-slate-300">Reload Castle to check goal progress.</p>;
    }

    if (!preferenceLoaded) {
        return <p role="status" className="text-xs text-slate-300">{preferenceError ? 'Your saved goal is unavailable. Retry to continue.' : 'Loading your saved goal…'}</p>;
    }

    if (!goal) {
        return <p className="text-xs text-slate-300">Choose a construction or upgrade to guide your learning.</p>;
    }

    const progress = goalProgress(state, goal);
    const active = !!state.battle && !state.battle.result;
    const hasArmy = BUILDINGS.some(b => state.buildings[b.id] > 0);
    const battleLabel = battleActionLabel(state, active, hasArmy);
    return (
        <div className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-white">{goalTitle(goal)}</h3>
            <p tabIndex={-1} role="status" className="text-xs font-semibold text-sky-200">{statusMessage(progress)}</p>
            {!progress.invalid && !progress.complete && (
                <ActiveGoalDetails props={props} goal={goal} progress={progress} active={active} hasArmy={hasArmy} battleLabel={battleLabel} />
            )}
            {progress.complete && goal.type === 'building' && BUILDINGS.some(b => b.id === goal.id) && (
                <button type="button" className={`${accentBtn} w-full`} onClick={() => onSelect({
                    type: 'recruit',
                    id: goal.id as typeof BUILDINGS[number]['id'],
                    count: state.recruitCount[goal.id as typeof BUILDINGS[number]['id']] + 1
                })}>Set recruitment goal</button>
            )}
            {progress.complete && hasArmy && (
                <button type="button" className={`${primaryBtn} w-full`} onClick={onBattle}>{battleLabel}</button>
            )}
        </div>
    );
}

export function ProgressionGoalCard(props: ProgressionGoalProps) {
    const { state, goal, onSelect, unavailable, preferenceError, preferenceLoaded = true, preferenceSaving = false, onRetryPreference } = props;
    const options = goalOptions(state);
    return (
        <section aria-label="Current progression goal" className="rounded-2xl border border-amber-300/25 bg-slate-900/95 p-3 text-slate-100 shadow-lg space-y-2.5">
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">Your next goal</h2>
                <HelpTip label="About your next goal">
                    <p>Learn → Collect → Build → Recruit → Equip or merge → Battle for Gold.</p>
                    <p>New learning and due reviews earn more. Rewards vary by reasoning and split across each concept’s topics.</p>
                </HelpTip>
            </div>
            {preferenceSaving && <p role="status" className="text-xs text-amber-200">Saving your goal…</p>}
            <GoalBody {...props} />
            <div className="border-t border-white/10 pt-2.5 space-y-1.5">
                <label className="block text-xs font-bold text-slate-300">
                    {goal ? 'Change goal' : 'Choose a goal'}
                    <select
                        aria-label="Choose progression goal"
                        className="mt-1 min-h-10 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                        value=""
                        disabled={unavailable || !preferenceLoaded || preferenceSaving}
                        onChange={event => {
                            const option = options[Number(event.target.value)];
                            if (option) {
                                onSelect(option);
                            }
                        }}
                    >
                        <option value="" disabled>Select your next goal</option>
                        {options.map((option, index) => <option key={index} value={index}>{goalTitle(option)}</option>)}
                    </select>
                </label>
                {!unavailable && !options.length && <p className="text-xs text-slate-400">All upgrades complete. Your army is ready for the campaign.</p>}
                {goal && (
                    <button type="button" className="min-h-9 text-xs font-semibold text-slate-400 underline hover:text-slate-200" disabled={preferenceSaving} onClick={() => onSelect(null)}>
                        Dismiss goal
                    </button>
                )}
                {preferenceError && onRetryPreference && (
                    <button type="button" className={primaryBtn} disabled={preferenceSaving} onClick={onRetryPreference}>Retry goal</button>
                )}
                {preferenceError && <p role="alert" className="text-xs text-rose-300">{preferenceError}</p>}
            </div>
        </section>
    );
}
