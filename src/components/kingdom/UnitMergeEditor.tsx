import { useEffect, useRef, useState } from 'react';
import { unitDefinition, recruitLevel, xpProgress, type Action, type Kingdom } from '../../lib/kingdom/game';
import { copyNumber, copyXP, mergeDonors } from '../../lib/kingdom/unitTraining';

function mergePreview(state: Kingdom, recipient: string, donors: string[]) {
    const owned = state.units[recipient];
    const candidates = mergeDonors(state, recipient);
    const selected = candidates.filter(([id]) => donors.includes(id));
    const gain = selected.reduce((xp, [, r]) => xp + copyXP(r), 0);
    const progress = owned ? xpProgress(owned) : null;
    const after = owned ? xpProgress({
        ...owned,
        investedXP: owned.investedXP + gain
    }) : null;
    return {
        owned,
        candidates,
        selected,
        gain,
        progress,
        after
    };
}

export function UnitMergeEditor({ state, recipient, initialDonors = [], perform, blocked, onClose }: {
    state: Kingdom;
    recipient: string;
    initialDonors?: string[];
    perform?: (action: Action) => Promise<boolean>;
    blocked: boolean;
    onClose?: () => void;
}) {
    const [donors, setDonors] = useState(initialDonors);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const panel = useRef<HTMLElement>(null);
    const { owned, candidates, selected, gain, progress, after } = mergePreview(state, recipient, donors);
    useEffect(() => {
        panel.current?.focus();
    }, []);
    if (!owned || !progress || !after) {
        return onClose ? <button type="button" onClick={onClose}>Back to spare copies</button> : null;
    }

    const run = async (action: Action) => {
        if (!perform || busy || blocked) {
            return;
        }

        setBusy(true); setNotice('');
        try {
            if (await perform(action) && action.type === 'merge') {
                setDonors([]); setNotice(`Merged ${selected.length} ${selected.length === 1 ? 'copy' : 'copies'} · +${gain} XP · Level ${after.level}.`);
            }
        } finally {
            setBusy(false);
        }
    };

    return <section ref={panel} tabIndex={-1} className="mt-4 scroll-mt-40 rounded-xl bg-slate-800 p-4 text-white" aria-label="Merge copies">
        <h3 className="font-bold">Strengthen {unitDefinition(owned.unitId).name} · Level {progress.level}</h3>
        <p className="mt-1 text-sm">{progress.current}/{progress.required} XP toward level {progress.level + 1}</p>
        <button type="button" disabled={busy || blocked || !perform} onClick={() => void run({
            type: 'lock',
            id: recipient,
            locked: !owned.locked
        })} className="min-h-11 text-sm text-amber-200 underline">{owned.locked ? 'Unprotect copy' : 'Protect copy from merging'}</button>
        <p className="text-sm">Merging uses up the selected copies and transfers their XP to this unit. The unit keeps its tier.</p>
        <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">{candidates.map(([id,r]) => <label key={id} className="flex min-h-11 items-center gap-2 rounded-lg border border-slate-600 p-2 text-sm"><input type="checkbox" disabled={busy || blocked} checked={donors.includes(id)} onChange={e => setDonors(e.target.checked ? [...donors,id] : donors.filter(d => d !== id))} /><span>{unitDefinition(r.unitId).name} · #{copyNumber(state, id)} · Level {recruitLevel(r)} · +{copyXP(r)} XP</span></label>)}</div>
        {!candidates.length && <p className="mt-2 text-sm text-slate-400">No unprotected spare copies of this class. Equip your first army before merging extras.</p>}
        {selected.length > 0 && <p className="mt-3 text-sm text-amber-200">Consume {selected.length} copies → +{gain} XP · Level {progress.level} → {after.level} · {after.current}/{after.required} XP.</p>}
        <button type="button" disabled={!selected.length || busy || blocked || !perform} onClick={() => void run({
            type: 'merge',
            recipient,
            donors: selected.map(([id]) => id)
        })} className="mt-3 min-h-11 rounded-lg bg-amber-300 px-4 font-bold text-slate-950 disabled:opacity-40">{busy ? 'Saving…' : `Consume ${selected.length} selected copies & merge`}</button>
        {onClose && <button type="button" disabled={busy} onClick={onClose} className="ml-3 min-h-11 px-2 text-sm font-semibold underline">{notice ? 'Done' : 'Cancel review'}</button>}
        <p role="status" className="mt-2 text-sm text-emerald-300">{notice}</p>
    </section>;
}
