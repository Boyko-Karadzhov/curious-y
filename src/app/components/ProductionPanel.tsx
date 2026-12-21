import { useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { availableProduction, BASE_GOLD, dailyTribute, FOOD_PER_FARM_LEVEL, METAL_PER_HOUR_PER_LEVEL, METAL_STORAGE_HOURS, type Action, type Kingdom } from '../../lib/kingdom/game';
import { HelpTip } from '../../components/common/HelpTip';
import { animateProductionCollection } from '../../components/game/collectResources';

export function ProductionPanel({ state, unavailable, act }: {
    state: Kingdom;
    unavailable: boolean;
    act: (action: Action) => Promise<boolean>
}) {
    const [now, setNow] = useState(() => new Date().toISOString());
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date().toISOString()), 60000); return () => window.clearInterval(timer);
    }, []);
    const ready = availableProduction(state, now);
    const total = Object.values(ready).reduce((sum, amount) => sum + amount, 0);
    const collect = async (source: HTMLButtonElement) => {
        setBusy(true);
        try {
            if (await act({ type: 'collect-production' })) {
                await animateProductionCollection(source, {
                    gold: ready.gold + ready.battle,
                    food: ready.food,
                    metal: ready.metal
                });
            }
        } finally {
            setBusy(false); setNow(new Date().toISOString());
        }
    };

    return <section aria-label="Income and offline rewards" className="flex shrink-0 items-center gap-1 text-amber-200">
        {(total > 0 || busy) && <button type="button" className="inline-flex min-h-7 items-center gap-1 rounded-lg bg-amber-300 px-2.5 py-1 text-xs font-extrabold text-amber-950 shadow-sm hover:bg-amber-200 disabled:opacity-50" disabled={unavailable || busy} onClick={event => void collect(event.currentTarget)}>
            <Coins aria-hidden="true" size={14} />{busy ? 'Collecting…' : 'Collect all'}
        </button>}
        <HelpTip label="How income and offline rewards work">
            <p>{BASE_GOLD} base Gold + {dailyTribute(state.cleared)} territory Gold daily. {ready.gold + ready.battle} ready.</p>
            <p>{state.buildings.farm * FOOD_PER_FARM_LEVEL} Food daily from the Farm. {ready.food} ready.</p>
            <p>{state.buildings.smelter * METAL_PER_HOUR_PER_LEVEL} Metal per hour from the Smelter. {ready.metal} ready.</p>
            <p>Gold and Food refresh at 00:00 UTC. Metal stores up to {METAL_STORAGE_HOURS} hours of production.</p>
        </HelpTip>
    </section>;
}
