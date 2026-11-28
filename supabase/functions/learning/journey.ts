import { confirmed, knowledgeGraph, nextTarget, prerequisitesMastered, type LearningGraph } from '../_shared/journey.ts';
import { selectCurriculumTarget } from './curriculumSelection.ts';
import { KNOWLEDGE_RESOURCES } from '../_shared/resources.ts';
import { randomItem } from './curriculumRules.ts';
import { createRpc, loadGraph, type Database, type LearningContext } from './learningContext.ts';
import { expandCurriculum } from './expandCurriculum.ts';
import { issueQuestion } from './issueQuestion.ts';
import { dailyCandidates, dailyTarget } from '../_shared/dailyApplication.ts';
import { INITIAL_LEARNING_TOPICS } from '../_shared/questionPreparation.ts';
import { campaignApplicationTarget } from '../_shared/campaignPractice.ts';
export { savedGraph } from './learningContext.ts';
export { validateJourneyQuestion } from './questionContent.ts';

function requestedTopic(body: Record<string, unknown>): string {
    if (body.topic === undefined) {
        return randomItem([...KNOWLEDGE_RESOURCES]).topic;
    }

    if (typeof body.topic !== 'string' || !KNOWLEDGE_RESOURCES.some(resource => resource.topic === body.topic)) {
        throw new Error('Choose a valid topic.');
    }

    return body.topic;
}

async function handlePractice(context: LearningContext, body: Record<string, unknown>) {
    const topic = body.topic === undefined ? undefined : requestedTopic(body);
    const graph = await loadGraph(context.rpc);
    if (body.generation !== undefined && body.generation !== graph.generation) {
        throw new Error('Progress was reset. Please start learning again.');
    }

    if (body.prepareOnly === true) {
        return prepareInitialTree(context, graph, topic);
    }

    if (body.targetNodeId !== undefined) {
        return practiceNode(context, graph, body.targetNodeId);
    }

    return selectPractice(context, graph, topic);
}

async function practiceNode(context: LearningContext, graph: LearningGraph & { generation: number }, nodeId: unknown) {
    const node = graph.nodes.find(candidate => candidate.id === nodeId);
    if (node?.expanded === false && prerequisitesMastered(node, graph.nodes, graph.progress)) {
        return expandCurriculum(context, graph, node.topic, node);
    }

    return handleQuestion(context, nodeId);
}

async function prepareInitialTree(context: LearningContext, graph: LearningGraph & { generation: number }, topic?: string) {
    if (!INITIAL_LEARNING_TOPICS.some(initial => initial === topic)) {
        throw new Error('Choose an initial learning topic.');
    }

    if (!graph.nodes.some(node => node.kind === 'boss' && node.topic === topic)) {
        await expandCurriculum(context, graph, topic!);
    }

    return { prepared: true };
}

async function selectPractice(context: LearningContext, graph: LearningGraph & { generation: number }, topic?: string) {
    const target = selectCurriculumTarget(graph, topic);
    if (!target) {
        return expandCurriculum(context, graph, topic ?? requestedTopic({}));
    }

    return {
        preparing: true as const,
        topic: target.topic,
        generation: graph.generation,
        targetNodeId: target.id,
        progress: target.expanded === false
            ? {
                stage: 'terms' as const,
                topic: target.topic,
                terms: [target.title],
                focus: target.title
            }
            : {
                stage: 'question' as const,
                topic: target.topic,
                terms: target.kind === 'concept' ? [target.title] : []
            }
    };
}

async function handleQuestion(context: LearningContext, nodeId: unknown) {
    const graph = await loadGraph(context.rpc);
    const node = knowledgeGraph(graph).nodes.find(candidate => candidate.id === nodeId);
    if (!node || node.status === 'completed') {
        throw new Error('This discovery is unavailable.');
    }

    return issueQuestion(context, {
        nodeId: node.id,
        ...nextTarget(node)
    });
}

async function handleDailyApplication(context: LearningContext, nodeId: unknown) {
    const graph = knowledgeGraph(await loadGraph(context.rpc));
    const day = new Date().toISOString().slice(0, 10);
    const node = dailyCandidates(graph, day).find(candidate => candidate.id === nodeId);
    if (!node) {
        throw new Error('Today’s application is unavailable. Choose a topic to keep learning.');
    }

    return issueQuestion(context, dailyTarget(node.id));
}

async function handleCampaignApplication(context: LearningContext, nodeId: unknown) {
    const graph = knowledgeGraph(await loadGraph(context.rpc));
    const node = graph.nodes.find(candidate => candidate.id === nodeId && candidate.kind === 'concept' && confirmed(candidate.progress.intuition));
    if (!node) {
        throw new Error('Explore this concept before trying its application.');
    }

    return issueQuestion(context, campaignApplicationTarget(node.id));
}

export async function handleJourney(db: Database, userId: string, body: Record<string, unknown>, getKey: () => Promise<string>) {
    const context = {
        rpc: createRpc(db, userId),
        getKey
    };
    if (body.action === 'knowledge_graph') {
        return { journey: knowledgeGraph(await loadGraph(context.rpc)) };
    }

    if (body.action === 'journey_practice') {
        return handlePractice(context, body);
    }

    if (body.action === 'journey_question') {
        if (body.campaign === true) {
            return handleCampaignApplication(context, body.nodeId);
        }

        return body.daily === true ? handleDailyApplication(context, body.nodeId) : handleQuestion(context, body.nodeId);
    }

    throw new Error('Unknown learning action.');
}
