import { expect, it } from 'vitest';
import { applyAction, createBattle, newKingdom, parseKingdom, replayBattle, type Battle, type RecruitmentFocus } from '../lib/kingdom/game';
import { executeKingdomCommand, parseKingdomCommand } from '../../supabase/functions/learning/kingdom';
import { seedRoster } from './fixtures/roster';

const SETTINGS = ['reserve', 'standard', 'priority'] as const;
const intervals = (battle: Battle) => battle.config.slots.flatMap(unit => unit ? [unit.spawnInterval] : []);
const totalRate = (timers: number[]) => timers.reduce((total, interval) => total + 1 / interval, 0);
const army = () => {
    const state = newKingdom();
    state.buildings.barracks = 1;
    state.armySlots = ['militia', 'slinger', 'hatchling', 'mangonel', 'herbalist'];
    return seedRoster(state);
};

const focusedArmy = () => ({
    ...army(),
    armyFocus: {
        1: 'priority',
        2: 'priority',
        3: 'priority',
        4: 'reserve'
    } as const
});

it('preserves total recruitment across all five-slot combinations and keeps uniform settings neutral', () => {
    const state = army();
    const base = intervals(createBattle(state));
    for (let combination = 0; combination < SETTINGS.length ** state.armySlots.length; combination++) {
        const settings = state.armySlots.map((_, slot) =>
            SETTINGS[Math.floor(combination / SETTINGS.length ** slot) % SETTINGS.length]);
        state.armyFocus = Object.fromEntries(settings.entries());
        const adjusted = intervals(createBattle(state));
        expect(totalRate(adjusted)).toBeCloseTo(totalRate(base), 12);
        if (new Set(settings).size === 1) {
            expect(adjusted).toEqual(base);
        }
    }
});

it.each(['reserve', 'priority'] as const)('redistributes one %s slot across the other occupied slots', setting => {
    const state = army();
    state.armySlots[4] = null;
    const base = intervals(createBattle(state));
    state.armyFocus = {
        0: setting,
        4: 'priority'
    };
    const adjusted = intervals(createBattle(state));
    const ratios = adjusted.map((interval, slot) => interval / base[slot]);
    expect(totalRate(adjusted)).toBeCloseTo(totalRate(base), 12);
    expect(ratios[0] > 1).toBe(setting === 'reserve');
    expect(ratios.slice(1).every(ratio => (ratio < 1) === (setting === 'reserve'))).toBe(true);
    expect(ratios[1]).toBeCloseTo(ratios[3], 12);
});

const focusCommand = (setting: RecruitmentFocus) => parseKingdomCommand({
    type: 'army',
    focus: {
        slot: 0,
        copyId: 'militia',
        setting
    }
});

it('persists focus and starts and replays with the same adjusted timers', () => {
    const context = {
        state: focusedArmy(),
        generation: 0,
        revision: 0,
        battle_clock: null,
        server_now: '2026-11-29T00:00:00Z'
    };
    const { state } = executeKingdomCommand(context, focusCommand('priority'));
    const saved = parseKingdom(JSON.stringify(state));
    const preview = createBattle(saved);
    const start = {
        type: 'start',
        stage: 1
    } as const;
    const live = applyAction(saved, start);
    const settled = executeKingdomCommand({
        ...context,
        state: saved
    }, start).state;
    expect(saved.armyFocus?.[0]).toBe('priority');
    expect(preview.config.slots[4]!.spawnInterval).toBeGreaterThan(60);
    expect(live.battle!.nextSpawn).toEqual(preview.nextSpawn);
    expect(replayBattle(parseKingdom(JSON.stringify(settled)).battle!).nextSpawn).toEqual(preview.nextSpawn);
    expect(() => applyAction(live, focusCommand('reserve'))).toThrow(/Finish or retreat/);
});

it('rejects invalid settings and stale slot changes and keeps a solo slot at its normal pace', () => {
    const state = army();
    expect(() => parseKingdomCommand({
        type: 'army',
        focus: {
            slot: 0,
            copyId: 'militia',
            setting: 'fast'
        }
    })).toThrow(/Invalid recruitment focus/);
    state.armySlots = [null, 'militia', null, null, null];
    const base = intervals(createBattle(state));
    expect(() => applyAction(state, focusCommand('priority'))).toThrow(/occupied army slot/);
    state.armyFocus = { 1: 'reserve' };
    expect(intervals(createBattle(state))).toEqual(base);
});
