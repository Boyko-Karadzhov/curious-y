import { CSSProperties, ReactNode, useRef, useState } from 'react';
import { capacityUsed, spawnKey, Action, Battle, battleSeconds, UNITS, Kingdom, battleReward, dailyTribute, hasBattleReward, stageLabel, unitDefinition, type BuildingCost } from '../../lib/kingdom/game';
import { UnitPortrait } from '../kingdom/UnitPortrait';
import { collectGold } from './collectResources';
import { battleChange, battleLoadoutChanged, battleOutcome, type battleFrontline, type BattleOutcome } from '../../lib/kingdom/battleDebrief';
import { ResourceCost } from './ResourceAmount';

export type BattleCoach = {
    previous?: BattleOutcome;
    label: string;
    reason: string;
    cost?: BuildingCost;
    frontline?: ReturnType<typeof battleFrontline>;
    improve: () => void;
};

interface Props {
  state: Kingdom;
  battle: Battle;
  preview: Battle;
  active: boolean;
  blocked: boolean;
  unavailable: boolean;
  perform: (action: Action) => Promise<boolean>;
  onLearn: () => void;
  firstArmyPrompt?: ReactNode;
  coach?: BattleCoach;
  victoryRecap?: ReactNode;
  onFinishSession?: () => void;
}

function battleOverlay({ state, battle, preview, unavailable, firstArmyPrompt }: Props) {
    const result = state.battle?.result;
    const pendingReward = hasBattleReward(state);
    const nextStage = stageLabel(state.cleared + 1);
    const completedChapter = result === 'victory' && nextStage.endsWith('-1') ? stageLabel(battle.stage).split('-')[0] : undefined;
    return {
        result,
        pendingReward,
        completedChapter,
        hasArmy: state.armySlots.some(Boolean),
        onboarding: !state.battle && !unavailable ? firstArmyPrompt : null,
        reward: battleReward(result === 'victory' ? battle : preview),
        actionLabel: pendingReward ? 'Collect' : !state.battle ? 'Start battle' : completedChapter ? `Start stage ${nextStage}` : result === 'victory' ? 'Next battle' : 'Retry',
        title: completedChapter ? `Chapter ${completedChapter} complete!` : result === 'victory' ? 'Territory conquered!' : result === 'defeat' ? 'Defeat' : result === 'draw' ? 'Draw' : 'Ready for battle?'
    };
}

function useBattleAction({ state, battle, blocked, perform }: Props, pendingReward: boolean) {
    const actionPending = useRef(false);
    const [collecting, setCollecting] = useState(false);
    const handleAction = async (source: HTMLButtonElement) => {
        if (blocked || actionPending.current) {
            return;
        }

        actionPending.current = true;
        try {
            if (pendingReward) {
                setCollecting(true);
                if (await perform({
                    type: 'collect-battle',
                    stage: battle.stage
                })) {
                    await collectGold(source);
                }
            } else {
                await perform({
                    type: 'start',
                    stage: state.cleared + 1
                });
            }
        } finally {
            actionPending.current = false;
            setCollecting(false);
        }
    };

    return {
        collecting,
        handleAction
    };
}

export function BattleHud(props: Props) {
    const { battle, preview, active, blocked, unavailable, perform } = props;
    const spawnBattle = active ? battle : preview;
    const allies = active ? battle.fighters.filter(f => f.side === 'player') : [];

    return <>
        <div className="battle-health absolute inset-x-3 top-3 z-10 grid grid-cols-2 gap-3 sm:gap-20">
            <Health label="Your Castle" hp={battle.playerHp} max={battle.playerMaxHp} />
            <Health label="Enemy Castle" hp={battle.enemyHp} max={battle.enemyMaxHp} enemy />
        </div>
        <div className="battle-stage absolute inset-x-3 top-[76px] z-10 flex items-center justify-between gap-2 text-xs font-bold text-white">
            <span className="rounded-lg bg-slate-950/80 px-3 py-1.5">Stage {stageLabel(battle.stage)}</span>
            {active && <span className="mr-auto rounded-lg bg-slate-950/80 px-3 py-1.5">{Math.max(0, Math.ceil(battleSeconds(battle, battle.config.maxSeconds - battle.elapsed)))}s left</span>}
            {active && <button type="button" className="min-h-11 rounded-lg bg-slate-950/80 px-3 py-1.5 text-white hover:bg-slate-800 disabled:opacity-50" disabled={!battle.id && blocked} onClick={() => void perform({ type: 'retreat' })}>{battle.id ? 'Show result' : 'Retreat'}</button>}
        </div>

        <div className="battle-spawns absolute inset-x-0 bottom-0 z-10 flex h-20 items-center justify-center gap-2 bg-gradient-to-t from-slate-950/95 to-slate-950/65 px-2 sm:gap-4" role="group" aria-label="Unit spawns">
            {spawnBattle.config.slots.map((spec, index) => {
                if (!spec) {
                    return <div key={index} className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-600 text-xs text-slate-400" aria-label={`Slot ${index + 1}: Empty`}>Empty</div>;
                }

                const unit = UNITS.find(u => u.id === spec.id)!;
                const count = allies.filter(f => spawnBattle.config.rulesVersion >= 13 ? f.slotIndex === index : f.kind === spec.id).length;
                const remaining = Math.max(0, spawnBattle.nextSpawn[spawnKey(spawnBattle,index,spec.id)]! - spawnBattle.elapsed);
                const progress = active ? Math.max(0, Math.min(1, 1 - remaining / spec.spawnInterval)) : 0;
                const description = `${count} on field · every ${battleSeconds(spawnBattle, spec.spawnInterval)}s${active ? remaining === 0 ? ' · waiting for space' : ` · next in ${battleSeconds(spawnBattle, remaining).toFixed(1)}s` : ''}`;
                return <div key={index} className={`relative h-12 w-12 sm:h-14 sm:w-14 shrink-0 rounded-full bg-slate-900 text-sky-100`} role="group" aria-label={`${unit.name}: ${description}`} title={`${unit.name}: ${description}`}>
                    <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 56 56" role="progressbar" aria-label={`${unit.name} spawn progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-valuetext={!active ? 'Battle idle' : remaining === 0 ? 'Ready; waiting for space' : `${battleSeconds(spawnBattle, remaining).toFixed(1)} seconds until spawn`}>
                        <circle cx="28" cy="28" r="25" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="3" />
                        <circle key={`${battle.elapsed}-${battle.nextSpawn[spawnKey(spawnBattle,index,spec.id)]}-${active && !unavailable}`} className={active && !unavailable ? 'battle-spawn-ring' : ''} cx="28" cy="28" r="25" pathLength="100" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray="100" strokeDashoffset={100 - progress * 100} style={{
                            '--spawn-duration': `${battleSeconds(spawnBattle, spec.spawnInterval)}s`,
                            '--spawn-delay': `${-progress * battleSeconds(spawnBattle, spec.spawnInterval)}s`
                        } as CSSProperties} />
                    </svg>
                    <div className="absolute inset-1 flex flex-col items-center justify-center" aria-hidden="true">
                        <UnitPortrait id={spec.id} size={28} /><span className="text-sm font-black leading-4 tabular-nums">{count}</span>
                    </div>
                </div>;
            })}
            <span className="ml-1 text-xs font-bold tabular-nums text-slate-200" title="Deployment capacity · five swarm creatures share one point">{active ? capacityUsed(battle, 'player') : 0}/{spawnBattle.config.fieldLimit}</span>
        </div>

        {unavailable && active && !battle.id && <p role="status" className="absolute inset-x-3 top-28 z-20 mx-auto w-fit rounded-lg bg-amber-100 px-3 py-2 text-xs font-bold text-amber-950">Reconnecting…</p>}
        {!active && <BattleResult props={props} />}
    </>;
}

function BattleResult({ props }: { props: Props }) {
    const { state, battle, victoryRecap, onFinishSession } = props;
    const { hasArmy, result, pendingReward, onboarding, reward, actionLabel, title, completedChapter } = battleOverlay(props);
    const { collecting, handleAction } = useBattleAction(props, pendingReward);
    const nextStage = state.cleared + 1;

    return <div className="battle-result relative z-20 flex items-center justify-center px-4 py-3">
        <div role="dialog" aria-label={onboarding ? 'Build Recruitment Hall' : title} className={`w-full rounded-2xl border border-white/20 bg-slate-950/95 p-4 text-center text-white shadow-2xl ${onboarding ? 'max-w-sm' : 'max-w-md sm:p-5'}`}>
            {onboarding || <>
                <h2 className={`text-2xl font-black ${result === 'victory' ? 'text-amber-300' : 'text-white'}`}>{title}</h2>
                {completedChapter
                    ? <p className="mt-2 text-sm font-bold text-white">{state.cleared} territories conquered · {dailyTribute(state.cleared)} daily Gold</p>
                    : <p className="mt-1 text-xs text-slate-300">{result === 'victory' ? `Stage ${stageLabel(battle.stage)} conquered · +10 daily tribute · Next: ${stageLabel(nextStage)}` : `Stage ${stageLabel(nextStage)}`}</p>}
                <p data-battle-gold className="mt-2 text-sm font-bold text-amber-300">{result === 'victory' ? `+${pendingReward ? reward.totalGold : battle.paidGold ?? reward.totalGold} Gold ${pendingReward ? 'ready to collect' : 'earned'}` : `Victory reward: ${reward.totalGold} Gold`}</p>
                <CastleVolleySummary battle={battle} />
                {reward.bonusGold > 0 && <p className="mt-1 text-xs text-amber-200">{reward.baseGold} base + {reward.bonusGold} Treasury ({reward.treasuryPercent}%) · fixed at battle start</p>}
                {pendingReward && <p role="status" className="mt-2 text-xs text-amber-100">Collect your Gold to unlock the next battle.</p>}
                {!hasArmy && <p className="mt-2 text-xs text-amber-200">Equip a unit below. Recruit copies at the Recruitment Hall in Castle.</p>}
                <BattleResultActions props={props} label={actionLabel} pendingReward={pendingReward} collecting={collecting} hasArmy={hasArmy} onAction={handleAction} />
                {result === 'victory' && <p className="mt-2 text-xs text-slate-300">{battleSeconds(battle, battle.elapsed)}s · {battle.playerSpawned} recruits</p>}
                {completedChapter && <p className="mt-2 text-sm text-slate-300">Progress saved. Continue whenever you’re ready.</p>}
                {completedChapter && !pendingReward && onFinishSession && <button type="button" className={secondaryAction} onClick={onFinishSession}>Finish session</button>}
                {result === 'victory' && !completedChapter && victoryRecap}
            </>}
        </div>
    </div>;
}

function CastleVolleySummary({ battle }: { battle: Battle }) {
    const home = battle.castleVolleys?.player?.count ?? 0;
    const enemy = battle.castleVolleys?.enemy?.count ?? 0;
    const reports = [
        home ? `Your castle fired ${home} ${home === 1 ? 'volley' : 'volleys'}` : '',
        enemy ? `Enemy castle fired ${enemy} ${enemy === 1 ? 'volley' : 'volleys'}` : ''
    ].filter(Boolean);
    return reports.length ? <p className="mt-1 text-xs text-sky-200">{reports.join(' · ')}</p> : null;
}

type ResultActionsProps = {
    props: Props;
    label: string;
    pendingReward: boolean;
    collecting: boolean;
    hasArmy: boolean;
    onAction: (source: HTMLButtonElement) => Promise<void>;
};

const primaryAction = 'mt-3 min-h-11 w-full rounded-xl bg-amber-300 px-4 py-2 text-base font-black text-amber-950 hover:bg-amber-200 disabled:opacity-50';
const secondaryAction = 'mt-1 min-h-11 px-3 text-sm font-bold text-amber-200 underline underline-offset-4 disabled:opacity-50';

function BattleResultActions({ props, label, pendingReward, collecting, hasArmy, onAction }: ResultActionsProps) {
    const { state, battle, coach, blocked, onLearn } = props;
    const loss = label === 'Retry';
    const improveFirst = loss && !!coach && !battleLoadoutChanged(state, battle);
    return <>
        {loss && <DefeatDebrief battle={battle} coach={coach} />}
        {loss && coach?.cost && <p className="mt-1 text-xs text-slate-300">Cost <ResourceCost state={props.unavailable ? undefined : state} cost={coach.cost} /></p>}
        {improveFirst && <button type="button" className={primaryAction} disabled={blocked} onClick={coach.improve}>{coach.label}</button>}
        <button type="button" className={improveFirst ? secondaryAction : primaryAction}
            disabled={blocked || collecting || (!pendingReward && !hasArmy)}
            onClick={event => void onAction(event.currentTarget)}>{label}</button>
        {loss && !improveFirst && <button type="button" className={secondaryAction} disabled={blocked} onClick={coach?.improve ?? onLearn}>{coach?.label ?? 'Answer another question'}</button>}
    </>;
}

function DefeatDebrief({ battle, coach }: {
    battle: Battle;
    coach?: BattleCoach;
}) {
    const outcome = battleOutcome(battle);
    const delta = battleChange(outcome, coach?.previous);
    return <div className="mt-2 text-xs text-slate-300">
        <p>{Math.round(outcome.duration)}s survived · {outcome.damage} damage to the enemy Keep</p>
        {delta && <p className="mt-1 font-bold text-emerald-200">{delta}</p>}
        {coach?.frontline && <p className="mt-1">Furthest advance · {coach.frontline.progress}% across the field{coach.frontline.enemy ? ` · Faced ${unitDefinition(coach.frontline.enemy).name} at the front` : ''}</p>}
        {coach && <p className="mt-1">{coach.reason}</p>}
    </div>;
}

function Health({ label, hp, max, enemy = false }: {
    label: string;
    hp: number;
    max: number;
    enemy?: boolean
}) {
    return <div className="min-w-0 rounded-xl bg-slate-950/80 p-2.5 text-white">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 text-[10px] font-bold sm:text-xs"><span>{label}</span><span className="tabular-nums">{Math.ceil(hp)}/{max}</span></div>
        <div role="progressbar" aria-label={label} aria-valuenow={Math.ceil(hp)} aria-valuemin={0} aria-valuemax={max} className="h-1.5 overflow-hidden rounded-full bg-white/15"><div className={`h-full ${enemy ? 'bg-rose-400' : 'bg-sky-400'}`} style={{ width: `${hp / max * 100}%` }} /></div>
    </div>;
}
