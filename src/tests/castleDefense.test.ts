import { expect, it } from 'vitest';
import { advanceBattle, createBattle, newKingdom, parseKingdom, replayBattle, type UnitId } from '../lib/kingdom/game';
import { battleLoadoutChanged } from '../lib/kingdom/battleDebrief';

function watchtowerArmy() {
    const state = newKingdom();
    const units: UnitId[] = ['militia', 'militia', 'slinger', 'hatchling', 'ballista'];
    state.castle = 2;
    state.buildings.barracks = 1;
    state.buildings.watchtower = 1;
    units.forEach((unitId, index) => {
        const id = `copy-${index}`;
        state.units[id] = {
            unitId,
            investedXP: 0,
            locked: false
        };
        state.armySlots[index] = id;
    });
    return state;
}

it('turns a breached wall into a win and replays the same six volleys across reload', () => {
    const state = watchtowerArmy();
    const start = createBattle(state, 10);
    const withoutTower = structuredClone(start);
    withoutTower.config.castleDefense!.player = 0;
    expect(advanceBattle(withoutTower, 1800).result).toBe('defeat');
    const firstRun = advanceBattle(start, 1800);
    const resumed = parseKingdom(JSON.stringify({
        ...state,
        battle: advanceBattle(start, 800)
    })).battle!;
    expect(firstRun.result).toBe('victory');
    expect(firstRun.playerHp).toBeLessThan(firstRun.playerMaxHp);
    expect(firstRun.castleVolleys?.player?.count).toBe(6);
    expect(advanceBattle(resumed, 1800)).toEqual(firstRun);
    expect(advanceBattle(replayBattle(firstRun), 1800)).toEqual(firstRun);
});

it('introduces the enemy volley in chapter two and carries over existing Treasury levels', () => {
    const state = watchtowerArmy();
    const { watchtower, ...buildings } = state.buildings;
    const loaded = parseKingdom(JSON.stringify({
        ...state,
        buildings: {
            ...buildings,
            treasury: watchtower
        }
    }));
    expect(loaded.buildings).toEqual(state.buildings);
    expect(createBattle(loaded, 10).config.castleDefense?.enemy).toBe(0);
    expect(createBattle(loaded, 11).config.castleDefense?.enemy).toBe(54);
});

it('recognizes a Watchtower purchase as a new loadout for the next attempt', () => {
    const state = watchtowerArmy();
    const original = createBattle(state, 10);
    expect(battleLoadoutChanged(state, original)).toBe(false);
    state.buildings.watchtower = 2;
    expect(battleLoadoutChanged(state, original)).toBe(true);
    expect(original.config.castleDefense?.player).toBe(90);
});
