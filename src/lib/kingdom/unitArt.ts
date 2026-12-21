import { UnitId, ALL_UNIT_IDENTITIES } from './game';
import { isSwarmArt, swarmIdleHeight } from './swarmArt';
import v2Metrics from './unitArtMetrics.json';

export interface UnitArt {
    source: string;
    v2Sheet: boolean;
    portrait: string;
    displayHeight: number;
    idleHeight: number;
    atlas: {
        src: string;
        columns: number;
        rows: number;
        frameSize: number;
        anchorX: number;
        anchorY: number;
    };
}

const v2IdleHeights = v2Metrics as Record<string, number>;

// Fallback measured first-idle heights for units awaiting Nano Banana v2 regeneration.
const legacyIdleHeights: Record<string, number> = {
    marksman: 125,
    medic: 106,
    acolyte: 125,
    priest: 123,
    catapult: 130,
    bombard: 154,
};

const legacySources: Partial<Record<UnitId, string>> = {
    herbalist: 'medic',
    luminary: 'priest',
    mangonel: 'catapult',
    trebuchet: 'catapult',
    'siege-mortar': 'bombard',
};

function buildUnitArt(id: UnitId): UnitArt {
    if (id in v2IdleHeights) {
        return {
            source: id,
            v2Sheet: true,
            portrait: `/assets/units/${id}-v2/portrait.png`,
            idleHeight: v2IdleHeights[id],
            displayHeight: isSwarmArt(id) ? 34 : 64,
            atlas: {
                src: `/assets/units/${id}-v2/atlas.png`,
                columns: 4,
                rows: 3,
                frameSize: 256,
                anchorX: 0.5,
                anchorY: 232 / 256
            },
        };
    }

    const source = legacySources[id] ?? id;
    const version = isSwarmArt(id) ? 'v2' : 'v1';
    return {
        source,
        v2Sheet: false,
        portrait: `/assets/units/${source}-${version}/portrait.png`,
        idleHeight: isSwarmArt(id) ? swarmIdleHeight(id) : legacyIdleHeights[source],
        displayHeight: isSwarmArt(id) ? 34 : 64,
        atlas: {
            src: `/assets/units/${source}-${version}/atlas.png`,
            columns: 4,
            rows: 3,
            frameSize: 256,
            anchorX: 0.5,
            anchorY: 232 / 256
        },
    };
}

const generated = Object.fromEntries(ALL_UNIT_IDENTITIES.map(({ id }) => [id, buildUnitArt(id)])) as Record<UnitId, UnitArt>;

export function unitArt(id: UnitId): UnitArt {
    return generated[id];
}

export function unitArtFrame(id: UnitId, pose: 'idle' | 'walk' | 'attack', seconds: number, attackSeconds: number, reducedMotion = false) {
    const atlas = unitArt(id).atlas;
    if (reducedMotion) {
        return {
            row: 0,
            column: 0
        };
    }

    const duration = pose === 'attack' ? attackSeconds : pose === 'walk' ? .8 : 1.2;
    return {
        row: pose === 'attack' ? 2 : pose === 'walk' ? 1 : 0,
        column: Math.floor(((Math.max(0, seconds) % duration) / duration) * atlas.columns)
    };
}
