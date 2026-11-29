import { useId } from 'react';
import type { BuildingCost, Kingdom, TradeResource } from '../../lib/kingdom/game';
import { resourceBalance, resources } from './resourceDetails';

function alignTip(anchor: HTMLSpanElement) {
    const tip = anchor.lastElementChild as HTMLSpanElement;
    const viewport = document.documentElement;
    const boundary = anchor.closest('.overflow-hidden, .battlefield')?.getBoundingClientRect();
    const right = Math.min(viewport.clientWidth, boundary?.right ?? Infinity);
    const bottom = Math.min(viewport.clientHeight, boundary?.bottom ?? Infinity);
    const rect = anchor.getBoundingClientRect();
    tip.style.left = `${Math.min(0, right - 8 - rect.left - tip.offsetWidth)}px`;
    tip.dataset.above = String(bottom - rect.bottom < tip.offsetHeight + 8 && rect.top > tip.offsetHeight + 8);
}

export function ResourceAmount({ state, resource, amount }: {
    state?: Kingdom;
    resource: TradeResource;
    amount: number | string;
}) {
    const id = useId();
    const { name, source, ...visual } = resources.find(item => item.key === resource)!;
    const balance = state ? resourceBalance(state, resource) : undefined;
    return <span className="resource-source resource-amount inline-block align-baseline"
        onMouseEnter={event => alignTip(event.currentTarget)} onFocus={event => alignTip(event.currentTarget)}>
        <button type="button" className="inline-flex cursor-help items-baseline gap-1 rounded font-semibold tabular-nums"
            aria-label={`${amount} ${name}`} aria-describedby={id}
            onClick={event => event.currentTarget.focus()}>
            {'Icon' in visual ? <visual.Icon aria-hidden="true" className="h-3.5 w-3.5 self-center" /> : <span aria-hidden="true">{visual.symbol}</span>}
            <span aria-hidden="true">{amount}</span>
        </button>
        <span id={id} role="tooltip" className="resource-source-tip">
            <strong className="block">{name} · {balance === undefined ? 'Balance unavailable' : `${balance} owned`}</strong>
            {source}
        </span>
    </span>;
}

export function ResourceCost({ state, cost }: {
    state?: Kingdom;
    cost: BuildingCost;
}) {
    const entries = resources.flatMap(({ key, name }) => {
        const amount = cost[name];
        return amount ? [<ResourceAmount key={key} state={state} resource={key} amount={amount} />] : [];
    });
    return <span className="inline-flex max-w-full flex-wrap gap-x-2 gap-y-1 align-baseline">{entries.length ? entries : 'Free'}</span>;
}
