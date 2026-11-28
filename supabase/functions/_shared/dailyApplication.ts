import type { JourneyTarget, JourneyView, VisibleNode } from './journey.ts';

type DailyTarget = Extract<JourneyTarget, { kind: 'dimension' }> & { daily: true };

export function dailyTarget(nodeId: string): DailyTarget {
    return {
        nodeId,
        kind: 'dimension',
        dimension: 'application',
        daily: true
    };
}

export function dailyCandidates(graph: JourneyView, day: string): VisibleNode[] {
    const learned = graph.nodes.filter(node => node.kind === 'concept' &&
        node.progress.intuition?.firstSuccessAt?.slice(0, 10) && node.progress.intuition.firstSuccessAt.slice(0, 10) < day);
    if (learned.some(node => node.progress.application?.lastAttemptAt?.slice(0, 10) === day)) {
        return [];
    }

    return learned;
}

export function pickDailyApplication(graph: JourneyView, day: string, preferredTopic?: string) {
    const candidates = dailyCandidates(graph, day).sort((a, b) =>
        (a.progress.application?.lastAttemptAt ?? '').localeCompare(b.progress.application?.lastAttemptAt ?? ''));
    return candidates.find(node => node.topic === preferredTopic || node.topics?.includes(preferredTopic ?? '')) ?? candidates[0];
}
