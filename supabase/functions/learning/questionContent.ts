import { nonempty, objectSchema, stringSchema, stringsSchema, validMarkdown } from './structured.ts';
import type { JourneyStep } from '../_shared/journey.ts';

export type AnswerChoice = {
    text: string;
    feedback: string
};
export type QuestionContent = {
    question: string;
    correctAnswer: AnswerChoice;
    wrongAnswers: AnswerChoice[];
    explanation: string;
    suggestedQuestions: string[];
};
const choiceSchema = objectSchema({
    text: stringSchema,
    feedback: stringSchema
});
export const questionSchema = objectSchema({
    question: stringSchema,
    // Generate the worked solution before choosing the answer and distractors.
    explanation: stringSchema,
    correctAnswer: choiceSchema,
    wrongAnswers: {
        type: 'ARRAY',
        items: choiceSchema,
        minItems: 3,
        maxItems: 3
    },
    suggestedQuestions: {
        ...stringsSchema,
        maxItems: 3
    },
});
export const WHY_QUESTION_RULE = `Open with one or more short sentences that state a true observation or a clearly specified hypothetical outcome and give all facts, rules, and assumptions needed to reason about it. End with exactly one direct "Why …?" question asking the player to explain that observation or outcome. Give unfamiliar facts and define essential terms before the question. The learner should be able to work out the reason from the setup without recalling trivia or guessing what happened. Leave the inference itself for the learner.`;
export const ANSWER_RULE = `${WHY_QUESTION_RULE}
Return correctAnswer as one {text, feedback} object and wrongAnswers as exactly three {text, feedback} objects. Each option gives a plausible reason for the stated outcome; the setup must support exactly one. Wrong answers represent distinct misconceptions. No option letters, positions, all/none of the above, length clues or answer indices; the server shuffles the choices. Explanation and feedback appear after answering: show only essential reasoning, with 1-2 sentences of specific feedback per choice. Limits: question 1600 characters, explanation 8000, each answer text 600, each feedback 1400. suggestedQuestions contains zero to three follow-ups, at most 300 characters each. Return every requested JSON field.`;
export const INTUITION_STEM_LIMIT = 240;
export const INTUITION_CHOICE_LIMIT = 110;
export const CAMPAIGN_STEM_LIMIT = 320;
export const CAMPAIGN_CHOICE_LIMIT = 125;
export type QuestionStep = JourneyStep & { campaign?: true };
const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
export class JourneyQuestionError extends Error {}
const isChoice = (value: unknown): value is AnswerChoice => !!value && typeof value === 'object'
    && typeof (value as AnswerChoice).text === 'string' && typeof (value as AnswerChoice).feedback === 'string';

export function validateQuestionStructure(value: unknown): QuestionContent {
    const q = value as QuestionContent;
    if (!q || typeof q.question !== 'string' || typeof q.explanation !== 'string' || !isChoice(q.correctAnswer)) {
        throw new JourneyQuestionError('Question JSON is missing required text or answer fields.');
    }

    if (!Array.isArray(q.wrongAnswers) || q.wrongAnswers.length !== 3 || !q.wrongAnswers.every(isChoice)) {
        throw new JourneyQuestionError('Question JSON needs exactly three wrong answer objects.');
    }

    if (!Array.isArray(q.suggestedQuestions) || q.suggestedQuestions.some(item => typeof item !== 'string')) {
        throw new JourneyQuestionError('Question JSON needs a string array for suggestedQuestions.');
    }

    return q;
}

function validateChoices(q: QuestionContent): void {
    if (!Array.isArray(q.wrongAnswers) || q.wrongAnswers.length !== 3) {
        throw new JourneyQuestionError('wrongAnswers must contain exactly three choices.');
    }

    const choices = [q.correctAnswer, ...q.wrongAnswers];
    if (choices.some(choice => !choice || !validMarkdown(choice.text, 600) || !validMarkdown(choice.feedback, 1400))) {
        throw new JourneyQuestionError('Every answer needs text and aligned feedback, with correctly JSON-escaped LaTeX backslashes.');
    }

    if (new Set(choices.map(choice => normalize(choice.text))).size !== 4) {
        throw new JourneyQuestionError('Supply four distinct answers.');
    }
}

export function validateWhyStem(stem: string): void {
    const factThenWhy = /^\S[^?]*[.!]\s+Why\s+\S[^?]*\?$/u;
    if (!factThenWhy.test(stem.trim())) {
        throw new JourneyQuestionError('State the facts in the stem, then end with one direct Why question about the stated result.');
    }
}

export function validateQuestionContent(value: unknown): QuestionContent {
    const q = validateQuestionStructure(value);
    if (!validMarkdown(q.question, 1600) || !validMarkdown(q.explanation, 8000)) {
        throw new JourneyQuestionError('Invalid question or explanation. Check lengths and JSON-escaped LaTeX backslashes.');
    }

    validateWhyStem(q.question);
    validateChoices(q);
    if (!Array.isArray(q.suggestedQuestions) || q.suggestedQuestions.length > 3 || q.suggestedQuestions.some(s => !nonempty(s, 300))) {
        throw new JourneyQuestionError('Invalid suggestedQuestions.');
    }

    return q;
}

function validateShortQuestion(question: QuestionContent, label: string, stemLimit: number, choiceLimit: number): void {
    const choices = [question.correctAnswer, ...question.wrongAnswers];
    if (question.question.trim().length > stemLimit
        || choices.some(choice => choice.text.trim().length > choiceLimit)) {
        throw new JourneyQuestionError(`Keep ${label} stems within ${stemLimit} characters and choices within ${choiceLimit}.`);
    }
}

export function validateJourneyQuestion(value: unknown, history: string[], step?: QuestionStep): QuestionContent {
    const q = validateQuestionContent(value);
    if (step?.kind === 'dimension' && step.dimension === 'intuition') {
        validateShortQuestion(q, 'Intuition', INTUITION_STEM_LIMIT, INTUITION_CHOICE_LIMIT);
    }

    if (step?.campaign) {
        validateShortQuestion(q, 'campaign application', CAMPAIGN_STEM_LIMIT, CAMPAIGN_CHOICE_LIMIT);
    }

    if (history.some(old => normalize(old) === normalize(q.question))) {
        throw new JourneyQuestionError('Use a new example, not a repeated question. Change the setting and reasoning task.');
    }

    return q;
}

export function shuffledQuestion(question: QuestionContent, revealedEntry?: string, random = Math.random) {
    const choices = [question.correctAnswer, ...question.wrongAnswers];
    for (let i = choices.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [choices[i], choices[j]] = [choices[j], choices[i]];
    }

    return {
        question_text: question.question,
        options: choices.map(choice => choice.text),
        correct_index: choices.indexOf(question.correctAnswer),
        option_feedback: choices.map(choice => choice.feedback),
        explanation: question.explanation,
        ...(revealedEntry ? { knowledge_entry: revealedEntry } : {}),
        suggested_questions: question.suggestedQuestions,
    };
}
