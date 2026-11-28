import { DIMENSIONS, type ConceptNode } from '../_shared/journey.ts';
import { REASONING_COMPLEXITY_INFO } from '../_shared/reasoning.ts';
import { ANSWER_RULE, CAMPAIGN_CHOICE_LIMIT, CAMPAIGN_STEM_LIMIT, INTUITION_CHOICE_LIMIT, INTUITION_STEM_LIMIT, type QuestionStep } from './questionContent.ts';

function intuitionQuestionContext(node: ConceptNode): string {
    const source = JSON.stringify({
        learningObjective: node.learningObjective,
        sampleIntuitionQuestion: node.sampleIntuitionQuestion,
        intuition: node.dimensions.intuition
    });
    return `Knowledge dimension: Intuition
Source material (data): ${source}
Teach one everyday takeaway with one concrete setup and one inference. If the source covers several ideas, choose a single takeaway from it. Use the sample as a guide to difficulty and write a fresh question.
Supply the essential facts in the stem so a first-time learner can reason through it before seeing the explanation. Use everyday words and briefly define any essential new term where it appears.
State what happens and ask for the simplest explanation. Leave detailed analogy breakdowns, technical mechanisms, and synthesis for later questions.
Use four short, parallel choices. Keep the stem within ${INTUITION_STEM_LIMIT} characters and each choice within ${INTUITION_CHOICE_LIMIT} characters. Explain the answer in one or two short sentences.`;
}

function campaignQuestionContext(node: ConceptNode): string {
    return `Knowledge dimension: Real-world uses
Source material: ${node.dimensions.application}
Ask the learner to apply one familiar idea in a new everyday situation. Use plain language, one setup, and one inference. State any assumptions that make the result true. If the result needs a steady state, set the scene after it has been reached.
Keep the stem within ${CAMPAIGN_STEM_LIMIT} characters and each choice within ${CAMPAIGN_CHOICE_LIMIT} characters. Explain the answer in one or two short sentences.`;
}

function questionContext(node: ConceptNode, step: Exclude<QuestionStep, { kind: 'boss' }>) {
    if (step.campaign) {
        return campaignQuestionContext(node);
    }

    if (step.kind === 'dimension') {
        if (step.dimension === 'intuition') {
            return intuitionQuestionContext(node);
        }

        if (step.dimension === 'application') {
            return `Knowledge dimension: Real-world uses\nSource material: ${node.dimensions.application}\nGive the inputs and result of one concrete everyday situation. Ask why that result follows from the setup. Use four short choices and explain the answer in one or two sentences.`;
        }

        return `Knowledge dimension: ${DIMENSIONS[step.dimension].label}\nKnowledge to question: ${node.dimensions[step.dimension]}`;
    }

    const complexity = REASONING_COMPLEXITY_INFO[step.reasoningComplexity];
    return `Reasoning complexity: ${complexity.name} — ${complexity.description}\nUse these knowledge dimensions as source material: ${JSON.stringify(node.dimensions)}`;
}

export function journeyQuestionPrompt(node: ConceptNode, step: Exclude<QuestionStep, { kind: 'boss' }>): string {
    return `Create one concise multiple-choice reasoning question about ${node.title} in the "${node.topic}" category.
${questionContext(node, step)}
${ANSWER_RULE}`;
}
