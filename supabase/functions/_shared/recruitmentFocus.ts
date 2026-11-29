import balance from './game-balance.json' with { type: 'json' };

const WEIGHTS = {
    reserve: .75,
    standard: 1,
    priority: 1.25
} as const;

export type RecruitmentFocus = keyof typeof WEIGHTS;
export type ArmyFocus = Partial<Record<number, RecruitmentFocus>>;
export type ArmyFocusChange = {
    slot: number;
    copyId: string;
    setting: RecruitmentFocus;
};

export const MAX_FOCUS_INTERVAL_FACTOR = WEIGHTS.priority / WEIGHTS.reserve;

export function isRecruitmentFocus(value: unknown): value is RecruitmentFocus {
    return value === 'reserve' || value === 'standard' || value === 'priority';
}

function isArmySlot(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < balance.battle.armySlots;
}

export function isArmyFocusChange(value: unknown): value is ArmyFocusChange {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const change = value as Record<string, unknown>;
    return isArmySlot(change.slot) && typeof change.copyId === 'string' && isRecruitmentFocus(change.setting);
}

export function validArmyFocus(value: unknown): boolean {
    return value === undefined || (!!value && typeof value === 'object' && !Array.isArray(value)
        && Object.entries(value).every(([slot, setting]) =>
            String(Number(slot)) === slot && isArmySlot(Number(slot)) && isRecruitmentFocus(setting)));
}

export function focusRecruitment<T extends { spawnInterval: number }>(slots: (T | null)[], focus?: ArmyFocus): (T | null)[] {
    if (!focus) {
        return slots;
    }

    const weights = slots.map((_, slot) => WEIGHTS[focus[slot] ?? 'standard']);
    if (new Set(weights.filter((_, slot) => slots[slot] !== null)).size <= 1) {
        return slots;
    }

    const totalRate = slots.reduce((sum, unit) => unit ? sum + 1 / unit.spawnInterval : sum, 0);
    const weightedRate = slots.reduce((sum, unit, slot) => unit ? sum + weights[slot] / unit.spawnInterval : sum, 0);
    return slots.map((unit, slot) => unit && {
        ...unit,
        spawnInterval: unit.spawnInterval * weightedRate / (totalRate * weights[slot])
    });
}
