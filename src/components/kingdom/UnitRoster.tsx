import { useState } from 'react';
import { UnitMergeEditor } from './UnitMergeEditor';
import { SpareUnitDecision } from './SpareUnitDecision';
import { copyNumber } from '../../lib/kingdom/unitTraining';
import { unitCollectionActions } from '../../lib/kingdom/availability';
import { AvailableActionIndicator } from './AvailableActionIndicator';
import { UnitPortrait, portraitEquipment } from './UnitPortrait';
import { Action, Kingdom, UNITS, unitDefinition, recruitLevel } from '../../lib/kingdom/game';

export function UnitRoster({ state, perform, blocked = false }: {
    state: Kingdom;
    perform?: (action: Action) => Promise<boolean>;
    blocked?: boolean
}) {
    const [selection, select] = useState<{
        id: string;
        visit: number
    }>();
    const recipient = selection?.id ?? '';
    const copies = Object.entries(state.units).sort(([a, unitA], [b, unitB]) =>
        Number(state.armySlots.includes(b)) - Number(state.armySlots.includes(a))
        || unitDefinition(unitA.unitId).name.localeCompare(unitDefinition(unitB.unitId).name));
    const actions = blocked ? new Map<string, string>() : unitCollectionActions(state);
    return <section className="rounded-2xl bg-slate-900 p-5 text-white" aria-label="Unit collection">
        <h2 className="text-lg font-bold">Unit collection · {state.discovered.length}/{UNITS.length} types · {copies.length} copies</h2>
        <p className="mt-2 text-sm text-slate-300">Keep duplicates to fill multiple army slots, or merge spare copies of the same class into a chosen unit. Equipped and locked copies cannot be consumed. Battle losses never consume your roster.</p>
        {!state.units[recipient] && perform && <SpareUnitDecision state={state} blocked={blocked} perform={perform} />}
        <div role="group" aria-label="Owned copies" className="mt-4 grid max-h-96 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-5">{copies.map(([id, r]) => <button key={id} type="button" aria-pressed={recipient === id} aria-description={actions.get(id)} onClick={() => {
            select({
                id,
                visit: (selection?.visit ?? 0) + 1
            });
        }} className="flex min-h-28 flex-col items-center rounded-xl border border-slate-600 p-2 text-sm aria-pressed:border-amber-300">
            <UnitPortrait id={r.unitId} size={48} equipment={portraitEquipment(state, r.unitId)} /><strong>{unitDefinition(r.unitId).name} · #{copyNumber(state, id)}</strong><span>Tier {unitDefinition(r.unitId).tier} · Level {recruitLevel(r)}</span><span className="text-xs text-sky-200">{state.armySlots.includes(id) ? 'Equipped' : r.locked ? 'Protected' : 'Available'}</span>{actions.has(id) && <AvailableActionIndicator label={actions.get(id)!} />}
        </button>)}</div>
        {!copies.length && <p className="mt-4">Recruit your first pack at the Recruitment Hall.</p>}
        {state.units[recipient] && <UnitMergeEditor key={`${recipient}:${selection?.visit}`} state={state} recipient={recipient} perform={perform} blocked={blocked} onClose={() => select(undefined)} />}
        <details className="mt-4 text-sm"><summary className="min-h-11 cursor-pointer py-3">Discovery album · {state.discovered.length}/{UNITS.length}</summary><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{UNITS.map(u => <div key={u.id} className={`rounded-lg bg-slate-800 p-2 text-center ${state.discovered.includes(u.id) ? '' : 'opacity-40'}`}><UnitPortrait id={u.id} size={40} /><p>{u.name}</p><small>Tier {u.tier} · {state.discovered.includes(u.id) ? 'Discovered' : 'Undiscovered'}</small></div>)}</div></details>
    </section>;
}
