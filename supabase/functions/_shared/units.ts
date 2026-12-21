import balance from './game-balance.json' with { type: 'json' };
export type UnitId = keyof typeof balance.unit.names;
export type AbilityFamily = 'basic' | 'counter' | 'charge' | 'heal' | 'execute' | 'pierce' | 'slow' | 'rally';
export interface AbilityDefinition {
    family: AbilityFamily;
    description: string;
    interval: number;
    targetTag?: string;
    multiplier?: number;
    every?: number;
    radius?: number;
    targets?: number;
    duration?: number;
    strength?: number;
}
export interface UnitProgress {
    level: number;
    stars: number;
    equipment: {
        weapon: null;
        armor: null;
        charm: null;
    };
}
export const initialUnitProgress = (): UnitProgress => ({
    level: 1,
    stars: 1,
    equipment: {
        weapon: null,
        armor: null,
        charm: null
    }
});

export type UnitClass = 'melee' | 'ranged' | 'swarm' | 'healer' | 'siege';
export interface SplashAttack {
    radius: number;
    fraction: number;
}
interface UnitIdentity {
    id: UnitId;
    name: string;
    unitClass: UnitClass;
    tier: number;
    role: string;
    tags: readonly string[];
    traits: readonly string[];
    badge: string;
    color: string;
    starter: boolean;
}
interface UnitStats {
    hp: number;
    damage: number;
    splash: SplashAttack | null;
    healing: number;
    armor: number;
    range: number;
    speed: number;
    spawnInterval: number;
    castleMultiplier: number;
}
interface UnitEquipmentAndAbility {
    ability: AbilityDefinition;
    equipmentSlots: readonly {
        id: 'weapon' | 'armor' | 'artifact';
        accepts: readonly string[];
    }[];
}
export type UnitDefinition = UnitIdentity & UnitStats & UnitEquipmentAndAbility;

// Rows attack columns. Every tier uses this exact matrix, including splash hits.
export const CLASS_MATCHUPS: Record<UnitClass, Record<UnitClass, number>> = balance.battle.classMatchups;
export const UNIT_CLASSES = [
    {
        id: 'melee',
        name: 'Melee',
        description: `+${Math.round((CLASS_MATCHUPS.melee.swarm - 1) * 100)}% damage to swarm; ${Math.round((CLASS_MATCHUPS.melee.ranged - 1) * 100)}% to ranged. Higher tiers gain heavier armor.`
    },
    {
        id: 'ranged',
        name: 'Ranged',
        description: `+${Math.round((CLASS_MATCHUPS.ranged.melee - 1) * 100)}% damage to melee; ${Math.round((CLASS_MATCHUPS.ranged.swarm - 1) * 100)}% to swarm. Higher tiers gain reach and piercing bolts.`
    },
    {
        id: 'swarm',
        name: 'Swarm',
        description: `${balance.battle.swarmSize} creatures per deployment. Faster at higher tiers; Tier 4–5 execute wounded foes.`
    },
    {
        id: 'healer',
        name: 'Healer',
        description: 'Heals allies with longer reach at higher tiers. Cannot attack, heal other healers or heal Keeps.'
    },
    {
        id: 'siege',
        name: 'Siege',
        description: `${balance.unit.profiles.siege.castleMultiplier}× Keep damage; ${Math.round((CLASS_MATCHUPS.siege.melee - 1) * 100)}% damage to all unit classes. Higher tiers bombard farther with wider blast splash.`
    },
] as const;

const equipmentSlots: UnitDefinition['equipmentSlots'] = [
    {
        id: 'weapon',
        accepts: ['weapon']
    }, {
        id: 'armor',
        accepts: ['armor']
    }, {
        id: 'artifact',
        accepts: ['artifact']
    },
];

const profileDetails = {
    melee: {
        tags: ['melee', 'heavy', 'armored', 'attacker', 'mobile'],
        color: '#93c5fd',
        abilityDescription: `Melee: +${Math.round((CLASS_MATCHUPS.melee.swarm - 1) * 100)}% damage to swarm; ${Math.round((CLASS_MATCHUPS.melee.ranged - 1) * 100)}% to ranged.`
    },
    ranged: {
        tags: ['ranged', 'attacker', 'mobile'],
        color: '#86efac',
        abilityDescription: `Volley: +${Math.round((CLASS_MATCHUPS.ranged.melee - 1) * 100)}% damage to melee; ${Math.round((CLASS_MATCHUPS.ranged.swarm - 1) * 100)}% to swarm.`
    },
    swarm: {
        tags: ['swarm', 'attacker', 'mobile'],
        color: '#facc15',
        abilityDescription: `Brood: ${balance.battle.swarmSize} small creatures per deployment, sharing one capacity point. Overwhelms single targets; vulnerable to splash.`
    },
    healer: {
        tags: ['healer', 'support', 'mobile'],
        color: '#6ee7b7',
        abilityDescription: 'Mend: heals one injured ally with a finite lifetime budget. Cannot attack, resurrect, heal other healers or heal Keeps.'
    },
    siege: {
        tags: ['siege', 'heavy', 'attacker'],
        color: '#fdba74',
        abilityDescription: `Siege: ${balance.unit.profiles.siege.castleMultiplier}× Keep damage; ${Math.round((CLASS_MATCHUPS.siege.melee - 1) * 100)}% damage to all unit classes.`
    }
} as const;

const ladders: Record<UnitClass, readonly [UnitId, string][]> = {
    melee: [['militia', 'MI'], ['spearman', 'SP'], ['swordsman', 'SW'], ['royal-guard', 'RG'], ['champion', 'CH']],
    ranged: [['slinger', 'SL'], ['archer', 'AR'], ['ranger', 'RA'], ['crossbowman', 'CB'], ['marksman', 'MK']],
    swarm: [['hatchling', 'HA'], ['forager', 'FO'], ['hive-guard', 'HG'], ['stinger', 'ST'], ['ravager', 'RV']],
    healer: [['herbalist', 'HE'], ['medic', 'ME'], ['acolyte', 'AC'], ['priest', 'PR'], ['luminary', 'LU']],
    siege: [['mangonel', 'MN'], ['catapult', 'CA'], ['trebuchet', 'TR'], ['bombard', 'BO'], ['siege-mortar', 'SM']],
};

function tierAbility(unitClass: UnitClass, tier: number, baseAbility: {
    family: string;
    interval: number;
}, baseDescription: string, splash: SplashAttack | null): AbilityDefinition {
    const bonuses = balance.unit.tierBonuses;
    if (unitClass === 'ranged' && tier >= bonuses.ranged.pierceFromTier) {
        return {
            family: 'pierce',
            interval: baseAbility.interval,
            every: bonuses.ranged.pierceEvery,
            radius: bonuses.ranged.pierceRadius,
            targets: bonuses.ranged.pierceTargets,
            description: `${baseDescription} Piercing bolt: every ${bonuses.ranged.pierceEvery}rd shot ignores armor and pierces ${bonuses.ranged.pierceTargets} enemy behind.`
        };
    }

    if (unitClass === 'swarm' && tier >= bonuses.swarm.executeFromTier) {
        return {
            family: 'execute',
            interval: baseAbility.interval,
            multiplier: bonuses.swarm.executeMultiplier,
            description: `${baseDescription} Predator finish: +${Math.round((bonuses.swarm.executeMultiplier - 1) * 100)}% damage against wounded foes below half HP.`
        };
    }

    const description = unitClass === 'siege' && splash
        ? `${baseDescription} ${Math.round(splash.fraction * 100)}% splash to every enemy within radius ${splash.radius}.`
        : baseDescription;
    return {
        ...baseAbility,
        description
    } as AbilityDefinition;
}

function tierModifiers(unitClass: UnitClass, index: number) {
    const p = balance.unit.profiles[unitClass];
    const b = balance.unit.tierBonuses;
    const armor = unitClass === 'melee' ? b.melee.armor[index] : p.armor;
    const range = unitClass === 'ranged' ? b.ranged.range[index]
        : unitClass === 'healer' ? b.healer.range[index]
            : unitClass === 'siege' ? b.siege.range[index] : p.range;
    const speed = unitClass === 'swarm' ? b.swarm.speed[index] : p.speed;
    const splash: SplashAttack | null = unitClass === 'siege' ? {
        radius: b.siege.splashRadius[index],
        fraction: b.siege.splashFraction[index]
    } : p.splash;
    return {
        armor,
        range,
        speed,
        splash
    };
}

export const UNITS: readonly UnitDefinition[] = UNIT_CLASSES.flatMap(c => ladders[c.id].map(([id, badge], index) => {
    const tier = index + 1;
    const power = balance.unit.tierMultiplier ** index;
    const p = balance.unit.profiles[c.id];
    const { abilityDescription, ...details } = profileDetails[c.id];
    const mods = tierModifiers(c.id, index);
    return {
        ...p,
        ...details,
        ...mods,
        ability: tierAbility(c.id, tier, p.ability, abilityDescription, mods.splash),
        id,
        name: balance.unit.names[id],
        badge,
        unitClass: c.id,
        tier,
        hp: p.hp * power,
        damage: p.damage * power,
        healing: p.healing * power,
        role: 'Tier ' + tier + ' ' + c.name.toLowerCase(),
        traits: [c.description],
        equipmentSlots,
        starter: index === 0
    };
}));
export const unitDefinition = (id: UnitId) => UNITS.find(u => u.id === id)!;
export const classDamageMultiplier = (attacker: UnitId, target: UnitId) => CLASS_MATCHUPS[unitDefinition(attacker).unitClass][unitDefinition(target).unitClass];
export const ALL_UNIT_IDENTITIES = UNITS;
export const UNIT_TAGS = Object.fromEntries(UNITS.map(u => [u.id, u.tags])) as Record<UnitId, readonly string[]>;
