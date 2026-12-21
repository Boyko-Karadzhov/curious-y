import { AvailableActionIndicator } from './AvailableActionIndicator';
import { availableCastleAction } from '../../lib/kingdom/availability';
import { RecruitmentPanel } from './RecruitmentPanel';
import { ForgePanel } from './ForgePanel';
import { FOOD_PER_FARM_LEVEL, isRecruitingBuilding } from '../../lib/kingdom/game';
import { KnowledgeTowers } from './KnowledgeTowers';
import { TopicName } from '../../lib/kingdom/game';
import React, { useRef, useState } from 'react';
import { BookOpen, Castle, Flag, Shield, Sparkles } from 'lucide-react';
import { DOCTRINES, Action, UNITS, BUILDINGS, BUILDING_DEFINITIONS, effectDescription, unitDamagePerSecond, keepAppearance, Kingdom, MAX_LEVEL, castleHp, unitStats, upgradeStatus, type BuildingId } from '../../lib/kingdom/game';
import { ProgressionGoal } from '../../lib/kingdom/goals';
import { type LearningShortcut } from '../../lib/kingdom/learningPath';
import { MarketPanel } from './MarketPanel';
import { KeepVisual } from './KeepVisual';
import { BuildingVisual, CastleMap, CastleSelection } from './CastleMap';
import { KNOWLEDGE_RESOURCES } from '../../game/economy';
import { ResourceCost } from '../game/ResourceAmount';

interface Props {
    state: Kingdom;
    act: (action: Action) => Promise<boolean>;
    unavailable: boolean;
    serverBacked?: boolean;
    onLearn: (shortcut?: LearningShortcut) => void;
    onLearnTopic?: (topic: TopicName, shortcut?: LearningShortcut) => void;
    learningBlocked?: string | null;
    pendingReward?: boolean;
    onPrepareArmy?: (slot?: number) => void;
    goalCard?: React.ReactNode;
    trackedBuilding?: BuildingId;
    onSelectGoal?: (goal: ProgressionGoal) => void;
}

const primaryBtn = 'min-h-10 w-full rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold bg-brand-600 text-white hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors';
const jumpPill = 'rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10 hover:text-white transition-colors';

function SelectionSummary({ state, selection, active, blocked, act, onPrepareArmy }: {
    state: Kingdom;
    selection: ReturnType<typeof castleSelection>;
    active: boolean;
    blocked: boolean;
    act: (action: Action) => Promise<boolean>;
    onPrepareArmy?: (slot?: number) => void;
}) {
    const { spec, military, level, cap, status, stats } = selection;
    if (!spec) {
        const unlocks = BUILDING_DEFINITIONS.filter(b => b.unlock === level + 1).map(b => b.name).join(', ');
        return (
            <>
                <p className="text-xs sm:text-sm font-extrabold text-slate-900">{keepAppearance(level)} · {castleHp(level)} castle HP</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">Your Keep unlocks construction. Learning resources fund upgrades; Food recruits units and Metal forges equipment.</p>
                {level < cap && (
                    <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-900">
                        Next: +{castleHp(level + 1) - castleHp(level)} castle HP ({castleHp(level + 1)} total){unlocks && ` · unlocks ${unlocks}`}
                    </p>
                )}
            </>
        );
    }

    return (
        <>
            {military && stats && level === 0 && (
                <div className="space-y-1 text-xs">
                    <p className="text-sm font-bold text-slate-900">{military.unit} · Spawns every {stats.spawnInterval}s</p>
                    <p className="text-slate-500">{UNITS.find(u => u.id === military.unitId)!.role}</p>
                    <p className="pt-1 font-semibold text-slate-700">{stats.hp} HP · {unitDamagePerSecond(stats)} damage/sec</p>
                </div>
            )}
            {!military && <p className="text-xs sm:text-sm text-slate-700">Current: {effectDescription(spec.id, level, state.castle)}</p>}
            {!military && spec.id !== 'forge' && level < cap && (
                <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200/80 px-2.5 py-1.5 text-xs font-semibold text-emerald-900">
                    Next: {effectDescription(spec.id, level + 1, Math.max(state.castle, status.requiredCastle))}
                </p>
            )}
            {spec.id === 'market' && level > 0 && <MarketPanel state={state} perform={act} blocked={blocked} />}
            {spec.id === 'watchtower' && <p className="mt-2 text-xs leading-relaxed text-slate-500">The Keep fires up to six volleys per battle, each hitting up to three nearby enemies. The second and third targets take half damage. Upgrading your Keep or Watchtower strengthens each volley.</p>}
            {spec.id === 'farm' && level === 0 && <p className="mt-2 text-xs font-semibold text-emerald-800">The first harvest adds {FOOD_PER_FARM_LEVEL} Food as soon as you build.</p>}
            {isRecruitingBuilding(spec.id) && level > 0 && <RecruitmentPanel key={spec.id} state={state} id={spec.id} blocked={blocked} perform={act} onEquipped={onPrepareArmy} />}
            {spec.id === 'academy' && level > 0 && (
                <div className="mt-2.5 space-y-1.5" aria-label="Battle doctrines">
                    {DOCTRINES.map(d => (
                        <button key={d.id} type="button" aria-pressed={state.doctrine === d.id} disabled={blocked || active || level < d.level} onClick={() => void act({
                            type: 'doctrine',
                            id: d.id
                        })} className="block w-full rounded-xl border border-slate-300 bg-white p-2.5 text-left text-xs aria-pressed:border-sky-500 aria-pressed:bg-sky-50 disabled:opacity-40">
                            <strong className="text-xs sm:text-sm text-slate-900">{d.name}</strong>
                            <p className="mt-0.5 text-slate-600">{d.description}</p>
                            {level < d.level && <small className="text-slate-500">Academy level {d.level}</small>}
                        </button>
                    ))}
                </div>
            )}
            {spec.id === 'forge' && level > 0 && <a href="#forge-workshop" className={`${primaryBtn} mt-3 block text-center`}>{state.forge.pending ? 'Review forged item ↓' : 'Open Forge workshop ↓'}</a>}
        </>
    );
}

function UpgradePurchaseSection({ state, selection, blocked, busy, unavailable, onPerform, onSelectGoal, onGoalExpanded }: {
    state: Kingdom;
    selection: ReturnType<typeof castleSelection>;
    blocked: boolean;
    busy: boolean;
    unavailable: boolean;
    onPerform: () => void;
    onSelectGoal?: (goal: ProgressionGoal) => void;
    onGoalExpanded: () => void;
}) {
    const { spec, level, cap, status, availableAction, purchasable } = selection;
    if (!purchasable) {
        return null;
    }

    return (
        <div className="mt-3 space-y-2 border-t border-slate-200/80 pt-3">
            {level < cap && (
                <div className="rounded-xl bg-white/80 border border-slate-200 px-2.5 py-2 text-xs sm:text-sm">
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">{level ? 'Upgrade cost' : 'Construction cost'}</p>
                    <p className="mt-0.5 font-bold text-slate-900"><ResourceCost state={unavailable ? undefined : state} cost={status.cost} /></p>
                </div>
            )}
            <button type="button" className={`${primaryBtn} flex items-center justify-center gap-2`} aria-description={availableAction ?? undefined} disabled={blocked || !status.ready} onClick={onPerform}>
                {availableAction && <AvailableActionIndicator label={availableAction} />}
                {busy ? 'Saving…' : level >= cap ? `${spec?.name ?? 'Castle'} at max level` : `${level ? 'Upgrade' : 'Build'} ${spec?.name ?? 'Castle'}`}
            </button>
            {unavailable ? <p className="text-xs text-rose-700">Reload Castle to check availability and make upgrades.</p> : status.blocker && level < cap ? <p className="text-xs text-slate-600">{status.blocker}</p> : null}
            {!unavailable && !status.affordable && level < cap && <p className="text-xs text-slate-600">Need <ResourceCost state={state} cost={status.missing} /> more.</p>}
            {onSelectGoal && level < cap && (
                <button type="button" disabled={blocked} onClick={() => {
                    onGoalExpanded();
                    onSelectGoal(spec ? {
                        type: 'building',
                        id: spec.id,
                        level: level + 1
                    } : {
                        type: 'castle',
                        level: level + 1
                    });
                }} className="min-h-8 text-xs font-bold text-brand-700 underline disabled:opacity-50">
                    {spec ? `Set ${spec.name} goal` : 'Set Castle upgrade goal'}
                </button>
            )}
        </div>
    );
}

export const KingdomPanel: React.FC<Props> = ({ state, act, unavailable, serverBacked = false, onLearn, onPrepareArmy, goalCard, trackedBuilding, onSelectGoal, onLearnTopic, learningBlocked, pendingReward }) => {
    const { busy, setBusy, selected, setSelected, notice, setNotice, goalExpanded, setGoalExpanded, pending, details } = useCastlePanelState();
    const active = !!state.battle && !state.battle.result;
    const blocked = busy || unavailable;
    const selection = castleSelection(state, selected, blocked);
    const { spec, military, level, cap, name, action, status } = selection;

    const learnForUpgrade = () => {
        const topic = KNOWLEDGE_RESOURCES.find(resource => (status.missing[resource.name] ?? 0) > 0)?.topic;
        const shortcut: LearningShortcut = {
            kind: 'goal',
            goal: spec ? {
                type: 'building',
                id: spec.id,
                level: level + 1
            } : {
                type: 'castle',
                level: level + 1
            }
        };
        if (topic && onLearnTopic) {
            onLearnTopic(topic, shortcut);
        } else {
            onLearn(shortcut);
        }
    };

    const perform = async () => {
        if (pending.current || blocked || !status.ready) {
            return;
        }

        pending.current = true;
        setBusy(true);
        setNotice('');
        try {
            const success = await act(action);
            setNotice(success ? `${spec?.name ?? 'Keep'} ${level ? 'upgraded' : 'built'} to level ${level + 1}.` : 'Could not save this upgrade. Please try again.');
        } catch {
            setNotice('Could not save this upgrade. Please try again.');
        } finally {
            pending.current = false;
            setBusy(false);
        }
    };

    return (
        <div className="space-y-3" aria-label="Castle management">
            <section id="castle-courtyard" className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-xl">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5 sm:px-4">
                    <h2 className="flex items-center gap-1.5 text-base font-extrabold text-white">
                        <Castle className="h-4 w-4 text-amber-300" />
                        Your Castle <span className="text-xs font-semibold text-slate-400">· Level {state.castle}</span>
                    </h2>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-300">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-0.5"><Shield size={12} className="text-sky-300" /> {castleHp(state.castle)} HP</span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-0.5"><Flag size={12} className="text-amber-300" /> {state.cleared} territories</span>
                        <a href="#castle-towers" className={jumpPill}>Towers ↓</a>
                        {state.buildings.forge > 0 && <a href="#forge-workshop" className={jumpPill}>Forge ↓</a>}
                    </div>
                </header>
                <div className="grid items-stretch md:grid-cols-[minmax(0,1fr)_285px]">
                    <CastleMap
                        unavailable={unavailable}
                        state={state}
                        selected={selected}
                        trackedBuilding={trackedBuilding}
                        onSelect={id => {
                            setSelected(id);
                            setNotice('');
                        }}
                        onInspect={() => inspectBuilding(details.current)}
                    />
                    <section id="castle-building-details" ref={details} tabIndex={-1} aria-label={`${name} details`} className="scroll-mt-4 bg-[#f5f3ea] p-3.5 text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-500 sm:p-4">
                        <button type="button" className="mb-2 min-h-8 text-xs font-bold text-slate-600 md:hidden" onClick={() => {
                            const plot = document.getElementById(selected === 'castle' ? 'kingdom-castle' : `kingdom-building-${selected}`);
                            plot?.focus({ preventScroll: true });
                            plot?.scrollIntoView({
                                block: 'center',
                                behavior: 'auto'
                            });
                        }}>← Back to Castle map</button>
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-500">{spec?.branch ?? 'Heart of your Castle'}</p>
                            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">{level ? `Level ${level} / ${cap}` : 'Not built'}</span>
                        </div>
                        <h3 className="mb-2 mt-1 text-lg font-extrabold text-slate-900">{name}</h3>
                        <div className="castle-detail-art">{spec ? <BuildingVisual id={spec.id} /> : <KeepVisual level={state.castle} />}</div>
                        <SelectionSummary state={state} selection={selection} active={active} blocked={blocked} act={act} onPrepareArmy={onPrepareArmy} />
                        {spec && isRecruitingBuilding(spec.id) && level > 0 && onSelectGoal && (
                            <button type="button" className="mt-1.5 min-h-8 text-xs font-bold text-brand-700 underline" onClick={() => {
                                if (isRecruitingBuilding(spec.id)) {
                                    setGoalExpanded(true);
                                    onSelectGoal({
                                        type: 'recruit',
                                        id: spec.id,
                                        count: state.recruitCount[spec.id] + 1
                                    });
                                }
                            }}>Set recruitment goal</button>
                        )}
                        <UpgradePurchaseSection state={state} selection={selection} blocked={blocked} busy={busy} unavailable={unavailable} onPerform={() => void perform()} onSelectGoal={onSelectGoal} onGoalExpanded={() => setGoalExpanded(true)} />
                        {military && onPrepareArmy && !!level && state.armySlots.includes(null) && Object.values(state.units).some(r => r.unitId === military.unitId) && (
                            <button type="button" disabled={blocked || active} onClick={() => onPrepareArmy(state.armySlots.indexOf(null))} className="mt-1.5 min-h-8 text-xs font-bold text-brand-700 underline disabled:opacity-50">
                                {UNITS.find(u => u.id === military.unitId)!.name} available · Go to empty square {state.armySlots.indexOf(null) + 1}
                            </button>
                        )}
                        {notice && <p role="status" className="mt-2 text-xs font-semibold text-brand-800">{notice}</p>}
                        <button type="button" disabled={blocked || !!learningBlocked} onClick={learnForUpgrade} className="mt-1.5 inline-flex min-h-8 items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-brand-700">
                            <BookOpen size={13} /> Earn more by learning
                        </button>
                    </section>
                </div>
                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-3.5 py-2 text-[11px] text-slate-400">
                    <span>{BUILDING_DEFINITIONS.filter(b => state.buildings[b.id] > 0).length} / {BUILDING_DEFINITIONS.length} buildings constructed</span>
                    <span className="inline-flex items-center gap-1.5"><Sparkles size={12} className="text-amber-300" /> Gold markers show available builds, recruitment and forging</span>
                </footer>
            </section>
            {state.buildings.forge > 0 && <div id="forge-workshop"><ForgePanel state={state} perform={act} blocked={blocked} /></div>}
            <div id="castle-towers">
                <KnowledgeTowers state={state} onLearnTopic={onLearnTopic} learningBlocked={unavailable ? 'Reload Castle to view verified progress.' : learningBlocked} pendingReward={pendingReward} />
            </div>
            {goalCard && (
                <details id="castle-goal" open={goalExpanded} onToggle={event => setGoalExpanded(event.currentTarget.open)} className="rounded-2xl border border-white/10 bg-slate-900/95 p-3">
                    <summary className="cursor-pointer text-xs sm:text-sm font-bold text-slate-200 hover:text-white">Your learning & upgrade goal</summary>
                    <div className="mt-3">{goalCard}</div>
                </details>
            )}
            <p className="text-center text-[10px] text-slate-500">{serverBacked ? 'Your Castle and campaign save securely to your account.' : 'Explorer Demo · Progress saves to this browser.'}</p>
        </div>
    );
};

function useCastlePanelState() {
    const [busy, setBusy] = useState(false);
    const [selected, setSelected] = useState<CastleSelection>('castle');
    const [notice, setNotice] = useState('');
    const [goalExpanded, setGoalExpanded] = useState(false);
    const pending = useRef(false);
    const details = useRef<HTMLElement>(null);
    return {
        busy,
        setBusy,
        selected,
        setSelected,
        notice,
        setNotice,
        goalExpanded,
        setGoalExpanded,
        pending,
        details
    };
}

function inspectBuilding(details: HTMLElement | null) {
    details?.focus({ preventScroll: true });
    details?.scrollIntoView?.({ block: 'start' });
}

function castleSelection(state: Kingdom, selected: CastleSelection, blocked: boolean) {
    const spec = BUILDING_DEFINITIONS.find(b => b.id === selected);
    const military = BUILDINGS.find(b => b.id === selected);
    const level = spec ? state.buildings[spec.id] : state.castle;
    const cap = spec?.cap ?? MAX_LEVEL;
    const name = spec?.name ?? 'Your Keep';
    const action = spec ? {
        type: 'building' as const,
        id: spec.id
    } : { type: 'castle' as const };
    const status = upgradeStatus(state, action);
    const availableAction = !blocked ? availableCastleAction(state, selected) : null;
    const purchasable = !spec || spec.mode === 'purchase' && ((!military && spec.id !== 'forge') || level === 0);
    const stats = military ? unitStats(military.unitId, Math.max(1, level)) : null;
    return {
        spec,
        military,
        level,
        cap,
        name,
        action,
        status,
        availableAction,
        purchasable,
        stats
    };
}
