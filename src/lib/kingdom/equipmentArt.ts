import { unitDefinition, type EquipmentVisual, type UnitId, type UnitClass } from './game';
import { unitArt } from './unitArt';
import { drawIdentityMaterials, IDENTITY_MATERIALS } from './equipmentMaterials';
import { drawSwarmEquipment, isSwarmArt, SWARM_EQUIPMENT_ROOT, SWARM_IDS } from './swarmArt';
import v2Metrics from './unitArtMetrics.json';

const ROOT = '/assets/equipment/forge-v1/';
export const EQUIPMENT_COLORS = ['#bdc6d3', '#64b7ad', '#b892ef', '#8de1e3', '#ffc45f'];
const images = new Map<string, HTMLImageElement>();
const loading = new Map<string, Promise<void>>();
const FITTED_SOURCES = new Set(['medic']);

const sources = new Map<string, string>(['healer', 'siege'].flatMap(c => [
    ...Array.from({ length: 5 }, (_, i): [string, string] => [`${c}-weapon-${i + 1}`, `${ROOT}${c}-weapon-${i + 1}.png`]),
    ...(c === 'siege' ? [] : Array.from({ length: 6 }, (_, i): [string, string] => [`${c}-armor-${i}`, `${ROOT}${c}-body-${i}.png`])),
]));

for (const source of Object.keys(IDENTITY_MATERIALS)) {
    sources.set(`identity-${source}`, `/assets/units/${source}-v1/atlas.png`);
}

for (const id of Object.keys(v2Metrics)) {
    sources.set(`v2-${id}`, `/assets/units/${id}-v2/atlas.png`);
}

for (const id of SWARM_IDS) {
    sources.set(`identity-${id}`, unitArt(id).atlas.src);
}

for (const part of ['armor', 'upper', 'lower']) {
    for (let tier = 1; tier <= 5; tier++) {
        sources.set(`swarm-${part}-${tier}`, `${SWARM_EQUIPMENT_ROOT}${part}-${tier}.png`);
    }
}

function keysForLoadout(id: UnitId, e?: EquipmentVisual): string[] {
    if (!e || (!e.weapon && !e.armor)) {
        return [];
    }

    const c = unitDefinition(id).unitClass;
    if (c === 'siege') {
        return e.weapon ? [`siege-weapon-${e.weapon}`] : [];
    }

    const art = unitArt(id);
    if (art.v2Sheet) {
        return [`v2-${art.source}`];
    }

    if (c === 'swarm') {
        return [`identity-${art.source}`, ...(e.armor ? [`swarm-armor-${e.armor}`] : []), ...(e.weapon ? [`swarm-upper-${e.weapon}`, `swarm-lower-${e.weapon}`] : [])];
    }

    if (!FITTED_SOURCES.has(art.source)) {
        return [`identity-${art.source}`];
    }

    return [`${c}-armor-${e.armor}`, `${c}-weapon-${e.weapon || 1}`];
}

function pruneImageCache(needed: Set<string>) {
    for (const key of images.keys()) {
        if (images.size <= 32) {
            break;
        }

        if (!needed.has(key)) {
            images.delete(key);
        }
    }
}

function loadSingleImage(key: string): Promise<void> {
    if (images.has(key)) {
        return Promise.resolve();
    }

    if (loading.has(key)) {
        return loading.get(key)!;
    }

    const promise = new Promise<void>(resolve => {
        const img = new Image();
        img.onload = () => {
            images.set(key, img);
            resolve();
        };

        img.onerror = () => resolve();
        img.src = sources.get(key)!;
    }).finally(() => loading.delete(key));
    loading.set(key, promise);
    return promise;
}

export function loadEquipmentArtwork(loadouts?: {
    id: UnitId;
    equipment?: EquipmentVisual;
}[]) {
    const keys = loadouts ? loadouts.flatMap(({ id, equipment }) => keysForLoadout(id, equipment)) : [...sources.keys()];
    return Promise.all([...new Set(keys)].map(loadSingleImage)).then(() => {
        if (loadouts) {
            pruneImageCache(new Set(keys));
        }
    });
}

const GRIPS: Record<'healer', number[][]> = { healer: [[165, 189, 0], [165, 189, 0], [165, 189, 0], [165, 189, 0], [153, 198, 30], [153, 198, 30], [153, 198, 30], [153, 198, 30], [98, 139, -25], [202, 181, 85], [200, 181, 85], [167, 190, 0]] };
const cache = new Map<string, HTMLCanvasElement>();

function putCache(key: string, frame: HTMLCanvasElement, limit = 64) {
    if (cache.size >= limit) {
        cache.delete(cache.keys().next().value!);
    }

    cache.set(key, frame);
}

function drawV2Equipped(ctx: CanvasRenderingContext2D, id: UnitId, equipment: EquipmentVisual, index: number, height: number): boolean {
    const art = unitArt(id);
    const original = images.get(`v2-${art.source}`);
    if (!original) {
        return false;
    }

    const key = `v2/${art.source}/${equipment.weapon}/${equipment.armor}/${index}`;
    let frame = cache.get(key);
    if (!frame) {
        frame = document.createElement('canvas');
        frame.width = frame.height = 256;
        const g = frame.getContext('2d')!;
        g.drawImage(original, index % 4 * 256, Math.floor(index / 4) * 256, 256, 256, 0, 0, 256, 256);
        paintV2TierSheen(g, equipment);
        putCache(key, frame, 96);
    }

    const size = height * 256 / art.idleHeight;
    ctx.drawImage(frame, -art.atlas.anchorX * size, -art.atlas.anchorY * size, size, size);
    return true;
}

function paintV2TierSheen(g: CanvasRenderingContext2D, equipment: EquipmentVisual) {
    const primaryTier = Math.max(equipment.weapon, equipment.armor);
    if (!primaryTier) {
        return;
    }

    g.save();
    g.globalCompositeOperation = 'source-atop';
    const sheen = g.createLinearGradient(40, 40, 220, 220);
    sheen.addColorStop(0, EQUIPMENT_COLORS[(equipment.weapon || primaryTier) - 1]);
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, EQUIPMENT_COLORS[(equipment.armor || primaryTier) - 1]);
    g.globalAlpha = 0.24;
    g.fillStyle = sheen;
    g.fillRect(0, 0, 256, 256);
    g.restore();
}

function drawSwarmEquipped(ctx: CanvasRenderingContext2D, id: UnitId, equipment: EquipmentVisual, index: number, height: number): boolean {
    const art = unitArt(id);
    const original = images.get(`identity-${art.source}`);
    if (!original || !isSwarmArt(id)) {
        return false;
    }

    if ((equipment.armor && !images.has(`swarm-armor-${equipment.armor}`))
        || (equipment.weapon && (!images.has(`swarm-upper-${equipment.weapon}`) || !images.has(`swarm-lower-${equipment.weapon}`)))) {
        return false;
    }

    const key = `swarm/${id}/${equipment.weapon}/${equipment.armor}/${index}`;
    let frame = cache.get(key);
    if (!frame) {
        frame = document.createElement('canvas');
        frame.width = frame.height = 256;
        const g = frame.getContext('2d')!;
        g.drawImage(original, index % 4 * 256, Math.floor(index / 4) * 256, 256, 256, 0, 0, 256, 256);
        drawSwarmEquipment(g, id, equipment, index, images);
        putCache(key, frame, 96);
    }

    const size = height * 256 / art.idleHeight;
    ctx.drawImage(frame, -size * art.atlas.anchorX, -size * art.atlas.anchorY, size, size);
    return true;
}

function drawHealerWeaponAtGrip(g: CanvasRenderingContext2D, weapon: HTMLImageElement, x: number, y: number, angle: number) {
    g.save();
    g.translate(x, y);
    g.rotate((angle - 45) * Math.PI / 180);
    const s = 75 / Math.hypot(weapon.width, weapon.height), w = weapon.width * s, h = weapon.height * s;
    g.drawImage(weapon, -w * .22, -h * .79, w, h);
    g.restore();
}

function buildLegacyHealerFrame(body: HTMLImageElement, weapon: HTMLImageElement, index: number) {
    const frame = document.createElement('canvas');
    frame.width = 512;
    frame.height = 384;
    const g = frame.getContext('2d')!;
    const sw = body.width / 4, sh = body.height / 3, cx = index % 4 * sw, cy = Math.floor(index / 4) * sh;
    g.translate(220 - 128, 340 - 232);
    g.drawImage(body, cx, cy, sw, sh, 0, 0, 256, 256);
    const [x, y, angle] = GRIPS.healer[index];
    drawHealerWeaponAtGrip(g, weapon, x, y, angle);
    g.save();
    g.beginPath();
    g.ellipse(x, y, 4, 5, 0, 0, Math.PI * 2);
    g.clip();
    g.drawImage(body, cx, cy, sw, sh, 0, 0, 256, 256);
    g.restore();
    return frame;
}

function drawLegacyFittedHealer(ctx: CanvasRenderingContext2D, art: ReturnType<typeof unitArt>, equipment: EquipmentVisual, index: number, height: number): boolean {
    const body = images.get(`healer-armor-${equipment.armor}`);
    const weapon = images.get(`healer-weapon-${equipment.weapon || 1}`);
    if (!body || !weapon) {
        return false;
    }

    const key = `${art.source}/${equipment.weapon}/${equipment.armor}/${index}`;
    let frame = cache.get(key);
    if (!frame) {
        frame = buildLegacyHealerFrame(body, weapon, index);
        putCache(key, frame, 48);
    }

    ctx.save();
    ctx.scale(height / 106, height / 106);
    ctx.drawImage(frame, -220, -340);
    ctx.restore();
    return true;
}

function drawLegacyIdentity(ctx: CanvasRenderingContext2D, art: ReturnType<typeof unitArt>, equipment: EquipmentVisual, index: number, height: number): boolean {
    const original = images.get(`identity-${art.source}`);
    if (!original) {
        return false;
    }

    const key = `${art.source}/${equipment.weapon}/${equipment.armor}/${index}`;
    let frame = cache.get(key);
    if (!frame) {
        frame = document.createElement('canvas');
        frame.width = frame.height = 256;
        const g = frame.getContext('2d')!;
        g.drawImage(original, index % 4 * 256, Math.floor(index / 4) * 256, 256, 256, 0, 0, 256, 256);
        drawIdentityMaterials(g, art.source, equipment, index, EQUIPMENT_COLORS);
        putCache(key, frame, 48);
    }

    const size = height * 256 / art.idleHeight;
    ctx.drawImage(frame, -art.atlas.anchorX * size, -art.atlas.anchorY * size, size, size);
    return true;
}

/** Preserve the recruited identity; render v2 sprites natively with tier-material sheen. */
export function drawEquippedUnit(ctx: CanvasRenderingContext2D, id: UnitId, equipment: EquipmentVisual | undefined, index: number, height: number): boolean {
    if (!equipment || (!equipment.weapon && !equipment.armor)) {
        return false;
    }

    const c: UnitClass = unitDefinition(id).unitClass;
    if (c === 'siege') {
        return false;
    }

    const art = unitArt(id);
    if (art.v2Sheet) {
        return drawV2Equipped(ctx, id, equipment, index, height);
    }

    if (c === 'swarm') {
        return drawSwarmEquipped(ctx, id, equipment, index, height);
    }

    if (FITTED_SOURCES.has(art.source)) {
        return drawLegacyFittedHealer(ctx, art, equipment, index, height);
    }

    return drawLegacyIdentity(ctx, art, equipment, index, height);
}

export function drawSiegeAmmunition(ctx: CanvasRenderingContext2D, tier: number, size: number, rotation: number) {
    const image = images.get(`siege-weapon-${tier}`);
    if (!image) {
        return false;
    }

    ctx.save();
    ctx.rotate(rotation);
    const factor = size / Math.max(image.width, image.height);
    ctx.drawImage(image, -image.width * factor / 2, -image.height * factor / 2, image.width * factor, image.height * factor);
    ctx.restore();
    return true;
}
