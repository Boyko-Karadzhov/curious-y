import { useEffect, useRef } from 'react';
import type { Question, TopicName } from '../../types';
import { warmGoalQuestion } from '../../services/backend';
import { PROGRESS_RESET } from '../../lib/kingdom/goals';

type WarmQuestion = {
    topic: TopicName;
    owner: string;
    started: number;
    result: Promise<Question | null>;
};

// Issuing a new question retires the old one. Warm only the next required topic.
export function useGoalQuestionWarmup(owner: string | undefined, topic: TopicName | undefined, opportunity: string | undefined) {
    const warm = useRef<WarmQuestion>();
    const attempted = useRef<string>();
    const epoch = useRef(0);
    useEffect(() => {
        const reset = () => {
            epoch.current++;
            warm.current = undefined;
            attempted.current = undefined;
        };

        window.addEventListener(PROGRESS_RESET, reset);
        return () => {
            window.removeEventListener(PROGRESS_RESET, reset);
            reset();
        };
    }, [owner]);
    useEffect(() => {
        if (!owner || !topic || !opportunity || document.visibilityState === 'hidden' || attempted.current === opportunity) {
            return;
        }

        attempted.current = opportunity;
        const previous = warm.current?.owner === owner ? warm.current.result : undefined;
        const version = epoch.current;
        const current = () => epoch.current === version;
        const result = Promise.resolve(previous).then(() => current() ? warmGoalQuestion(topic, current) : null).catch(() => null);
        warm.current = {
            owner,
            topic,
            started: Date.now(),
            result
        };
    }, [owner, topic, opportunity]);

    return async (requested?: string) => {
        const entry = warm.current;
        if (!entry || entry.owner !== owner) {
            return null;
        }

        warm.current = undefined;
        const version = epoch.current;
        const question = await entry.result;
        return epoch.current === version && entry.topic === requested && Date.now() - entry.started < 20 * 60_000 ? question : null;
    };
}
