import { useEffect, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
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

    const allSelected = candidates.length > 0 && selected.length === candidates.length;
    const toggleAll = () => setDonors(allSelected ? [] : candidates.map(([id]) => id));
    const run = async (action: Action) => {
        if (!perform || busy || blocked) {
            return;
        }

        setBusy(true);
        setNotice('');
        try {
            if (await perform(action) && action.type === 'merge') {
                setDonors([]);
                setNotice(`Merged ${selected.length} ${selected.length === 1 ? 'copy' : 'copies'} · +${gain} XP · Level ${after.level}.`);
            }
        } finally {
            setBusy(false);
        }
    };

    return (
        <section ref={panel} tabIndex={-1} className="mt-4 scroll-mt-32 rounded-xl border border-amber-300/30 bg-slate-800/90 p-4 text-white space-y-3" aria-label="Merge copies">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h3 className="font-extrabold">Strengthen {unitDefinition(owned.unitId).name} · Level {progress.level}</h3>
                    <p className="mt-0.5 text-xs text-slate-300">{progress.current}/{progress.required} XP toward level {progress.level + 1}</p>
                </div>
                <button
                    type="button"
                    disabled={busy || blocked || !perform}
                    onClick={() => void run({
                        type: 'lock',
                        id: recipient,
                        locked: !owned.locked
                    })}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 px-3 text-xs font-semibold text-amber-200 hover:bg-slate-900 disabled:opacity-40"
                >
                    {owned.locked ? <Unlock aria-hidden="true" className="h-3.5 w-3.5" /> : <Lock aria-hidden="true" className="h-3.5 w-3.5" />}
                    {owned.locked ? 'Unprotect copy' : 'Protect copy from merging'}
                </button>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-950">
                <div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${Math.min(100, Math.round((after.current / after.required) * 100))}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-300">Merging consumes selected spare copies and transfers their XP. The unit keeps its tier.</p>
                {candidates.length > 1 && (
                    <button type="button" disabled={busy || blocked} onClick={toggleAll} className="text-xs font-bold text-amber-200 underline hover:text-amber-100">
                        {allSelected ? 'Clear selection' : `Select all ${candidates.length} spares`}
                    </button>
                )}
            </div>
            <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2">
                {candidates.map(([id, r]) => (
                    <label key={id} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border p-2.5 text-xs transition-colors ${donors.includes(id) ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/10 bg-slate-900/60 hover:bg-slate-900'}`}>
                        <input
                            type="checkbox"
                            disabled={busy || blocked}
                            checked={donors.includes(id)}
                            onChange={e => setDonors(e.target.checked ? [...donors, id] : donors.filter(d => d !== id))}
                        />
                        <span>{unitDefinition(r.unitId).name} · #{copyNumber(state, id)} · Level {recruitLevel(r)} · <strong className="text-amber-200">+{copyXP(r)} XP</strong></span>
                    </label>
                ))}
            </div>
            {!candidates.length && <p className="text-xs text-slate-400">No unprotected spare copies of this class. Equip your first army before merging extras.</p>}
            {selected.length > 0 && (
                <p className="rounded-lg border border-amber-300/30 bg-amber-300/10 px-3 py-2 text-xs font-semibold text-amber-200">
                    Consume {selected.length} copies → +{gain} XP · Level {progress.level} → {after.level} · {after.current}/{after.required} XP.
                </p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                    type="button"
                    disabled={!selected.length || busy || blocked || !perform}
                    onClick={() => void run({
                        type: 'merge',
                        recipient,
                        donors: selected.map(([id]) => id)
                    })}
                    className="min-h-10 rounded-xl bg-amber-300 px-4 text-xs font-extrabold text-slate-950 hover:bg-amber-200 disabled:opacity-40"
                >
                    {busy ? 'Saving…' : `Consume ${selected.length} selected copies & merge`}
                </button>
                {onClose && (
                    <button type="button" disabled={busy} onClick={onClose} className="min-h-10 px-3 text-xs font-semibold text-slate-300 underline hover:text-white">
                        {notice ? 'Done' : 'Cancel review'}
                    </button>
                )}
            </div>
            {notice && <p role="status" className="text-xs font-semibold text-emerald-300">{notice}</p>}
        </section>
    );
}
