export const INITIAL_LEARNING_TOPICS = ['Life', 'Earth & Space'] as const;

export const generationInProgress = (error: unknown) => error instanceof Error &&
    /(?:question|learning material) is being generated/i.test(error.message);

export type QuestionPreparation = {
    stage: 'tree' | 'terms' | 'question' | 'waiting' | 'retrying';
    topic?: string;
    terms?: string[];
    focus?: string;
};
