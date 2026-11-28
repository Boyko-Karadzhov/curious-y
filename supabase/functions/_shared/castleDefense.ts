import balance from './game-balance.json' with { type: 'json' };
import type { Battle, Fighter } from './kingdom.ts';

type Side = Fighter['side'];
type Volley = {
    at: number;
    count: number;
    targets: VolleyTarget[];
};
type VolleyTarget = {
    id: number;
    x: number
};

export type CastleVolleys = Partial<Record<Side, Volley>>;
export type CastleDefense = Record<Side, number>;

const { baseDamage, damagePerLevel, enemyUnlockChapter, interval, range, targets, secondaryFraction } = balance.battle.castleDefense;

export function castleVolleyDamage(keep: number, watchtower = 0) {
    return (baseDamage + damagePerLevel * watchtower) * balance.unit.tierMultiplier ** (keep - 1);
}

export function campaignVolleyDamage(stage: number) {
    const chapter = 1 + Math.floor((stage - 1) / balance.campaign.stagesPerChapter);
    return chapter < enemyUnlockChapter ? 0 : castleVolleyDamage(Math.min(chapter, balance.keep.maxLevel));
}

const distanceFromWall = (side: Side, x: number) => side === 'player' ? x : 100 - x;

function fireVolley(battle: Battle, side: Side, damage: Map<number, number>, volleys: CastleVolleys, power: number) {
    const previous = volleys[side];
    if (!power || (previous?.count ?? 0) >= balance.battle.castleDefense.maxVolleys || (previous && battle.elapsed - previous.at < interval)) {
        return;
    }

    const enemies = battle.fighters.filter(f => f.side !== side && distanceFromWall(side, f.x) <= range)
        .sort((a, b) => distanceFromWall(side, a.x) - distanceFromWall(side, b.x) || a.id - b.id)
        .slice(0, targets);
    if (!enemies.length) {
        return;
    }

    volleys[side] = {
        at: battle.elapsed,
        count: (previous?.count ?? 0) + 1,
        targets: enemies.map(({ id, x }) => ({
            id,
            x
        }))
    };
    enemies.forEach((fighter, i) => {
        const armor = 1 - Math.min(balance.battle.armorCap, fighter.armor ?? 0);
        const hit = power * (i ? secondaryFraction : 1) * armor;
        damage.set(fighter.id, (damage.get(fighter.id) ?? 0) + hit);
    });
}

export function validCastleDefense(battle: Battle) {
    if (battle.config.rulesVersion < 16) {
        return battle.castleVolleys === undefined;
    }

    const defense = battle.config.castleDefense;
    const max = castleVolleyDamage(balance.keep.maxLevel, balance.building.watchtower.cap);
    return !!defense && ['player', 'enemy'].every(side => {
        const power = defense[side as Side];
        return Number.isSafeInteger(power) && power >= 0 && power <= max;
    }) && Object.entries(battle.castleVolleys ?? {}).every(([side, volley]) => validVolley(battle, side, volley));
}

function validVolley(battle: Battle, side: string, volley: Volley) {
    return (side === 'player' || side === 'enemy') && !!volley
        && volley.at > 0 && volley.at <= battle.elapsed && Number.isInteger(volley.at / battle.config.stepSeconds)
        && Number.isSafeInteger(volley.count) && volley.count >= 1 && volley.count <= balance.battle.castleDefense.maxVolleys
        && Array.isArray(volley.targets) && volley.targets.length >= 1 && volley.targets.length <= targets
        && new Set(volley.targets.map(target => target?.id)).size === volley.targets.length
        && volley.targets.every(target => target && Number.isSafeInteger(target.id) && target.id >= 1 && target.id < battle.nextId
            && Number.isFinite(target.x) && target.x >= 0 && target.x <= 100 && distanceFromWall(side, target.x) <= range);
}

export function resolveCastleDefense(battle: Battle, damage: Map<number, number>) {
    const defense = battle.config.castleDefense;
    if (battle.config.rulesVersion < 16 || !defense) {
        return;
    }

    const volleys = battle.castleVolleys ??= {};
    fireVolley(battle, 'player', damage, volleys, defense.player);
    fireVolley(battle, 'enemy', damage, volleys, defense.enemy);
}
