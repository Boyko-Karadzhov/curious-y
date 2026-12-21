import React from 'react';
import { Anvil, Coins, Wheat } from 'lucide-react';
import { KNOWLEDGE_RESOURCES, type RewardLine } from '../../game/economy';
import { Kingdom } from '../../lib/kingdom/game';

export const ResourceBar: React.FC<{
    state: Kingdom;
    topics?: RewardLine['key'][];
    unavailable?: boolean;
    actions?: React.ReactNode;
}> = ({ state, topics = [], unavailable, actions }) => (
    <div className="resource-bar relative z-20 border-b border-white/10 bg-[#07111d]/90 text-white" role="region" aria-label="Resources">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1 sm:gap-1.5 px-2 py-1 sm:px-6">
            <div className="flex min-w-0 items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar">
                <button
                    type="button"
                    data-resource-gold
                    aria-label={`Gold ${unavailable ? '—' : state.gold}`}
                    aria-describedby="gold-source"
                    onClick={event => event.currentTarget.focus()}
                    className="game-currency game-currency-gold resource-source scroll-mt-24"
                >
                    <Coins className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Gold</span>{' '}
                    <strong>{unavailable ? '—' : state.gold}</strong>
                    <span id="gold-source" role="tooltip" className="resource-source-tip">
                        Collect daily income, conquer territory, win battles or trade at the Market.
                    </span>
                </button>
                <span data-resource-food className="game-currency" aria-label={`Food ${unavailable ? '—' : state.food}`}>
                    <Wheat aria-hidden="true" className="h-3.5 w-3.5 text-lime-300" />
                    <span className="hidden sm:inline">Food</span>{' '}
                    <strong>{unavailable ? '—' : state.food}</strong>
                </span>
                <span data-resource-metal className="game-currency" aria-label={`Metal ${unavailable ? '—' : state.metal}`}>
                    <Anvil aria-hidden="true" className="h-3.5 w-3.5 text-slate-300" />
                    <span className="hidden sm:inline">Metal</span>{' '}
                    <strong>{unavailable ? '—' : state.metal}</strong>
                </span>
                <div className="hidden items-center gap-1.5 md:flex">
                    {KNOWLEDGE_RESOURCES.filter(resource => topics.includes(resource.key)).map(resource => (
                        <KnowledgeCurrency key={resource.key} resource={resource} state={state} unavailable={unavailable} />
                    ))}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
                {actions}
                <details className="relative shrink-0">
                    <summary aria-label="All resources" className="cursor-pointer list-none rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/10">
                        All<span className="hidden sm:inline"> resources</span>
                    </summary>
                    <div className="absolute right-0 top-full z-30 mt-1.5 grid w-64 grid-cols-2 gap-1.5 rounded-xl border border-slate-600 bg-slate-900 p-2.5 shadow-2xl">
                        {KNOWLEDGE_RESOURCES.map(resource => (
                            <KnowledgeCurrency key={resource.key} resource={resource} state={state} unavailable={unavailable} />
                        ))}
                    </div>
                </details>
            </div>
        </div>
    </div>
);

function KnowledgeCurrency({ resource, state, unavailable }: {
    resource: typeof KNOWLEDGE_RESOURCES[number];
    state: Kingdom;
    unavailable?: boolean;
}) {
    return (
        <span data-resource-topic={resource.topic} title={`Learn ${resource.topic} to earn ${resource.name}`} className="game-currency">
            <span aria-hidden="true" style={{ color: resource.color }}>{resource.symbol}</span>
            <span>{resource.name}</span>{' '}
            <strong>{unavailable ? '—' : state.tokens[resource.topic]}</strong>
        </span>
    );
}
