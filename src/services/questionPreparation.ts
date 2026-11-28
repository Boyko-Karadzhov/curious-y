import { generationInProgress, type QuestionPreparation } from '../../supabase/functions/_shared/questionPreparation';
import { LearningRequestError } from './learningErrors';

type Options = {
    current: () => boolean;
    report: (preparation: QuestionPreparation) => void;
    topic?: string;
};

const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const transient = (error: unknown) => error instanceof LearningRequestError &&
    (error.retryable || error.httpStatus === 502 || error.httpStatus === 504 || error.httpStatus === 546);

export async function prepareWithRetry<T>(request: () => Promise<T>, options: Options): Promise<T> {
    const deadline = Date.now() + 130_000;
    let retries = 0;
    while (options.current()) {
        try {
            return await request();
        } catch (error) {
            if (Date.now() >= deadline || !generationInProgress(error) && (!transient(error) || ++retries > 2)) {
                throw error;
            }

            const stage = generationInProgress(error) ? 'waiting' : 'retrying';
            options.report({
                stage,
                topic: options.topic
            });
            await delay(stage === 'waiting' ? 2000 : retries * 1250);
        }
    }

    throw new Error('Learning preparation was cancelled.');
}
