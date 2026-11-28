import { availableProduction, battleSeconds, eligibleUnit, innateXP, recruitmentCost, unitDefinition, upgradeStatus, xpProgress, type Battle, type Kingdom } from './game';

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
    const duration = Math.round(current.duration - previous.duration);
    return damage > 0 ? `${damage} more damage to the enemy Keep than last attempt.`
        : duration > 0 ? `Your army lasted ${duration}s longer than last attempt.` : null;
}

type Improvement = {
    label: string;
    reason: string;
    destination: 'army' | 'farm' | 'barracks' | 'collect' | 'learn' | 'roster';
};

function classOf(unitId: Parameters<typeof unitDefinition>[0]) {
    return unitDefinition(unitId).unitClass;
}

function trainingTarget(state: Kingdom, spare: Kingdom['units'][string][]) {
    return state.armySlots.filter(id => id !== null).map(id => state.units[id]).find(recruit => {
        const progress = xpProgress(recruit);
        const xp = spare.filter(unit => !unit.locked && classOf(unit.unitId) === classOf(recruit.unitId))
            .reduce((sum, unit) => sum + innateXP(unit.unitId) + unit.investedXP, 0);
        return xp >= progress.required - progress.current;
    });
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
        const ready = upgradeStatus(state, {
            type: 'building',
            id: 'farm'
        }).ready;
        return ready ? {
            label: 'Build Farm for 8 Food',
            reason: 'Your first harvest buys one recruitment pack.',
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

export function battleImprovement(state: Kingdom): Improvement {
    const spare = Object.entries(state.units).filter(([id]) => eligibleUnit(state, id) && !state.armySlots.includes(id)).map(([, unit]) => unit);
    if (spare.length && state.armySlots.includes(null)) {
        return {
            label: 'Equip another unit',
            reason: 'An unused recruit can fill an empty deployment slot.',
            destination: 'army'
        };
    }

    const swarm = state.battle?.config.enemy.units.some(unit => classOf(unit.id) === 'swarm');
    const siege = state.armySlots.some(id => id && classOf(state.units[id].unitId) === 'siege');
    if (swarm && !siege && spare.some(unit => classOf(unit.unitId) === 'siege')) {
        return {
            label: 'Equip a siege unit',
            reason: 'The opponent fields swarms. Siege attacks can hit several creatures at once.',
            destination: 'army'
        };
    }

    const training = trainingTarget(state, spare);
    if (training) {
        return {
            label: `Train ${unitDefinition(training.unitId).name}`,
            reason: 'Your spare copies can raise this equipped unit by a level.',
            destination: 'roster'
        };
    }

    return recruitImprovement(state) ?? {
        label: 'Review your army',
        reason: spare.length ? 'Try another class against the opponent’s lineup.' : 'Check which unit classes the opponent fields before your next lineup change.',
        destination: 'army'
    };
}
