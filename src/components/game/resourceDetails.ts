import { Anvil, Coins, Wheat } from 'lucide-react';
import { KNOWLEDGE_RESOURCES } from '../../game/economy';
import type { Kingdom, TradeResource } from '../../lib/kingdom/game';

export const resources = [
    {
        key: 'gold',
        name: 'Gold',
        Icon: Coins,
        source: 'Collect daily income, conquer territory, win battles, sell equipment, or trade at the Market.'
    },
    {
        key: 'food',
        name: 'Food',
        Icon: Wheat,
        source: 'Collect the daily harvest from the Farm or trade at the Market.'
    },
    {
        key: 'metal',
        name: 'Metal',
        Icon: Anvil,
        source: 'Collect production from the Smelter or trade at the Market.'
    },
    ...KNOWLEDGE_RESOURCES.map(resource => ({
        key: resource.topic,
        name: resource.name,
        symbol: resource.symbol,
        source: `Answer ${resource.topic} questions, review what you learned, or trade knowledge resources at the Market.`
    }))
] as const;

export function resourceBalance(state: Kingdom, resource: TradeResource) {
    return resource === 'gold' || resource === 'food' || resource === 'metal' ? state[resource] : state.tokens[resource];
}
