import { useEffect } from 'react';
import type { Question } from '../../types';
import { PROGRESS_RESET } from '../../lib/kingdom/goals';
import { nextLearningStep, type LearningPath } from '../../lib/kingdom/learningPath';
import type { Kingdom } from '../../lib/kingdom/game';
import { prefetchPracticeQuestion } from '../../services/backend';

type PrefetchEntry = {
    promise: Promise<Question | null>;
    createdAt: number;
};

const PREFETCH_TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, PrefetchEntry>();

const cacheKey = (userId: string, topic: string) => `${userId}:${topic}`;

export function clearPrefetchedQuestions(): void {
    cache.clear();
}

async function runPrefetch(topic: string): Promise<Question | null> {
    const question = await prefetchPracticeQuestion(topic);
    return question ?? null;
}

export function startQuestionPrefetch(userId: string, topic: string): void {
    const key = cacheKey(userId, topic);
    const existing = cache.get(key);
    if (existing && Date.now() - existing.createdAt < PREFETCH_TTL_MS) {
        return;
    }

    const promise = runPrefetch(topic).catch(() => {
        if (cache.get(key)?.promise === promise) {
            cache.delete(key);
        }

        return null;
    });

    cache.set(key, {
        promise,
        createdAt: Date.now()
    });
}

export async function consumePrefetchedQuestion(userId: string, topic: string): Promise<Question | null> {
    const key = cacheKey(userId, topic);
    const entry = cache.get(key);
    if (!entry) {
        return null;
    }

    cache.delete(key);
    if (Date.now() - entry.createdAt >= PREFETCH_TTL_MS) {
        return null;
    }

    return await entry.promise;
}

function prefetchableTopic(path: LearningPath, kingdom: Kingdom): string | undefined {
    if (path.kind === 'random' || path.kind === 'concept' || path.kind === 'campaign' || path.kind === 'daily') {
        return undefined;
    }

    const step = nextLearningStep(path, kingdom);
    return step.done ? undefined : step.topic;
}

export function useNextQuestionPrefetch(options: {
    userId?: string;
    enabled: boolean;
    path: LearningPath;
    kingdom: Kingdom;
    triggerKey?: string;
}): void {
    const { userId, enabled, path, kingdom, triggerKey } = options;

    useEffect(() => {
        window.addEventListener(PROGRESS_RESET, clearPrefetchedQuestions);
        return () => window.removeEventListener(PROGRESS_RESET, clearPrefetchedQuestions);
    }, []);

    useEffect(() => {
        if (!userId || !enabled || !triggerKey) {
            return;
        }

        const topic = prefetchableTopic(path, kingdom);
        if (topic) {
            startQuestionPrefetch(userId, topic);
        }
    }, [userId, enabled, path, kingdom, triggerKey]);
}
