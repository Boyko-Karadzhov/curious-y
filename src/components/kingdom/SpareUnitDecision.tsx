import { useState } from 'react';
import { unitDefinition, type Action, type ArmySlots, type Kingdom } from '../../lib/kingdom/game';
import { copyNumber, spareForOpenSlot, trainingSuggestion } from '../../lib/kingdom/unitTraining';
import { UnitMergeEditor } from './UnitMergeEditor';

type Props = {
    state: Kingdom;
    perform: (action: Action) => Promise<boolean>;
    blocked: boolean;
};
type Suggestion = NonNullable<ReturnType<typeof trainingSuggestion>>;

const primary = 'min-h-11 rounded-lg bg-amber-300 px-3 text-sm font-bold text-amber-950 hover:bg-amber-200 disabled:opacity-50';
const secondary = 'min-h-11 rounded-lg border border-amber-800/30 px-3 text-sm font-semibold hover:bg-amber-100 disabled:opacity-50';

function useEquipSpare({ state, perform, blocked }: Props) {
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const equip = async (id: string) => {
        const slots: ArmySlots = [...state.armySlots];
        const open = slots.indexOf(null);
        if (open < 0 || saving || blocked) {
            return;
        }

        slots[open] = id;
        setSaving(true);
        try {
            if (await perform({
                type: 'army',
                slots
            })) {
                setNotice(`Equipped ${unitDefinition(state.units[id].unitId).name} in slot ${open + 1}.`);
            }
        } finally {
            setSaving(false);
        }
    };

    return {
        equip,
        saving,
        notice
    };
}

function useDeferredTraining() {
    const key = 'curious_y_deferred_training';
    const [kept, setKept] = useState(() => {
        try {
            return sessionStorage.getItem(key) ?? '';
        } catch {
            return '';
        }
    });
    const defer = (fingerprint: string) => {
        setKept(fingerprint);
        try {
            sessionStorage.setItem(key, fingerprint);
        } catch { /* The decision still lasts while this panel is open. */ }
    };

    return {
        kept,
        defer
    };
}

function trainingPreview(state: Kingdom, suggestion: Suggestion) {
    const count = suggestion.donors.length;
    const outcome = suggestion.after.level > suggestion.before.level
        ? `Level ${suggestion.before.level} → ${suggestion.after.level}`
        : `${suggestion.after.current}/${suggestion.after.required} XP toward level ${suggestion.before.level + 1}`;
    return `Train ${suggestion.name} #${copyNumber(state, suggestion.recipient)} using ${count} spare ${count === 1 ? 'copy' : 'copies'}. ${outcome} (+${suggestion.xp} XP).`;
}

export function SpareUnitDecision(props: Props) {
    const { state, perform, blocked } = props;
    const [review, setReview] = useState<Suggestion>();
    const { kept, defer } = useDeferredTraining();
    const { equip, saving, notice } = useEquipSpare(props);
    const suggestion = trainingSuggestion(state);
    const fingerprint = suggestion && [state.recruitCount.barracks, suggestion.recipient, suggestion.before.level, ...suggestion.donors].join(':');
    const spare = suggestion && spareForOpenSlot(state, [suggestion.recipient, ...suggestion.donors]);
    if ((!suggestion && !review && !notice) || blocked && !review) {
        return null;
    }

    return <section aria-label="Spare unit decision" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
        <h3 className="font-bold">Put spare copies to work</h3>
        {notice && <p role="status" className="mt-1 text-sm">{notice}</p>}
        {review ? <UnitMergeEditor state={state} recipient={review.recipient} initialDonors={review.donors} perform={perform} blocked={blocked} onClose={() => setReview(undefined)} /> : suggestion && <>
            {kept === fingerprint ? <button type="button" className={secondary} onClick={() => defer('')}>Revisit spare copies</button> : <>
                <p className="mt-1 text-sm">{trainingPreview(state, suggestion)}</p>
                {!state.armySlots.includes(suggestion.recipient) && <p className="mt-1 text-sm">This unit needs an army slot to join the next battle.</p>}
                {spare && <p className="mt-1 text-sm">An open army slot can field another copy, with its own deployments.</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={saving} className={spare ? secondary : primary} onClick={() => setReview(suggestion)}>Review training</button>
                    {spare && <button type="button" disabled={saving} className={primary} onClick={() => void equip(spare)}>{saving ? 'Equipping…' : `Equip ${unitDefinition(state.units[spare].unitId).name} #${copyNumber(state, spare)}`}</button>}
                    <button type="button" disabled={saving} className={secondary} onClick={() => defer(fingerprint ?? '')}>Keep for later</button>
                </div>
            </>}
        </>}
    </section>;
}
