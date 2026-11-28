import type { CSSProperties } from 'react';
import type { Battle } from '../../lib/kingdom/game';

export function CastleVolleyArrows({ battle }: { battle: Battle }) {
    return <div className="castle-volley-arrows" aria-hidden="true">
        {Object.entries(battle.castleVolleys ?? {}).flatMap(([side, volley]) => volley.targets.map(target => {
            const origin = side === 'player' ? 10 : 90;
            const end = 10 + target.x * 0.8;
            const style = {
                left: `${Math.min(origin, end)}%`,
                width: `${Math.abs(origin - end)}%`,
                '--hit-height': `${158 + (target.id % 3) * 16}px`
            } as CSSProperties;
            return <span key={`${side}-${volley.at}-${target.id}`} className="castle-volley-flight" data-side={side} style={style}>
                <img src="/assets/battle/arrow.svg" alt="" />
            </span>;
        }))}
    </div>;
}
