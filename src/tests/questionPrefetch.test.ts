import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Question } from '../types';
import { prefetchPracticeQuestion } from '../services/backend';
import { clearPrefetchedQuestions, consumePrefetchedQuestion, startQuestionPrefetch } from '../app/hooks/questionPrefetch';

vi.mock('../services/backend', () => ({ prefetchPracticeQuestion: vi.fn() }));

const sample: Question = {
    id: 'prefetched-1',
    topic: 'Life',
    questionText: 'Cells burn fuel to do work. Why does fasting slow them down?',
    options: ['Less fuel arrives', 'Cells vanish', 'Time stops', 'Water freezes'],
    correctIndex: -1,
    explanation: ''
};

describe('Background question prefetch cache', () => {
    beforeEach(() => {
        clearPrefetchedQuestions();
        vi.mocked(prefetchPracticeQuestion).mockReset();
    });

    it('reuses a prefetched question once and deduplicates concurrent prefetches', async () => {
        vi.mocked(prefetchPracticeQuestion).mockResolvedValue(sample);
        startQuestionPrefetch('user-1', 'Life');
        startQuestionPrefetch('user-1', 'Life');
        expect(prefetchPracticeQuestion).toHaveBeenCalledTimes(1);
        await expect(consumePrefetchedQuestion('user-1', 'Life')).resolves.toEqual(sample);
        await expect(consumePrefetchedQuestion('user-1', 'Life')).resolves.toBeNull();
    });

    it('recovers silently from failed prefetches and clears on reset', async () => {
        vi.mocked(prefetchPracticeQuestion).mockRejectedValueOnce(new Error('Network busy'));
        startQuestionPrefetch('user-1', 'Physics');
        await expect(consumePrefetchedQuestion('user-1', 'Physics')).resolves.toBeNull();

        vi.mocked(prefetchPracticeQuestion).mockResolvedValueOnce(sample);
        startQuestionPrefetch('user-1', 'Life');
        clearPrefetchedQuestions();
        await expect(consumePrefetchedQuestion('user-1', 'Life')).resolves.toBeNull();
    });
});
