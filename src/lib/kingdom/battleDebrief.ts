import { advanceBattle, availableProduction, battleSeconds, createBattle, eligibleUnit, FOOD_PER_FARM_LEVEL, replayBattle, recruitmentCost, tradeCost, unitDefinition, upgradeStatus, type ArmySlots, type Battle, type BuildingCost, type Fighter, type Kingdom } from './game';
import { classDamageMultiplier } from '../../../supabase/functions/_shared/units';
import { trainingSuggestion } from './unitTraining';

export function battleOutcome(battle: Battle) {
    return {
        stage: battle.stage,
        duration: battleSeconds(battle, battle.elapsed),
        damage: Math.round(battle.enemyMaxHp - battle.enemyHp)
    };
}

export type BattleOutcome = ReturnType<typeof battleOutcome>;

export function battleChange(current: BattleOutcome, previous?: BattleOutcome) {
    if (current.stage !== previous?.stage) {
        return null;
    }

    const damage = current.damage - previous.damage;
    return damage > 0 ? `${damage} more damage to the enemy Keep than last attempt.` : null;
}

export function battleLoadoutChanged(state: Kingdom, battle: Battle) {
    const next = createBattle(state, battle.stage);
    return next.playerMaxHp !== battle.playerMaxHp || serializeSlots(next.config.slots) !== serializeSlots(battle.config.slots)
        || next.config.castleDefense?.player !== battle.config.castleDefense?.player
        || next.config.rulesVersion !== battle.config.rulesVersion;
}

function serializeSlots(slots: Battle['config']['slots']) {
    return JSON.stringify(slots, (_key, value: unknown) => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
            return value;
        }

        // PostgreSQL's JSONB representation can reorder the frozen stat keys.
        return Object.fromEntries(Object.keys(value).sort().map(key => [key, (value as Record<string, unknown>)[key]]));
    });
}

function furthestAlly(fighters: readonly Fighter[]) {
    return fighters.reduce<Fighter | undefined>((furthest, fighter) =>
        fighter.side === 'player' && (!furthest || fighter.x > furthest.x) ? fighter : furthest, undefined);
}

function blockingEnemy(fighters: readonly Fighter[], ally: Fighter) {
    return fighters.reduce<Fighter | undefined>((closest, fighter) =>
        fighter.side === 'enemy' && Math.abs(fighter.x - ally.x) <= Math.max(ally.range, fighter.range) + 2
        && (!closest || Math.abs(fighter.x - ally.x) < Math.abs(closest.x - ally.x)) ? fighter : closest, undefined);
}

export function battleFrontline(battle: Battle) {
    const furthest = {
        distance: 5,
        enemy: undefined as Fighter | undefined
    };
    advanceBattle(replayBattle(battle), Math.round(battle.elapsed / battle.config.stepSeconds), current => {
        const ally = furthestAlly(current.fighters);
        if (ally && ally.x >= furthest.distance) {
            furthest.distance = ally.x;
            furthest.enemy = blockingEnemy(current.fighters, ally) ?? furthest.enemy;
        }
    });
    return {
        progress: Math.max(0, Math.min(100, Math.round((furthest.distance - 5) / 90 * 100))),
        enemy: furthest.enemy?.kind,
    };
}

type Improvement = {
    label: string;
    reason: string;
    destination: 'army' | 'farm' | 'barracks' | 'collect' | 'learn' | 'roster' | 'application' | 'market';
    slots?: ArmySlots;
    cost?: BuildingCost;
};

function classOf(unitId: Parameters<typeof unitDefinition>[0]) {
    return unitDefinition(unitId).unitClass;
}

function recruitImprovement(state: Kingdom): Improvement | undefined {
    if (state.food >= (recruitmentCost('barracks').Food ?? 0)) {
        return {
            label: 'Recruit reinforcements',
            reason: 'You have Food for another pack.',
            destination: 'barracks'
        };
    }

    if (availableProduction(state).food > 0) {
        return {
            label: 'Collect Food for recruits',
            reason: 'Your Farm has a harvest ready.',
            destination: 'collect'
        };
    }

    if (!state.buildings.farm) {
        const { ready, cost } = upgradeStatus(state, {
            type: 'building',
            id: 'farm'
        });
        return ready ? {
            label: 'Build Farm',
            cost,
            reason: `The first harvest gives you ${FOOD_PER_FARM_LEVEL} Food, enough for one recruitment pack.`,
            destination: 'farm'
        }
            : {
                label: 'Learn Life for the Farm',
                reason: 'Build a Farm for an immediate recruitment pack and daily Food.',
                destination: 'learn'
            };
    }

    return undefined;
}

function equipImprovement(state: Kingdom, spare: [string, Kingdom['units'][string]][], enemy?: Fighter['kind']): Improvement | undefined {
    const catapult = spare.find(([, unit]) => unit.unitId === 'catapult');
    if (catapult && state.cleared < 10) {
        return swapAdvice(state, catapult, 'The Catapult can hit grouped defenders and deal extra damage to the Keep.');
    }

    const emptySlots = state.armySlots.filter(id => id === null).length;
    if (spare.length && emptySlots) {
        const fillable = Math.min(spare.length, emptySlots);
        return {
            label: fillable === 1 ? 'Fill an empty slot' : `Fill ${fillable} empty slots`,
            reason: 'Every filled slot deploys reinforcements automatically.',
            destination: 'army',
            slots: fillReinforcements(state.armySlots, spare)
        };
    }

    const counter = enemy && spare.find(([, unit]) => classDamageMultiplier(unit.unitId, enemy) > 1
        && !state.armySlots.some(id => id && classOf(state.units[id].unitId) === classOf(unit.unitId)));
    return counter && enemy ? swapAdvice(state, counter, `${unitDefinition(counter[1].unitId).name} deals extra damage to ${unitDefinition(enemy).name}.`) : undefined;
}

function fillReinforcements(current: ArmySlots, spare: [string, Kingdom['units'][string]][]): ArmySlots {
    const available = spare.map(([id]) => id);
    return current.map(id => id ?? available.shift() ?? null) as ArmySlots;
}

function swapAdvice(state: Kingdom, [copy, unit]: [string, Kingdom['units'][string]], reason: string): Improvement {
    return {
        label: `Equip ${unitDefinition(unit.unitId).name}`,
        reason,
        destination: 'army',
        slots: equipReinforcement(state, copy)
    };
}

function reinforcementSlot(state: Kingdom) {
    const empty = state.armySlots.indexOf(null);
    if (empty !== -1) {
        return empty;
    }

    const replaced = state.armySlots.map((id, slot) => ({
        slot,
        unit: id ? state.units[id] : undefined
    }))
        .sort((a, b) => Number(b.unit?.unitId === 'medic') - Number(a.unit?.unitId === 'medic') ||
            (a.unit?.investedXP ?? 0) - (b.unit?.investedXP ?? 0) || b.slot - a.slot)[0];
    return replaced.slot;
}

export function equipReinforcement(state: Kingdom, id: string, slot = reinforcementSlot(state)): ArmySlots {
    const slots = [...state.armySlots] as ArmySlots;
    slots[slot] = id;
    return slots;
}

function trainingImprovement(state: Kingdom): Improvement | undefined {
    const training = trainingSuggestion(state, true);
    if (training && training.after.level > training.before.level) {
        return {
            label: `Train ${training.name}`,
            reason: `${training.donors.length} spare copies will raise your ${training.name} to level ${training.after.level}.`,
            destination: 'roster'
        };
    }
}

export function battleImprovement(state: Kingdom, enemy?: Fighter['kind'], application = false): Improvement {
    const spare = Object.entries(state.units).filter(([id]) => eligibleUnit(state, id) && !state.armySlots.includes(id));
    return equipImprovement(state, spare, enemy) ?? (application ? {
        label: 'Earn a Catapult',
        reason: 'Apply an idea you learned to earn a siege unit.',
        destination: 'application',
    } : undefined) ?? trainingImprovement(state) ?? recruitImprovement(state) ?? marketImprovement(state) ?? {
        label: 'Review your army',
        reason: spare.length ? 'Try another class against the opponent’s lineup.' : 'Check which unit classes the opponent fields before your next lineup change.',
        destination: 'army'
    };
}

function marketImprovement(state: Kingdom): Improvement | undefined {
    const cost = recruitmentCost('barracks').Food ?? 0;
    if (state.buildings.market && state.gold >= tradeCost('gold', 'food', cost, state.buildings.market)) {
        return {
            label: 'Trade for Food',
            reason: 'Your Gold can buy enough Food to recruit again.',
            destination: 'market'
        };
    }
}
