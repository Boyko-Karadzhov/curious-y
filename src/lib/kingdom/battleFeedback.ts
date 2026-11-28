import type { Fighter } from './game';

type Point = {
    x: number;
    y: number
};

export function drawTeamBanner(ctx: CanvasRenderingContext2D, fighter: Fighter, { x, y }: Point, scale: number) {
    const enemy = fighter.side === 'enemy';
    const left = x - 7 * scale;
    ctx.save();
    ctx.translate(left, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#0b1726';
    ctx.fillRect(-1, -1, 16, 10);
    ctx.fillStyle = enemy ? '#fb7185' : '#38bdf8';
    ctx.fillRect(1, 1, 12, 6);
    ctx.fillStyle = '#0b1726';
    ctx.fillRect(enemy ? 10 : 1, 3, 3, 2);
    ctx.restore();
}

type DamageMark = Point & {
    damage: number;
    progress: number;
    enemy: boolean
};

export function drawDamageMarks(ctx: CanvasRenderingContext2D, marks: DamageMark[], scale: number) {
    const grouped = new Map<string, DamageMark>();
    for (const mark of marks) {
        const key = `${Math.floor(mark.x / (36 * scale))}:${mark.enemy}`;
        const previous = grouped.get(key);
        grouped.set(key, previous
            ? {
                ...mark,
                damage: previous.damage + mark.damage,
                progress: Math.min(previous.progress, mark.progress)
            }
            : mark);
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0b1726';
    ctx.lineWidth = 3;
    for (const mark of grouped.values()) {
        drawDamageMark(ctx, mark, scale);
    }

    ctx.restore();
}

function drawDamageMark(ctx: CanvasRenderingContext2D, mark: DamageMark, scale: number) {
    const x = mark.x + (mark.enemy ? 9 : -9) * scale;
    const y = mark.y - (mark.enemy ? 8 : 0) * scale - mark.progress * 34 * scale;
    const label = `-${Math.max(1, Math.round(mark.damage))}`;
    ctx.globalAlpha = Math.min(1, (1 - mark.progress) / .6);
    ctx.font = `bold ${Math.round(14 * scale)}px sans-serif`;
    ctx.fillStyle = mark.enemy ? '#fda4af' : '#bae6fd';
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
}
