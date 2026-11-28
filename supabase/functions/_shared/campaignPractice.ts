import { confirmed, type JourneyTarget, type JourneyView } from './journey.ts';

export const siegePracticeAvailable = (cleared: number, discovered: readonly string[]) =>
    cleared >= 3 && cleared < 10 && !discovered.includes('catapult');

export function campaignApplicationNode(graph: JourneyView) {
    return graph.nodes.filter(node => node.kind === 'concept' && confirmed(node.progress.intuition))
        .sort((a, b) => (b.progress.intuition?.lastSuccessAt ?? '').localeCompare(a.progress.intuition?.lastSuccessAt ?? ''))[0];
}

export const campaignApplicationTarget = (nodeId: string) => ({
    kind: 'dimension',
    nodeId,
    dimension: 'application',
    campaign: true,
} as const satisfies JourneyTarget & { campaign: true });
