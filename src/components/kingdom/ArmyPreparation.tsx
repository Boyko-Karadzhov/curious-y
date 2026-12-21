import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus, X } from 'lucide-react';
import { Action, battleSpeed, battleSeconds, ArmySlots, Battle, Kingdom, unitDefinition, recruitLevel, eligibleUnit, effectiveOwnedUnit, effectDescription, unitAbilityDescription, unitDamagePerSecond, type RecruitmentFocus } from '../../lib/kingdom/game';
import { UnitPortrait, portraitEquipment } from './UnitPortrait';

type PreparationProps = {
    state: Kingdom;
    preparation: Battle;
    active: boolean;
    blocked: boolean;
    perform: (action: Action) => Promise<boolean>;
};

type OwnedUnit = Omit<ReturnType<typeof unitDefinition>, 'id'> & {
    id: string;
    unitId: Kingdom['units'][string]['unitId'];
};

function useArmySelection() {
    const [slot, setSlot] = useState<number | null>(null);
    const [candidate, setCandidate] = useState<string | null>(null);
    const details = useRef<HTMLDivElement>(null);
    const squares = useRef<(HTMLButtonElement | null)[]>([]);
    useEffect(() => {
        if (slot === null) {
            return;
        }

        details.current?.focus({ preventScroll: true });
        details.current?.scrollIntoView({
            block: 'nearest',
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
    }, [slot]);
    const close = () => {
        if (slot !== null) {
            squares.current[slot]?.focus();
        }

        setSlot(null);
    };

    return {
        slot,
        setSlot,
        candidate,
        setCandidate,
        details,
        squares,
        close
    };
}

const FOCUS_OPTIONS = [{
    value: 'reserve',
    label: 'Reserve',
    Icon: ChevronDown,
    description: 'Give this slot a smaller share of the army’s recruits.'
}, {
    value: 'standard',
    label: 'Standard',
    Icon: Minus,
    description: 'Use this slot’s usual share as a starting point. Other slots can still shift its timing.'
}, {
    value: 'priority',
    label: 'Priority',
    Icon: ChevronUp,
    description: 'Give this slot a larger share of the army’s recruits.'
}] as const;

function SlotFocus({ index, setting, disabled, onChange }: {
    index: number;
    setting: RecruitmentFocus;
    disabled: boolean;
    onChange: (setting: RecruitmentFocus) => void;
}) {
    return (
        <div role="group" aria-label={`Army slot ${index + 1} recruitment focus`} className="relative mt-1 grid grid-cols-3 gap-0.5 rounded-lg bg-slate-950/60 p-0.5">
            {FOCUS_OPTIONS.map(({ value, label, Icon, description }) => {
                const tip = `army-slot-${index}-focus-${value}`;
                return (
                    <div key={value} className="group/focus">
                        <button
                            type="button"
                            aria-label={label}
                            aria-describedby={tip}
                            aria-pressed={setting === value}
                            aria-disabled={disabled}
                            onClick={() => {
                                if (!disabled && setting !== value) {
                                    onChange(value);
                                }
                            }}
                            className="peer grid min-h-7 sm:min-h-8 w-full place-items-center rounded-md border border-transparent text-slate-300 outline-none hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-300 aria-disabled:cursor-default aria-pressed:border-amber-400/70 aria-pressed:bg-amber-400/20 aria-pressed:text-amber-200"
                        >
                            <Icon aria-hidden="true" className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.5} />
                        </button>
                        <span role="tooltip" className="invisible absolute bottom-full left-1/2 z-20 w-36 -translate-x-1/2 rounded-lg border border-slate-600 bg-slate-950 p-2 text-center text-xs text-slate-200 shadow-lg group-hover/focus:visible group-hover/focus:z-30 peer-focus-visible:visible">
                            <strong className="block text-white">{label}</strong>
                            <span id={tip}>{description}</span>
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

function SlotDetails({ state, preparation, slot, candidate, owned, active, blocked, detailsRef, onClose, onAssign }: {
    state: Kingdom;
    preparation: Battle;
    slot: number;
    candidate: string | null;
    owned: OwnedUnit[];
    active: boolean;
    blocked: boolean;
    detailsRef: React.RefObject<HTMLDivElement>;
    onClose: () => void;
    onAssign: (id: string | null) => Promise<void>;
}) {
    const unit = owned.find(u => u.id === candidate);
    const stats = unit && (state.armySlots[slot] === unit.id
        ? preparation.config.slots[slot] : !active && effectiveOwnedUnit(state, unit.id));

    return (
        <div
            id="army-slot-details"
            ref={detailsRef}
            tabIndex={-1}
            role="region"
            aria-label={`Army slot ${slot + 1} details`}
            onKeyDown={event => {
                if (event.key === 'Escape') {
                    onClose();
                }
            }}
            className="mt-3 rounded-2xl border border-slate-600 bg-slate-800 p-3 sm:p-4"
        >
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">Army slot {slot + 1}</h3>
                <button type="button" aria-label="Close unit details" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-xl hover:bg-slate-700">
                    <X className="h-4 w-4" />
                </button>
            </div>
            {unit && stats ? (
                <div className="mb-3">
                    {unit.unitClass === 'swarm' && <p className="mb-2 text-xs text-amber-200">Five creatures per deployment share one capacity point. Stats below are per creature.</p>}
                    <div className="flex items-center gap-2">
                        <UnitPortrait id={unit.unitId} size={52} equipment={active ? stats.equipment : portraitEquipment(state, unit.unitId)} />
                        <div>
                            <h4 className="text-sm font-bold">{unit.name} · Level {recruitLevel(state.units[unit.id])}</h4>
                            <p className="text-xs text-slate-300">{unit.role}</p>
                            <p className="text-[11px] text-sky-200">{unitAbilityDescription(unit.unitId, preparation.config.rulesVersion)}</p>
                        </div>
                    </div>
                    <p className="mt-2 mb-2 text-xs text-emerald-200">
                        {active && preparation.config.rulesVersion < 3
                            ? 'Legacy battle: original stats; specialties begin next battle.'
                            : active
                                ? `Battle snapshot: ${Number(((stats.armor ?? 0) * 100).toFixed(2))}% armor · ${stats.range} reach · ${battleSeconds(preparation, stats.attackInterval ?? 0)}s reload`
                                : effectDescription('barracks', state.buildings.barracks)}
                    </p>
                    {stats.healBudget ? <p className="mb-2 text-xs">Healing: {Number(((stats.healPerSecond ?? 0) * battleSpeed(preparation.config.rulesVersion)).toFixed(2))} HP/sec · {Number(stats.healBudget.toFixed(2))} HP per healer maximum</p> : null}
                    <dl className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
                        {[
                            ['Health', `${Number(stats.hp.toFixed(2))} HP`],
                            ['Damage', `${Number((unitDamagePerSecond(stats) * battleSpeed(preparation.config.rulesVersion)).toFixed(2))}/sec`],
                            ['Range', stats.range],
                            ['Speed', `${Number((stats.speed * battleSpeed(preparation.config.rulesVersion)).toFixed(2))}/sec`],
                            ['Recruits', `Every ${battleSeconds(preparation, stats.spawnInterval)}s`],
                            ['Castle damage', `${stats.castleMultiplier}×`],
                            ['Armor', `${Number(((stats.armor ?? 0) * 100).toFixed(2))}%`],
                            ['Splash', `${Number(((stats.splash?.fraction ?? 0) * 100).toFixed(2))}%`],
                        ].map(([label, value]) => (
                            <div key={label} className="rounded-lg bg-slate-900 p-2">
                                <dt className="text-[11px] text-slate-400">{label}</dt>
                                <dd className="font-bold">{value}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            ) : <p className="mb-3 text-xs text-slate-300">Choose an available unit to see its stats and assign it here.</p>}
            {active ? <p className="text-xs text-amber-200">Finish or retreat from the battle to change units.</p> : (
                <>
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5" role="group" aria-label="Available units">
                        {owned.map(u => {
                            const assignedElsewhere = state.armySlots.some((id, i) => i !== slot && id === u.id);
                            return (
                                <button
                                    type="button"
                                    key={u.id}
                                    disabled={blocked || !eligibleUnit(state, u.id) || assignedElsewhere}
                                    aria-pressed={candidate === u.id}
                                    onClick={() => void onAssign(u.id)}
                                    className="flex min-h-24 min-w-0 flex-col items-center justify-center rounded-xl border border-slate-500 p-1.5 text-xs enabled:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 aria-pressed:border-sky-300 aria-pressed:bg-sky-900 disabled:grayscale disabled:opacity-40"
                                >
                                    <UnitPortrait id={u.unitId} size={42} equipment={portraitEquipment(state, u.unitId)} />
                                    <span className="mt-1 text-center font-bold leading-tight">{u.name} · L{recruitLevel(state.units[u.id])} · #{owned.indexOf(u) + 1}{assignedElsewhere ? ' · assigned' : ''}</span>
                                </button>
                            );
                        })}
                    </div>
                    {owned.length === 0 && <p className="text-xs text-slate-300">Recruit units in Castle to prepare your army.</p>}
                    {state.armySlots[slot] && (
                        <button type="button" disabled={blocked} onClick={() => void onAssign(null)} className="mt-3 min-h-9 px-2 text-xs text-slate-300 underline disabled:opacity-50">
                            Empty this slot
                        </button>
                    )}
                </>
            )}
        </div>
    );
}

export function ArmyPreparation({ state, preparation, active, blocked, perform }: PreparationProps) {
    const { slot, setSlot, candidate, setCandidate, details, squares, close } = useArmySelection();
    const assignmentPending = useRef(false);
    const owned: OwnedUnit[] = Object.entries(state.units).map(([id, r]) => ({
        ...unitDefinition(r.unitId),
        id,
        unitId: r.unitId
    }));
    const available = owned.filter(u => eligibleUnit(state, u.id) && !state.armySlots.includes(u.id));
    const empty = state.armySlots.indexOf(null);
    const suggest = empty !== -1 && available.length > 0;
    const assign = async (id: string | null) => {
        if (slot === null || active || blocked || assignmentPending.current) {
            return;
        }

        if (id && (!eligibleUnit(state, id) || state.armySlots.some((assigned, index) => assigned === id && index !== slot))) {
            return;
        }

        setCandidate(id);
        if (state.armySlots[slot] === id) {
            return;
        }

        const slots = [...state.armySlots] as ArmySlots;
        slots[slot] = id;
        assignmentPending.current = true;
        try {
            if (await perform({
                type: 'army',
                slots
            }) && id === null) {
                close();
            }
        } finally {
            assignmentPending.current = false;
        }
    };

    return (
        <>
            {suggest && <p role="status" className="mt-2 rounded-xl border border-amber-300/40 bg-amber-300/10 px-2.5 py-2 text-xs text-amber-200">{available.map(u => u.name).join(', ')} available. {active ? 'After this battle, click' : 'Click'} empty square {empty + 1} to assign a unit.</p>}
            {preparation.config.slots.some(Boolean) && <p className="mt-2 text-[11px] text-slate-400">Priority gets a larger share of recruits and Reserve gets a smaller share. The army’s combined recruitment rate stays the same.</p>}
            <div className="mt-2.5 grid grid-cols-5 gap-1.5 sm:gap-2.5">
                {state.armySlots.map((id, index) => {
                    const unit = id ? state.units[id] : null;
                    const stats = preparation.config.slots[index];
                    return (
                        <div key={index} className="min-w-0">
                            <button
                                id={`army-square-${index}`}
                                ref={node => {
                                    squares.current[index] = node;
                                }}
                                type="button"
                                aria-label={`Army slot ${index + 1}: ${owned.find(u => u.id === id)?.name ?? 'Empty'}`}
                                aria-expanded={slot === index}
                                aria-controls="army-slot-details"
                                aria-describedby={stats ? `army-slot-timing-${index}` : undefined}
                                onClick={() => {
                                    setCandidate(id);
                                    setSlot(index);
                                }}
                                className={`flex aspect-[4/5] sm:aspect-square w-full min-w-0 flex-col items-center justify-center rounded-xl sm:rounded-2xl border-2 p-1 sm:p-2 text-[10px] sm:text-xs font-bold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${slot === index ? 'border-sky-300 bg-slate-700' : suggest && index === empty ? 'border-amber-300 bg-amber-300/10 hover:bg-amber-300/20' : 'border-slate-700 bg-slate-800 hover:bg-slate-700'}`}
                            >
                                {unit ? <UnitPortrait id={unit.unitId} size={44} equipment={active ? stats?.equipment : portraitEquipment(state, unit.unitId)} /> : <Plus aria-hidden="true" className="my-2 h-6 w-6 sm:h-8 sm:w-8 text-slate-400" />}
                                <span className="mt-0.5 max-w-full truncate">{owned.find(u => u.id === id)?.name ?? 'Empty'}</span>
                                {unit && <span className="text-[9px] sm:text-[11px] font-semibold text-slate-300">Level {recruitLevel(unit)}</span>}
                            </button>
                            {stats && <p id={`army-slot-timing-${index}`} className="mt-0.5 text-center text-[10px] sm:text-[11px] text-slate-300">Every {battleSeconds(preparation, stats.spawnInterval)}s</p>}
                            {id && (
                                <SlotFocus
                                    index={index}
                                    setting={state.armyFocus?.[index] ?? 'standard'}
                                    disabled={active || blocked}
                                    onChange={setting => void perform({
                                        type: 'army',
                                        focus: {
                                            slot: index,
                                            copyId: id,
                                            setting
                                        }
                                    })}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
            {slot !== null && (
                <SlotDetails
                    state={state}
                    preparation={preparation}
                    slot={slot}
                    candidate={candidate}
                    owned={owned}
                    active={active}
                    blocked={blocked}
                    detailsRef={details}
                    onClose={close}
                    onAssign={assign}
                />
            )}
        </>
    );
}
