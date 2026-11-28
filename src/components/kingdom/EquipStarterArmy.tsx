import { useState } from 'react';
import { eligibleUnit, type Action, type ArmySlots, type Kingdom } from '../../lib/kingdom/game';

function starterArmy(state: Kingdom): ArmySlots | null {
    if (state.cleared || state.battle || state.recruitCount.barracks !== 1 || state.armySlots.some(Boolean)) {
        return null;
    }

    const owned = Object.entries(state.units);
    const [militia, slinger, hatchling] = ['militia', 'slinger', 'hatchling'].map(unitId =>
        owned.find(([id, unit]) => unit.unitId === unitId && eligibleUnit(state, id))?.[0]);
    return militia && slinger && hatchling ? [militia, slinger, hatchling, null, null] : null;
}

export function EquipStarterArmy({ state, blocked, perform, onEquipped }: {
    state: Kingdom;
    blocked: boolean;
    perform: (action: Action) => Promise<boolean>;
    onEquipped?: () => void;
}) {
    const [saving, setSaving] = useState(false);
    const slots = starterArmy(state);
    if (!slots) {
        return null;
    }

    const equip = async () => {
        setSaving(true);
        try {
            if (await perform({
                type: 'army',
                slots
            })) {
                onEquipped?.();
            }
        } finally {
            setSaving(false);
        }
    };

    return <button type="button" disabled={blocked || saving} onClick={() => void equip()} className="min-h-11 w-full rounded-xl bg-amber-300 px-4 text-sm font-bold text-amber-950 hover:bg-amber-200 disabled:opacity-50">{saving ? 'Equipping…' : 'Equip starter army'}</button>;
}
