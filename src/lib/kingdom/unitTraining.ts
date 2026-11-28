import { eligibleUnit, innateXP, unitDefinition, xpProgress, type Kingdom } from './game';

type Copy = [string, Kingdom['units'][string]];

export const copyXP = (unit: Copy[1]) => innateXP(unit.unitId) + unit.investedXP;
export const copyNumber = (state: Kingdom, id: string) => Object.keys(state.units).indexOf(id) + 1;

export function mergeDonors(state: Kingdom, recipient: string): Copy[] {
    const owned = state.units[recipient];
    if (!owned) {
        return [];
    }

    const family = unitDefinition(owned.unitId).unitClass;
    return Object.entries(state.units).filter(([id, unit]) => id !== recipient && !unit.locked
        && !state.armySlots.includes(id) && unitDefinition(unit.unitId).unitClass === family);
}

function donorsForNextLevel(candidates: Copy[], missing: number) {
    let xp = 0;
    const donors = [];
    for (const [id, unit] of candidates) {
        donors.push(id);
        xp += copyXP(unit);
        if (xp >= missing) {
            break;
        }
    }

    return {
        donors,
        xp
    };
}

function suggestedTraining(state: Kingdom, recipient: string) {
    const owned = state.units[recipient];
    const definition = unitDefinition(owned.unitId);
    const candidates = mergeDonors(state, recipient).filter(([, unit]) => unitDefinition(unit.unitId).tier <= definition.tier)
        .sort(([, a], [, b]) => copyXP(a) - copyXP(b));
    const before = xpProgress(owned);
    const { donors, xp } = donorsForNextLevel(candidates, before.required - before.current);
    const after = xpProgress({
        ...owned,
        investedXP: owned.investedXP + xp
    });
    return {
        recipient,
        donors,
        name: definition.name,
        before,
        after,
        xp
    };
}

function reserveRecipients(state: Kingdom, equipped: string[]) {
    const best = new Map<string, Copy>();
    for (const [id, unit] of Object.entries(state.units)) {
        if (equipped.includes(id)) {
            continue;
        }

        const { unitClass, tier } = unitDefinition(unit.unitId);
        const previous = best.get(unitClass)?.[1];
        const previousTier = previous ? unitDefinition(previous.unitId).tier : 0;
        if (tier > previousTier || previous && tier === previousTier && unit.investedXP > previous.investedXP) {
            best.set(unitClass, [id, unit]);
        }
    }

    return Array.from(best.values(), ([id]) => id);
}

export function trainingSuggestion(state: Kingdom, equippedOnly = false) {
    const equipped = state.armySlots.filter((id): id is string => id !== null && !!state.units[id]);
    const candidates = equippedOnly ? equipped : [...equipped, ...reserveRecipients(state, equipped)];
    const suggestions = candidates.map(id => suggestedTraining(state, id)).filter(suggestion => suggestion.donors.length > 0);
    return suggestions.find(suggestion => suggestion.after.level > suggestion.before.level) ?? suggestions[0];
}

export function spareForOpenSlot(state: Kingdom, preferred: string[]) {
    if (!state.armySlots.includes(null) || state.battle && !state.battle.result) {
        return undefined;
    }

    return [...preferred, ...Object.keys(state.units)].find(id => eligibleUnit(state, id) && !state.armySlots.includes(id));
}
