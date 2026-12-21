import { useState } from 'react';
import { UnitMergeEditor } from './UnitMergeEditor';
import { SpareUnitDecision } from './SpareUnitDecision';
import { copyNumber } from '../../lib/kingdom/unitTraining';
import { unitCollectionActions } from '../../lib/kingdom/availability';
import { AvailableActionIndicator } from './AvailableActionIndicator';
import { UnitPortrait, portraitEquipment } from './UnitPortrait';
import { Action, Kingdom, UNITS, unitDefinition, recruitLevel } from '../../lib/kingdom/game';
import { HelpTip } from '../common/HelpTip';

function statusBadge(equipped: boolean, locked: boolean) {
    if (equipped) {
        return {
            label: 'Equipped',
            classes: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
        };
    }

    if (locked) {
        return {
            label: 'Protected',
            classes: 'bg-amber-500/20 text-amber-200 border-amber-400/30'
        };
    }

    return {
        label: 'Available',
        classes: 'bg-slate-800 text-slate-300 border-slate-700'
    };
}

export function UnitRoster({ state, perform, blocked = false }: {
    state: Kingdom;
    perform?: (action: Action) => Promise<boolean>;
    blocked?: boolean;
}) {
    const [selection, select] = useState<{
        id: string;
        visit: number;
    }>();
    const recipient = selection?.id ?? '';
    const copies = Object.entries(state.units).sort(([a, unitA], [b, unitB]) =>
        Number(state.armySlots.includes(b)) - Number(state.armySlots.includes(a))
        || unitDefinition(unitA.unitId).name.localeCompare(unitDefinition(unitB.unitId).name));
    const actions = blocked ? new Map<string, string>() : unitCollectionActions(state);

    return (
        <section className="rounded-2xl border border-white/10 bg-slate-900/95 p-3 sm:p-4 text-white" aria-label="Unit collection">
            <div className="flex items-center justify-between gap-2">
                <div>
                    <h2 className="text-sm sm:text-base font-extrabold">
                        Unit collection <span className="font-semibold text-slate-400">· {state.discovered.length}/{UNITS.length} types · {copies.length} copies</span>
                    </h2>
                    <p className="text-[11px] text-slate-400">Select any unit to train it with spare copies or protect it from merging.</p>
                </div>
                <HelpTip label="About unit collection and merging">
                    <p>Keep duplicates to fill multiple army slots, or merge spare copies of the same class into a chosen unit.</p>
                    <p>Equipped and locked copies cannot be consumed. Battle losses never consume your roster.</p>
                </HelpTip>
            </div>
            {!state.units[recipient] && perform && <SpareUnitDecision state={state} blocked={blocked} perform={perform} />}
            <div role="group" aria-label="Owned copies" className="mt-3 grid max-h-72 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5">
                {copies.map(([id, r]) => {
                    const spec = unitDefinition(r.unitId);
                    const badge = statusBadge(state.armySlots.includes(id), r.locked);
                    const action = actions.get(id);
                    return (
                        <button
                            key={id}
                            type="button"
                            aria-pressed={recipient === id}
                            aria-description={action}
                            onClick={() => select({
                                id,
                                visit: (selection?.visit ?? 0) + 1
                            })}
                            className={`relative flex min-h-24 flex-col items-center justify-between rounded-xl border p-2 text-xs transition-colors cursor-pointer ${recipient === id ? 'border-amber-300 bg-slate-800 ring-1 ring-amber-300/40' : action ? 'border-amber-300/40 bg-slate-950/70 hover:bg-slate-800/80' : 'border-white/10 bg-slate-950/50 hover:bg-slate-800/70'}`}
                        >
                            {action && (
                                <span className="absolute right-1.5 top-1.5">
                                    <AvailableActionIndicator label={action} />
                                </span>
                            )}
                            <UnitPortrait id={r.unitId} size={40} equipment={portraitEquipment(state, r.unitId)} />
                            <strong className="mt-1 text-center text-[11px] font-bold text-white leading-tight">{spec.name} · #{copyNumber(state, id)}</strong>
                            <span className="text-[10px] text-slate-300">Tier {spec.tier} · Lv {recruitLevel(r)}</span>
                            <span className={`mt-1 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${badge.classes}`}>{badge.label}</span>
                        </button>
                    );
                })}
            </div>
            {!copies.length && <p className="mt-2.5 text-xs text-slate-400">Recruit your first pack at the Recruitment Hall in Castle.</p>}
            {state.units[recipient] && (
                <UnitMergeEditor
                    key={`${recipient}:${selection?.visit}`}
                    state={state}
                    recipient={recipient}
                    perform={perform}
                    blocked={blocked}
                    onClose={() => select(undefined)}
                />
            )}
            <details className="mt-3 border-t border-white/10 pt-1.5 text-xs">
                <summary className="min-h-8 cursor-pointer py-1.5 font-bold text-slate-300 hover:text-white">
                    Discovery album · {state.discovered.length}/{UNITS.length}
                </summary>
                <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {UNITS.map(u => (
                        <div key={u.id} className={`rounded-xl border border-white/5 bg-slate-950/60 p-1.5 text-center ${state.discovered.includes(u.id) ? '' : 'opacity-40 grayscale'}`}>
                            <UnitPortrait id={u.id} size={36} />
                            <p className="mt-1 text-[11px] font-semibold text-slate-100">{u.name}</p>
                            <small className="text-[10px] text-slate-400">Tier {u.tier} · {state.discovered.includes(u.id) ? 'Discovered' : 'Undiscovered'}</small>
                        </div>
                    ))}
                </div>
            </details>
        </section>
    );
}
