import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useGoalQuestionWarmup } from '../app/hooks/useGoalQuestionWarmup';
import { battleChange, battleImprovement } from '../lib/kingdom/battleDebrief';
import { applyAction, newKingdom } from '../lib/kingdom/game';
import { warmGoalQuestion } from '../services/backend';
import { learningPayloadFailure } from '../services/learningErrors';
import type { Question } from '../types';
import { pickDailyApplication } from '../../supabase/functions/_shared/dailyApplication';
import { knowledgeGraph, type JourneyNode } from '../../supabase/functions/_shared/journey';

vi.mock('../services/backend', () => ({ warmGoalQuestion: vi.fn() }));

function learnedIdea(topic: string): JourneyNode {
    return {
        id: topic,
        topic,
        title: topic,
        kind: 'concept',
        requires: [],
        definition: 'An idea you have explored.',
        dimensions: {}
    };
}

const question: Question = {
    id: 'warm-life',
    topic: 'Life',
    questionText: 'Why does a leaf need light?',
    options: ['To make sugar', 'To absorb sound', 'To stop gas exchange', 'To create water'],
    correctIndex: -1,
    explanation: ''
};

describe('campaign session', () => {
    it('consumes a prepared goal question once', async () => {
        vi.mocked(warmGoalQuestion).mockResolvedValue(question);
        const { result } = renderHook(() => useGoalQuestionWarmup('account', 'Life', 'first-goal'));
        await waitFor(() => expect(warmGoalQuestion).toHaveBeenCalledOnce());
        await expect(result.current('Life')).resolves.toBe(question);
        await expect(result.current('Life')).resolves.toBeNull();
    });

    it('keeps parser details out of the player-facing retry', () => {
        const error = learningPayloadFailure('We could not prepare valid learning material (Bad escaped character in JSON at position 4329).');
        expect(error.message).toBe('The question couldn’t be prepared. Your progress is saved. Try again.');
    });

    it('turns an empty Food wallet into an affordable retry step', () => {
        const state = newKingdom();
        state.food = 0;
        state.tokens.Life = 5;
        expect(battleImprovement(state).label).toBe('Build Farm for 8 Food');
        const built = applyAction(state, {
            type: 'building',
            id: 'farm'
        });
        expect(built.food).toBe(8);
        expect(battleImprovement(built).label).toBe('Recruit reinforcements');
    });

    it('recognizes surviving longer against the same opponent', () => {
        const before = {
            stage: 9,
            duration: 26,
            damage: 0
        };
        const after = {
            ...before,
            duration: 56
        };
        expect(battleChange(after, before)).toBe('Your army lasted 30s longer than last attempt.');
        expect(battleChange({
            ...after,
            stage: 10
        }, before)).toBeNull();
    });

    it('prefers a past discovery that funds the goal and stops after an application that day', () => {
        const day = '2026-11-28';
        const intuition = {
            attempts: 1,
            successes: 1,
            firstSuccessAt: '2026-11-27T12:00:00Z'
        };
        const progress = {
            Life: { intuition },
            Physics: { intuition }
        };
        const nodes = [learnedIdea('Physics'), learnedIdea('Life')];
        const graph = knowledgeGraph({
            nodes,
            progress
        });
        expect(pickDailyApplication(graph, day, 'Life')?.id).toBe('Life');
        expect(pickDailyApplication(graph, '2026-11-27', 'Life')).toBeUndefined();
        const applied = {
            ...progress.Life,
            application: {
                attempts: 1,
                successes: 0,
                lastAttemptAt: `${day}T12:00:00Z`
            }
        };
        expect(pickDailyApplication(knowledgeGraph({
            nodes,
            progress: {
                ...progress,
                Life: applied
            }
        }), day, 'Life')).toBeUndefined();
    });
});
