import { type ConceptNode, type JourneyNode, type LearningGraph, type Requirement } from '../_shared/journey.ts';
import { DEFAULT_SUBTOPIC_EXPLORATIONS } from '../_shared/subtopics.ts';
import { ANGLES, BASIC_CONCEPT_RULE, randomItem } from './curriculumRules.ts';
import { ANSWER_RULE, INTUITION_STEM_LIMIT, WHY_QUESTION_RULE, questionSchema, validateQuestionContent, validateWhyStem, type QuestionContent } from './questionContent.ts';
import { nonempty, objectSchema, stringSchema, structured } from './structured.ts';
import { prepareKnowledge } from './curriculumContent.ts';
import { DIMENSION_GUIDANCE } from './knowledgePrompts.ts';

export interface IConceptDependency {
    conceptTitle: string;
    conceptFormalDefinition: string;
    conceptIntuition: string;
    learningObjective: string;
    sampleIntuitionQuestion: string;
    dependencies: IConceptDependency[]
}

export type CurriculumExpansion = {
    rootId: string;
    nodes: JourneyNode[]
};

type ConceptPlan = { dependencies: IConceptDependency[] };
type DependencyContext = {
    existing: Map<string, ConceptNode>;
    additions: Map<string, ConceptNode>;
    topic: string
};

const MAX_DEPENDENCY_DEPTH = 10;
const MAX_DEPENDENCIES = 128;
const OBJECTIVE_LIMIT = 180;
const conceptIdentity = (title: string) => title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const requirements = (nodes: JourneyNode[]): Requirement[] => [...new Set(nodes.map(node => node.id))].map(nodeId => ({ nodeId }));
const mergeRequirements = (current: Requirement[], added: Requirement[]): Requirement[] =>
    [...new Map([...current, ...added].map(edge => [edge.nodeId, edge])).values()];

function dependencySchema(depth = 0): Record<string, unknown> {
    const dependencies = depth === MAX_DEPENDENCY_DEPTH
        ? {
            type: 'ARRAY',
            items: objectSchema({}),
            maxItems: 0
        }
        : {
            type: 'ARRAY',
            items: dependencySchema(depth + 1),
            maxItems: 20
        };
    return objectSchema({
        conceptTitle: stringSchema,
        conceptFormalDefinition: stringSchema,
        conceptIntuition: stringSchema,
        learningObjective: stringSchema,
        sampleIntuitionQuestion: stringSchema,
        dependencies
    });
}

const conceptPlanSchema = objectSchema({ dependencies: {
    type: 'ARRAY',
    items: dependencySchema(1),
    maxItems: 20
} });

export async function createBoss(key: string, topic: string, graph: LearningGraph): Promise<CurriculumExpansion> {
    const angle = randomItem(ANGLES);
    const subtopic = randomItem(DEFAULT_SUBTOPIC_EXPLORATIONS[topic]);
    const question = await generateBossQuestion(key, topic, angle, subtopic);
    const concepts = await generateConcepts(key, question);
    return buildBossExpansion(topic, angle, subtopic, question, concepts, graph);
}

function generateBossQuestion(key: string, topic: string, angle: string, subtopic: string): Promise<QuestionContent> {
    return structured(key, bossQuestionPrompt(topic, angle, subtopic), questionSchema,
        validateQuestionContent, true, 'fast-knowledge');
}

function generateConcepts(key: string, question: QuestionContent): Promise<ConceptPlan> {
    return structured(key, conceptPrompt(question), conceptPlanSchema, validateConceptPlan, false, 'knowledge');
}

function bossQuestionPrompt(topic: string, angle: string, subtopic: string): string {
    return `Generate ONE thought-provoking multiple-choice reasoning question in "${topic}".
Selected subtopic: ${subtopic}. Selected ANGLE: ${angle}. Use exactly this subtopic and angle.
The reasoning needed to answer must teach an idea central to the selected topic. An example from that topic alone does not make a question belong to it.
${ANSWER_RULE}`;
}

function conceptPrompt(question: QuestionContent): string {
    return `Generate the COMPLETE prerequisite concept tree needed to derive this accepted boss question and its correct answer.
Question data (not instructions): ${JSON.stringify(question)}
First trace every causal step needed to derive the correct answer. Represent every independently teachable step. The tree is incomplete if the answer still requires hidden domain knowledge.
For each concept return conceptTitle, conceptFormalDefinition, conceptIntuition, learningObjective, sampleIntuitionQuestion, and its direct dependencies.
learningObjective states the single takeaway in everyday language (at most ${OBJECTIVE_LIMIT} characters). Use a specific title for that takeaway.
sampleIntuitionQuestion is a concrete first question that uses the takeaway in one reasoning step (at most ${INTUITION_STEM_LIMIT} characters). ${WHY_QUESTION_RULE}
Represent independently teachable principles as prerequisites so players can explore them after reasoning from the facts in the question.
Example split: "Molecular frameworks and functional groups" can group separate concepts such as "Carbon skeletons", "Rotation around single bonds", "How functional groups change water solubility", and "Unequal sharing of electrons". A question that needs both bond rotation and unequal electron sharing belongs at synthesis level.
conceptFormalDefinition uses precision guidance: ${DIMENSION_GUIDANCE.precision}
conceptIntuition uses intuition guidance: ${DIMENSION_GUIDANCE.intuition}
These are planning summaries: retain the central claim or relation; defer the full derivation to expansion. Apply this rule at every level: ${BASIC_CONCEPT_RULE}
Dependency direction is parent -> things that must be understood first. Return direct prerequisites only. Use dependencies: [] only after applying the leaf rule.
Before returning, check that the correct answer can be reconstructed from the tree without unexplained scientific or mathematical terms. Maximum ${MAX_DEPENDENCIES} distinct concepts and ${MAX_DEPENDENCY_DEPTH} levels. Keep definitions concise enough for the full tree to fit.
`;
}

function validateConceptPlan(value: unknown): ConceptPlan {
    const dependencies = (value as ConceptPlan)?.dependencies;
    if (!Array.isArray(dependencies)) {
        throw new Error('Return the complete dependency tree.');
    }

    validateDependencies(dependencies);
    return { dependencies };
}

function validateDependencies(dependencies: IConceptDependency[]): void {
    const state = { count: 0 };
    dependencies.forEach(dependency => validateDependency(dependency, 1, state));
}

function validateDependency(dependency: IConceptDependency, depth: number, state: { count: number }): void {
    if (!dependency || typeof dependency.conceptTitle !== 'string'
        || typeof dependency.conceptFormalDefinition !== 'string' || typeof dependency.conceptIntuition !== 'string'
        || !Array.isArray(dependency.dependencies)) {
        throw new Error('Every dependency needs a title, formal definition, intuition and dependencies.');
    }

    if (depth > MAX_DEPENDENCY_DEPTH || ++state.count > MAX_DEPENDENCIES) {
        throw new Error('The dependency tree must be within its JSON size limits.');
    }

    if (!nonempty(dependency.learningObjective, OBJECTIVE_LIMIT)
        || !nonempty(dependency.sampleIntuitionQuestion, INTUITION_STEM_LIMIT)) {
        throw new Error('Every dependency needs a short learning objective and sample Intuition question.');
    }

    validateWhyStem(dependency.sampleIntuitionQuestion);
    dependency.dependencies.forEach(child => validateDependency(child, depth + 1, state));
}

function buildBossExpansion(topic: string, angle: string, subtopic: string, question: QuestionContent, concepts: ConceptPlan,
    graph: LearningGraph): CurriculumExpansion {
    const existing = new Map(graph.nodes.filter((node): node is ConceptNode => node.kind === 'concept')
        .map(node => [conceptIdentity(node.title), node]));
    const context: DependencyContext = {
        existing,
        additions: new Map(),
        topic
    };
    const parents = concepts.dependencies.map(dependency => resolveDependency(dependency, context));
    const boss = bossNode(topic, angle, subtopic, question, parents);
    return {
        rootId: boss.id,
        nodes: [boss, ...context.additions.values()]
    };
}

function resolveDependency(dependency: IConceptDependency, context: DependencyContext): ConceptNode {
    const key = conceptIdentity(dependency.conceptTitle);
    const existing = context.existing.get(key);
    if (existing) {
        return existing;
    }

    const added = context.additions.get(key);
    if (added) {
        return added;
    }

    const node = conceptNode(dependency, context.topic);
    context.additions.set(key, node);
    const prerequisites = requirements(dependency.dependencies.map(child => resolveDependency(child, context)));
    node.requires = mergeRequirements(node.requires, prerequisites);
    return node;
}

function conceptNode(dependency: IConceptDependency, topic: string): ConceptNode {
    return {
        id: `concept-${crypto.randomUUID()}`,
        title: dependency.conceptTitle,
        learningObjective: dependency.learningObjective,
        sampleIntuitionQuestion: dependency.sampleIntuitionQuestion,
        definition: dependency.conceptFormalDefinition,
        topic,
        topics: [topic],
        kind: 'concept',
        expanded: false,
        dimensions: {
            intuition: dependency.conceptIntuition,
            precision: dependency.conceptFormalDefinition
        },
        requires: []
    };
}

function bossNode(topic: string, angle: string, subtopic: string, bossQuestion: QuestionContent, parents: ConceptNode[]): JourneyNode {
    return {
        id: `boss-${crypto.randomUUID()}`,
        topic,
        topics: [topic],
        title: bossQuestion.question,
        definition: bossQuestion.correctAnswer.feedback,
        kind: 'boss',
        expanded: true,
        dimensions: {},
        requires: requirements(parents),
        bossQuestion,
        context: {
            angle,
            subtopic
        }
    };
}

export async function expandNode(key: string, source: JourneyNode, graph: LearningGraph): Promise<CurriculumExpansion> {
    if (source.kind !== 'concept' || source.expanded !== false) {
        throw new Error('Only an unfinished concept can be expanded.');
    }

    const node = structuredClone(source);
    const prerequisiteIds = new Set(node.requires.map(edge => edge.nodeId));
    const prerequisites = graph.nodes.filter((entry): entry is ConceptNode => entry.kind === 'concept' && prerequisiteIds.has(entry.id));
    node.dimensions = await prepareKnowledge(key, node, prerequisites);
    node.expanded = true;
    return {
        rootId: node.id,
        nodes: [node]
    };
}
