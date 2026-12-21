import { prerequisitesMastered, type JourneyNode, type LearningGraph } from '../_shared/journey.ts';
import { createBoss, expandNode, type CurriculumExpansion } from './curriculum.ts';
import { selectCurriculumTarget } from './curriculumSelection.ts';
import { rateGeneration, type LearningContext } from './learningContext.ts';

type ExpansionLease = {
    lease: string;
    graph: LearningGraph & { generation: number };
};

export async function expandCurriculum(context: LearningContext, graph: LearningGraph & { generation: number }, topic: string, target?: JourneyNode) {
    const reservation = await context.rpc<ExpansionLease>('begin_graph_expansion', {
        p_topic: topic,
        p_generation: graph.generation
    });
    try {
        return await prepareStage(context, reservation, topic, target?.id);
    } finally {
        await context.rpc('cancel_question_generation', { p_lease: reservation.lease });
    }
}

async function prepareStage(context: LearningContext, reservation: ExpansionLease, topic: string, targetId?: string) {
    const target = reservation.graph.nodes.find(node => node.id === targetId);
    if (target?.expanded || !target && reservation.graph.nodes.some(node =>
        node.kind === 'boss' && node.topic === topic && !reservation.graph.progress[node.id]?.boss?.successes)) {
        return expansionProgress(reservation, topic, [], target);
    }

    await rateGeneration(context.rpc, true);
    const key = await context.getKey();
    const expansion = target ? await expandNode(key, target, reservation.graph)
        : await createBoss(key, topic, reservation.graph);
    await saveExpansion(context, reservation, topic, expansion);
    return expansionProgress(reservation, topic, expansion.nodes, target);
}

function nextTargetAfterExpansion(graph: LearningGraph, nodes: JourneyNode[], topic: string, target?: JourneyNode): JourneyNode | undefined {
    if (target) {
        return target;
    }

    const merged = [...graph.nodes.filter(node => !nodes.some(added => added.id === node.id)), ...nodes];
    return selectCurriculumTarget({
        nodes: merged,
        progress: graph.progress
    }, topic);
}

function expansionProgress(reservation: ExpansionLease, topic: string, nodes: JourneyNode[], target?: JourneyNode) {
    const graph = reservation.graph;
    const next = nextTargetAfterExpansion(graph, nodes, topic, target);
    const terms = target ? [target.title] : nodes.filter(node => node.kind === 'concept' &&
        prerequisitesMastered(node, [...nodes, ...graph.nodes], graph.progress)).slice(0, 6).map(node => node.title);
    const readyForQuestion = !!target || (!!next && next.expanded !== false);
    return {
        preparing: true as const,
        topic,
        generation: graph.generation,
        progress: {
            stage: readyForQuestion ? 'question' as const : 'terms' as const,
            terms: terms.length ? terms : next ? [next.title] : [],
            topic,
            ...(next && !readyForQuestion ? { focus: next.title } : {})
        },
        ...(next ? { targetNodeId: next.id } : {})
    };
}

async function saveExpansion(context: LearningContext, reservation: ExpansionLease, topic: string,
    expansion: CurriculumExpansion): Promise<void> {
    await context.rpc('save_generated_nodes', {
        p_topic: topic,
        p_lease: reservation.lease,
        p_generation: reservation.graph.generation,
        p_root: expansion.rootId,
        p_nodes: expansion.nodes
    });
}
