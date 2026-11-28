import React from 'react';
import { Anvil, Coins, Wheat } from 'lucide-react';
import { KNOWLEDGE_RESOURCES, type RewardLine } from '../../game/economy';
import { Kingdom } from '../../lib/kingdom/game';

export const ResourceBar: React.FC<{
    state: Kingdom;
    topics?: RewardLine['key'][];
    unavailable?: boolean
}> = ({ state, topics = [], unavailable }) => (
    <div className="resource-bar relative z-20 border-b border-white/10 bg-[#0a1624]/95 text-white" role="region" aria-label="Resources">
        <div className="mx-auto flex max-w-7xl items-center gap-1.5 px-4 py-1 sm:px-6">

            <button type="button" data-resource-gold aria-label={`Gold ${unavailable ? '—' : state.gold}`} aria-describedby="gold-source" onClick={event => event.currentTarget.focus()} className="game-currency game-currency-gold resource-source scroll-mt-24"><Coins className="h-4 w-4" /> Gold {unavailable ? '—' : state.gold}
                <span id="gold-source" role="tooltip" className="resource-source-tip">Collect daily income, conquer territory, win battles or trade at the Market.</span>
            </button>
            <span data-resource-food className="game-currency" aria-label={`Food ${unavailable ? '—' : state.food}`}><Wheat aria-hidden="true" className="h-4 w-4 text-lime-300" /> Food <strong>{unavailable ? '—' : state.food}</strong></span>
            <span data-resource-metal className="game-currency" aria-label={`Metal ${unavailable ? '—' : state.metal}`}><Anvil aria-hidden="true" className="h-4 w-4 text-slate-300" /> Metal <strong>{unavailable ? '—' : state.metal}</strong></span>
            <div className="hidden items-center gap-1.5 sm:flex">{KNOWLEDGE_RESOURCES.filter(resource => topics.includes(resource.key)).map(resource => <KnowledgeCurrency key={resource.key} resource={resource} state={state} unavailable={unavailable} />)}</div>
            <details className="relative ml-auto shrink-0">
                <summary className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-slate-200">All resources</summary>
                <div className="absolute right-0 top-full z-30 grid w-64 grid-cols-2 gap-1.5 rounded-xl border border-slate-600 bg-slate-900 p-2 shadow-xl">
                    {KNOWLEDGE_RESOURCES.map(resource => <KnowledgeCurrency key={resource.key} resource={resource} state={state} unavailable={unavailable} />)}
                </div>
            </details>
        </div>
    </div>
);

function KnowledgeCurrency({ resource, state, unavailable }: {
    resource: typeof KNOWLEDGE_RESOURCES[number];
    state: Kingdom;
    unavailable?: boolean
}) {
    return <span data-resource-topic={resource.topic} title={`Learn ${resource.topic} to earn ${resource.name}`} className="game-currency">
        <span aria-hidden="true" style={{ color: resource.color }}>{resource.symbol}</span>
        {resource.name} <strong>{unavailable ? '—' : state.tokens[resource.topic]}</strong>
    </span>;
}
